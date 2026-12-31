import type { Db } from '@platform/db';
import { and, desc, eq, notInArray } from 'drizzle-orm';
import { type Asset, type Bucket, type CoverageRow, type CoverageState, type ScannerRow, type SourceKey } from './model.js';
import { candidatesFor } from './coverage-candidates.js';
import { actionFor, healthOf, scopeOf, type ScopeKey } from './scanner-health.js';
import { hostMatcher, matchHost, respellings } from './reconcile.js';
import { CLOSED } from './lifecycle.js';
import { readScanMonth } from './scan-month.js';
import { findings, scanReports } from './schema.js';
import { loadAssets, readSettings } from './store.js';

const DAY = 86_400_000;

/**
 * The device a finding belongs to in today's inventory. One recorded before its device was listed, or under an
 * older spelling of its name, resolves to the device it is now.
 */
export function ownersIn(assets: Asset[]): (finding: { assetKey: string; ip: string; hostname: string }) => string {
  const match = hostMatcher(assets);
  const listed = new Set(assets.map((asset) => asset.key));
  const respelled = respellings(assets);
  return ({ assetKey, ip, hostname }) => (assetKey.startsWith('ip:') ? match(ip, hostname) : listed.has(assetKey) ? assetKey : respelled(assetKey) ?? assetKey);
}

/** The sources that still see the device, and whether that makes its missing scan worth a look: it is alive, yet the scanner has nothing. */
export function activityOf(asset: Asset, state: CoverageState): { activeIn: SourceKey[]; attention: boolean } {
  const activeIn = (Object.entries(asset.presence) as [SourceKey, { stale: boolean }][]).filter(([, seen]) => !seen.stale).map(([source]) => source).sort();
  return { activeIn, attention: activeIn.length > 0 && (state === 'not_scanned' || state === 'stale' || state === 'unknown') };
}

export interface Coverage {
  rows: CoverageRow[];
  /** Tasks with a scan ended in the month. */
  reports: number;
  scanners: ScannerRow[];
  unmatched: { ip: string; hostname: string; scannedAt: string; reason: 'none' | 'review' }[];
  month: string;
  /** Tasks whose newest scan ended in another month. */
  leftOut: ScannerRow[];
  /** Every address a scan of the month looked at. */
  scannedAddresses: Set<string>;
}

/**
 * Which inventory devices the newest report of each task looked at, how long ago, and how many findings each has open.
 * Only scans that ended in the month of `asOf` count. One from another month only says when a device was last scanned.
 */
