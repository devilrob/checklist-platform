import type { Db } from '@platform/db';
import { and, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import type { ScanReport } from './greenbone.js';
import { reportComplete } from './greenbone.js';
import { bucketOf, CLOSED, pausedMs, scannerTransition, stableKey, type Status } from './lifecycle.js';
import { type Asset, type Settings } from './model.js';
import { normalizeName } from './normalize.js';
import { findingEvents, findings } from './schema.js';

type Tx = Pick<Db, 'select' | 'insert' | 'update' | 'execute'>;

/** Decides which inventory device a scanned host is: the exact name first, then an address only one device holds. Anything else stays "not in the inventory". */
const flat = (key: string) => key.replaceAll('-', '');
/** Whether `now` is `old` with some of its dashes taken out: a space in a name used to become a dash and is now dropped. */
function undashed(old: string, now: string): boolean {
  let at = 0;
  for (const letter of old) {
    if (letter === now[at]) at += 1;
    else if (letter !== '-') return false;
  }
  return at === now.length && old !== now;
}

/** The other names people gave the devices, and whose each is. */
const ownNames = (assets: { key: string; names?: string[] }[]) => new Map(assets.flatMap((asset) => (asset.names ?? []).map((name) => [name, asset.key] as const)));

/**
 * The listed device a key kept under the older spelling belongs to, only when exactly one can be it. Only the
 * spelling is evidence: an address says who holds it today, not who was scanned.
 */
export function respellings(assets: { key: string; names?: string[] }[]): (old: string) => string | null {
  const keys = new Set(assets.map((asset) => asset.key));
  const own = ownNames(assets);
  const byFlat = new Map<string, string[]>();
  for (const key of keys) byFlat.set(flat(key), [...(byFlat.get(flat(key)) ?? []), key]);
  return (old) => {
    if (old.startsWith('ip:')) return null;
    if (own.has(old)) return own.get(old)!;
    const candidates = (byFlat.get(flat(old)) ?? []).filter((key) => undashed(old, key));
    return candidates.length === 1 ? candidates[0]! : null;
  };
}

export type MatchMethod = 'name' | 'address' | 'alias' | 'review' | 'none';

/**
 * Which device a scanned host is, and how that was decided, strongest evidence first: its name, an address only one device
 * holds as its own, an address only one device holds as another of its addresses. When two devices claim it, or a name and
 * an address point to different devices, it is "review": a person decides, nothing is guessed.
 */
export function matchHost(assets: Pick<Asset, 'key' | 'ip' | 'names'>[] & { ips?: string[] }[]): (ip: string, hostname: string) => { key: string; method: MatchMethod } {
  const names = new Map([...ownNames(assets), ...assets.map((asset) => [asset.key, asset.key] as const)]);
  const claims = (pick: (asset: (typeof assets)[number]) => string[]) => {
    const map = new Map<string, string[]>();
    for (const asset of assets) for (const ip of new Set(pick(asset))) map.set(ip, [...(map.get(ip) ?? []), asset.key]);
    return map;
  };
  const primary = claims((asset) => (asset.ip ? [asset.ip] : []));
  const aliases = claims((asset) => asset.ips ?? []);
  return (ip, hostname) => {
    const name = normalizeName(hostname);
    const owners = primary.get(ip) ?? [];
    if (name && names.has(name)) return { key: names.get(name)!, method: 'name' };
    if (owners.length === 1) return { key: owners[0]!, method: 'address' };
    if (owners.length > 1) return { key: `ip:${ip}`, method: 'review' };
    const others = aliases.get(ip) ?? [];
    if (others.length === 1) return { key: others[0]!, method: 'alias' };
    return { key: `ip:${ip}`, method: others.length > 1 ? 'review' : 'none' };
  };
}

export function hostMatcher(assets: Pick<Asset, 'key' | 'ip' | 'names'>[] & { ips?: string[] }[]): (ip: string, hostname: string) => string {
  const match = matchHost(assets);
  return (ip, hostname) => match(ip, hostname).key;
}

export interface Outcome {
  results: number;
  created: number;
  seenAgain: number;
  reopened: number;
  pendingValidation: number;
  remediated: number;
  belowQod: number;
  notInInventory: number;
  absenceSkipped: number;
  /** Findings set aside because their quality of detection is now below the minimum. */
  excluded: number;
  [key: string]: number;
}

/** An address-keyed finding is adopted only when it never named a host, or named the one the device is called. */
const sameHost = (hostname: string, assetKey: string): boolean => !hostname.trim() || normalizeName(hostname) === assetKey;

/**
 * Applies one finished report to the findings. A finding in the report is recorded or seen again. A finding the report no longer lists
 * only moves toward fixed when the same task looked at the same host, the report named every host it scanned, and it is newer than the last
 * judgement; anything else proves nothing about it.
 */
export async function reconcile(tx: Tx, orgId: string, report: ScanReport, reportId: string, assets: Pick<Asset, 'key' | 'ip' | 'names'>[], rules: Settings['vulnerabilities'], now = new Date()): Promise<Outcome> {
  const outcome: Outcome = { results: report.results.length, created: 0, seenAgain: 0, reopened: 0, pendingValidation: 0, remediated: 0, belowQod: 0, excluded: 0, notInInventory: 0, absenceSkipped: 0 };
  const scanEnd = new Date(report.scanEnd);
  const match = hostMatcher(assets);
  // Two reports of one organization are applied one after the other: a finding new to both cannot be inserted twice.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`inventory-findings:${orgId}`}))`);
  // A result that does not name its host takes the name the report gives that address.
  const named = new Map(report.hosts.filter((host) => host.hostname).map((host) => [host.ip, host.hostname]));

  // Every result the scanner reported, whatever its quality: only a result that is really absent may close a finding.
  const seen = new Set<string>();
  const present = new Map<string, { item: ScanReport['results'][number]; assetKey: string; weak: boolean }>();
  for (const item of report.results) {
    const bucket = bucketOf(item.severity);
    if (!bucket || !item.resultId) continue;
    item.hostname ||= named.get(item.ip) ?? '';
    const assetKey = match(item.ip, item.hostname);
    const key = stableKey(assetKey, item.oid, item.port, item.protocol);
    seen.add(key);
    const weak = item.qod < rules.minQod;
    const previous = present.get(key);
    // A result of good quality outranks a weak one; among equals the more severe is kept.
    if (!previous || (previous.weak && !weak) || (previous.weak === weak && previous.item.severity < item.severity)) present.set(key, { item, assetKey, weak });
  }

  // The keys go to the database in batches: one statement cannot carry tens of thousands of parameters.
  const existing: (typeof findings.$inferSelect)[] = [];
  // A finding recorded while its host was unknown sits under the address key; the device it now resolves to adopts it.
  const legacy = new Map<string, string>();
  for (const [key, { item, assetKey }] of present) if (!assetKey.startsWith('ip:')) legacy.set(key, stableKey(`ip:${item.ip}`, item.oid, item.port, item.protocol));
  const wanted = [...present.keys(), ...legacy.values()];
  for (let at = 0; at < wanted.length; at += 5000) {
    existing.push(...await tx.select().from(findings).where(and(eq(findings.orgId, orgId), inArray(findings.stableKey, wanted.slice(at, at + 5000)))).for('update'));
  }
  const byKey = new Map(existing.map((row) => [row.stableKey, row]));
  for (const [key, old] of legacy) if (!byKey.has(key) && byKey.has(old) && sameHost(byKey.get(old)!.hostname, present.get(key)!.assetKey)) byKey.set(key, { ...byKey.get(old)!, stableKey: key, assetKey: present.get(key)!.assetKey });
  // A finding kept under an older spelling of a device no longer listed under it is the same device's: it keeps its owner, term and history.
  const listed = new Set(assets.map((asset) => asset.key));
  const respelled = respellings(assets);
  const movedTo = (row: { assetKey: string }) => (listed.has(row.assetKey) ? null : respelled(row.assetKey));
  const unfound = [...present].filter(([key, { assetKey }]) => !byKey.has(key) && !assetKey.startsWith('ip:'));
  const spellings = [...new Set(unfound.map(([, { assetKey }]) => flat(assetKey)))];
  // Two old findings that would land on the same one are left where they are: nothing says which it is.
  const older = new Map<string, typeof findings.$inferSelect | null>();
  for (let at = 0; at < spellings.length; at += 5000) {
    const rows = await tx.select().from(findings).where(and(eq(findings.orgId, orgId), inArray(sql<string>`replace(${findings.assetKey}, '-', '')`, spellings.slice(at, at + 5000)))).for('update');
    for (const row of rows) {
      const target = movedTo(row);
      if (!target) continue;
      const slot = stableKey(target, row.oid, row.port, row.protocol);
      older.set(slot, older.has(slot) ? null : row);
    }
  }
  for (const [key, { assetKey }] of unfound) {
    const row = older.get(key);
    if (row) byKey.set(key, { ...row, stableKey: key, assetKey });
  }
  const event = (findingId: string, rule: string, from: Status | null, to: Status, key: string, detail: Record<string, unknown> = {}) =>
    tx.insert(findingEvents).values({ orgId, findingId, actor: 'scanner', rule, fromStatus: from, toStatus: to, reportId, detail, key: `${key}:${findingId}:${reportId}` }).onConflictDoNothing();

  for (const [key, { item, assetKey, weak }] of present) {
    const bucket = bucketOf(item.severity)!;
    const row = byKey.get(key);
    if (weak) {
      outcome.belowQod += 1;
      // Never recorded as new, but a finding already followed was seen again: it is not absent, so its count of clean reports starts over.
      if (!row || row.status === 'REMEDIATED' || row.status === 'EXCLUDED_BY_POLICY' || scanEnd < row.lastReportAt) continue;
      // What the rules no longer record leaves the work, whatever state it was in; an accepted risk stays, for its owner to decide.
      const leaves = row.status !== 'RISK_ACCEPTED';
      await tx.update(findings).set({ stableKey: key, assetKey, absenceStreak: 0, lastSeen: scanEnd, lastReportAt: scanEnd, updatedAt: now, ...(leaves ? { status: 'EXCLUDED_BY_POLICY' as const } : {}) }).where(and(eq(findings.id, row.id), eq(findings.orgId, orgId)));
      if (leaves) {
        await event(row.id, 'FINDING_EXCLUDED_BY_POLICY', row.status, 'EXCLUDED_BY_POLICY', 'policy', { minQod: rules.minQod, qod: item.qod });
        outcome.excluded += 1;
      }
      continue;
    }
    if (assetKey.startsWith('ip:')) outcome.notInInventory += 1;
    const fields = { title: item.title, severity: item.severity, bucket, cves: item.cves, summary: item.summary, solution: item.solution, ip: item.ip, hostname: item.hostname, taskId: report.taskId, stableKey: key, assetKey };
    if (!row) {
      const [created] = await tx.insert(findings).values({
        orgId, oid: item.oid, port: item.port || 'general', protocol: item.protocol || 'unknown', ...fields,
        firstSeen: scanEnd, lastSeen: scanEnd, lastReportAt: scanEnd, clockStart: scanEnd, status: 'OPEN', updatedAt: now,
      }).returning({ id: findings.id });
      await event(created!.id, 'FINDING_FIRST_OBSERVED', null, 'OPEN', 'first', { resultId: item.resultId });
      outcome.created += 1;
      continue;
    }
    // A report older than the last judgement of this finding is history, not news.
    if (scanEnd < row.lastReportAt) continue;
    const next = scannerTransition({
      status: row.status, present: true, absenceStreak: row.absenceStreak, confirmations: rules.confirmations,
      riskActive: row.status === 'RISK_ACCEPTED' && row.risk?.status === 'approved' && Date.parse(row.risk.expiresAt) > now.getTime(),
    });
    // A finding the rules had set aside comes back to where it was before.
    if (row.status === 'EXCLUDED_BY_POLICY') {
      const [before] = await tx.select({ from: findingEvents.fromStatus }).from(findingEvents).where(and(eq(findingEvents.findingId, row.id), eq(findingEvents.rule, 'FINDING_EXCLUDED_BY_POLICY'))).orderBy(desc(findingEvents.at)).limit(1);
      if (before?.from && before.from !== 'EXCLUDED_BY_POLICY') next.status = before.from as Status;
    }
    await tx.update(findings).set({
      ...fields, status: next.status, absenceStreak: next.absenceStreak, lastSeen: scanEnd, lastReportAt: scanEnd, updatedAt: now,
      ...(row.status === 'REMEDIATED' ? { clockStart: scanEnd } : {}),
    }).where(and(eq(findings.id, row.id), eq(findings.orgId, orgId)));
    if (next.status !== row.status) {
      await event(row.id, next.rule!, row.status, next.status, 'scan');
      outcome.reopened += 1;
    } else outcome.seenAgain += 1;
    if (row.bucket !== bucket || row.severity !== item.severity) await event(row.id, 'FINDING_SEVERITY_CHANGED', next.status, next.status, 'severity', { from: { severity: row.severity, bucket: row.bucket }, to: { severity: item.severity, bucket } });
  }

  // Absence is only proof from a report that named every host it looked at.
  if (!reportComplete(report)) outcome.absenceSkipped = 1;
  else {
    const ips = new Set(report.hosts.map((host) => host.ip));
    const keys = new Set(report.hosts.map((host) => match(host.ip, host.hostname)));
    const open = await tx.select().from(findings).where(and(eq(findings.orgId, orgId), eq(findings.taskId, report.taskId), notInArray(findings.status, CLOSED))).for('update');
    for (const row of open) {
      // A finding under an older spelling is still there when the report has it under the current one, moved or not.
      const target = movedTo(row);
      if (seen.has(row.stableKey) || scanEnd <= row.lastReportAt) continue;
      if (target && seen.has(stableKey(target, row.oid, row.port, row.protocol))) {
        // Reported, though nothing says this is the row it belongs to: its count of clean reports starts over, where it is.
        const back = scannerTransition({
          status: row.status, present: true, absenceStreak: row.absenceStreak, confirmations: rules.confirmations,
          riskActive: row.status === 'RISK_ACCEPTED' && row.risk?.status === 'approved' && Date.parse(row.risk.expiresAt) > now.getTime(),
        });
        await tx.update(findings).set({ status: back.status, absenceStreak: back.absenceStreak, lastReportAt: scanEnd, updatedAt: now }).where(and(eq(findings.id, row.id), eq(findings.orgId, orgId)));
        if (back.status !== row.status) await event(row.id, back.rule!, row.status, back.status, 'scan');
        continue;
      }
      // The host the report scanned must resolve to the device of the finding; an address once held by it proves nothing.
      if (!keys.has(row.assetKey) && !keys.has(target ?? '') && !(row.assetKey.startsWith('ip:') && ips.has(row.ip))) continue;
      const next = scannerTransition({
        status: row.status, present: false, absenceStreak: row.absenceStreak, confirmations: rules.confirmations,
        riskActive: row.status === 'RISK_ACCEPTED' && row.risk?.status === 'approved' && Date.parse(row.risk.expiresAt) > now.getTime(),
      });
      if (!next.rule) continue;
      // An acceptance that ran out stops here: its time off the clock is given back, as the daily task would.
      const ended = row.status === 'RISK_ACCEPTED' && row.risk && Date.parse(row.risk.expiresAt) <= now.getTime();
      await tx.update(findings).set({
        status: next.status, absenceStreak: next.absenceStreak, lastReportAt: scanEnd, updatedAt: now,
        ...(ended ? { risk: null, clockStart: new Date(row.clockStart.getTime() + pausedMs(row.risk)) } : {}),
      }).where(and(eq(findings.id, row.id), eq(findings.orgId, orgId)));
      await event(row.id, next.rule, row.status, next.status, 'scan', ended && row.risk ? { riskExpiredAt: row.risk.expiresAt } : {});
      if (next.status === 'REMEDIATED') outcome.remediated += 1; else outcome.pendingValidation += 1;
    }
  }
  return outcome;
}