export async function coverageOf(db: Pick<Db, 'select'>, orgId: string, asOf?: Date): Promise<Coverage> {
    const now = asOf ?? new Date();
    const [month, settings, assets, allReports, allOpen] = await Promise.all([
      readScanMonth(db, orgId, now), readSettings(db, orgId), loadAssets(db, orgId),
      db.select().from(scanReports).where(eq(scanReports.orgId, orgId)).orderBy(desc(scanReports.scanEnd)),
      db.select({ assetKey: findings.assetKey, ip: findings.ip, hostname: findings.hostname, bucket: findings.bucket, firstSeen: findings.firstSeen, lastReportAt: findings.lastReportAt, taskId: findings.taskId }).from(findings).where(and(eq(findings.orgId, orgId), notInArray(findings.status, CLOSED))),
    ]);
    // Looking back, a report that came later did not exist yet.
    const reportRows = asOf ? allReports.filter((report) => report.scanEnd <= asOf) : allReports;
    const openFindings = allOpen.filter(month.counts);
    // Only the newest report of each task says what that task covers today.
    const latest = new Map<string, (typeof reportRows)[number]>();
    const earlier = new Map<string, number[]>();
    const earlierSeconds = new Map<string, number[]>();
    const secondsOf = (report: { scanStart: Date | null; scanEnd: Date }) => (report.scanStart && report.scanStart < report.scanEnd ? (report.scanEnd.getTime() - report.scanStart.getTime()) / 1000 : null);
    for (const report of reportRows) {
      if (!latest.has(report.taskId)) latest.set(report.taskId, report);
      else {
        earlier.set(report.taskId, [...(earlier.get(report.taskId) ?? []), report.hosts.length]);
        const seconds = secondsOf(report);
        if (seconds !== null) earlierSeconds.set(report.taskId, [...(earlierSeconds.get(report.taskId) ?? []), seconds]);
      }
    }
    const counted = [...latest.values()].filter((report) => month.scanned(report.scanEnd));
    const match = hostMatcher(assets);
    const listed = new Set(assets.map((asset) => asset.key));
    const respelled = respellings(assets);
    const ownerOf = ownersIn(assets);
    const scanned = new Map<string, number>();
    const seenBy = new Map<string, { task: string; host: string }>();
    const unmatched = new Map<string, { ip: string; hostname: string; scannedAt: string; reason: 'none' | 'review' }>();
    const explain = matchHost(assets);
    for (const report of latest.values()) {
      for (const host of report.hosts) {
        // The device a host was resolved to when its report was loaded stays, under its current spelling; only a host
        // nobody matched then is tried again.
        const key = host.key.startsWith('ip:') ? match(host.ip, host.hostname) : listed.has(host.key) ? host.key : respelled(host.key) ?? host.key;
        if (key.startsWith('ip:')) {
          if (month.scanned(report.scanEnd) && !unmatched.has(host.ip)) unmatched.set(host.ip, { ip: host.ip, hostname: host.hostname, scannedAt: report.scanEnd.toISOString(), reason: explain(host.ip, host.hostname).method === 'review' ? 'review' : 'none' });
          continue;
        }
        if (report.scanEnd.getTime() >= (scanned.get(key) ?? 0)) seenBy.set(key, { task: report.taskName || report.taskId, host: host.hostname || host.ip });
        scanned.set(key, Math.max(scanned.get(key) ?? 0, report.scanEnd.getTime()));
      }
    }
    // A report that did not name all its hosts says nothing about anyone; one far smaller than usual says nothing about its kind of device.
    const kindOf = (asset: (typeof assets)[number]) => settings.vulnerabilities.deviceScopes[asset.key]?.scope ?? scopeOf(asset.matrixKey);
    const assetScope = new Map(assets.map((asset) => [asset.key, kindOf(asset)]));
    const policy = settings.vulnerabilities.scannerHealth;
    const unsure = new Set<ScopeKey>();
    let unsureAll = false;
    const tasks = [...latest.values()].map((report): ScannerRow => {
      const counts = month.scanned(report.scanEnd);
      const tally = new Map<ScopeKey, number>();
      for (const host of report.hosts) {
        const key = host.key.startsWith('ip:') ? match(host.ip, host.hostname) : listed.has(host.key) ? host.key : respelled(host.key) ?? host.key;
        const scope = assetScope.get(key);
        if (scope) tally.set(scope, (tally.get(scope) ?? 0) + 1);
      }
      const scope = settings.vulnerabilities.taskScopes[report.taskId] ?? [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'other';
      const health = healthOf(report.hosts.length, report.hostsComplete, earlier.get(report.taskId) ?? [], policy, { seconds: secondsOf(report), earlier: earlierSeconds.get(report.taskId) ?? [] });
      if (counts && !report.hostsComplete) unsureAll = true;
      else if (counts && health.state === 'incomplete') unsure.add(scope);
      return { taskId: report.taskId, taskName: report.taskName, scope, state: health.state, hosts: health.hosts, usual: health.usual, scanEnd: report.scanEnd.toISOString() };
    });
    const counts = new Map<string, Record<Bucket, number>>();
    for (const finding of openFindings) {
      const owner = ownerOf(finding);
      const sums = counts.get(owner) ?? { critical: 0, high: 0, medium: 0, low: 0 };
      sums[finding.bucket] += 1;
      counts.set(owner, sums);
    }
    // What its template leaves out of the report does not lower the coverage, but what a scan found on it is never hidden.
    const rows: CoverageRow[] = assets.filter((asset) => asset.counted || counts.has(asset.key)).map((asset) => {
      const at = scanned.get(asset.key);
      const bySeverity = counts.get(asset.key) ?? { critical: 0, high: 0, medium: 0, low: 0 };
      const active = bySeverity.critical + bySeverity.high + bySeverity.medium + bySeverity.low;
      const scope = kindOf(asset);
      const scannedThisMonth = at !== undefined && month.scanned(new Date(at));
      const rowState: CoverageState = at === undefined ? (unsureAll || unsure.has(scope) ? 'unknown' : 'not_scanned') : !scannedThisMonth || now.getTime() - at > settings.vulnerabilities.evidenceDays[scope] * DAY ? 'stale' : active ? 'findings' : 'clean';
      return { key: asset.key, name: asset.name, ip: asset.ip, assetClass: asset.assetClass, state: rowState, scannedAt: at === undefined ? null : new Date(at).toISOString(), activeFindings: active, bySeverity, scope, action: actionFor(rowState, Boolean(asset.ip)), task: seenBy.get(asset.key)?.task ?? '', reportHost: seenBy.get(asset.key)?.host ?? '', ...activityOf(asset, rowState), candidates: rowState === 'not_scanned' || rowState === 'unknown' ? candidatesFor(asset, [...unmatched.values()]) : [], scannedThisMonth };
    });
  return {
    rows, reports: counted.length, scanners: tasks.filter((task) => month.scanned(new Date(task.scanEnd))), unmatched: [...unmatched.values()], month: month.month,
    leftOut: tasks.filter((task) => !month.scanned(new Date(task.scanEnd))),
    scannedAddresses: new Set(counted.flatMap((report) => report.hosts.map((host) => host.ip))),
  };
}
