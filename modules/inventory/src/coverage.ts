import type { Db } from '@platform/db';
import { and, desc, eq, ne } from 'drizzle-orm';
import { type CoverageRow, type CoverageState } from './model.js';
import { hostMatcher, respellings } from './reconcile.js';
import { findings, scanReports } from './schema.js';
import { loadAssets, readSettings } from './store.js';

const DAY = 86_400_000;

/** Which inventory devices the newest report of each task looked at, how long ago, and how many findings each has open. */
export async function coverageOf(db: Pick<Db, 'select'>, orgId: string): Promise<{ rows: CoverageRow[]; reports: number; unmatched: { ip: string; hostname: string; scannedAt: string }[] }> {
    const [settings, assets, reportRows, openFindings] = await Promise.all([
      readSettings(db, orgId), loadAssets(db, orgId),
      db.select().from(scanReports).where(eq(scanReports.orgId, orgId)).orderBy(desc(scanReports.scanEnd)),
      db.select({ assetKey: findings.assetKey, ip: findings.ip, hostname: findings.hostname }).from(findings).where(and(eq(findings.orgId, orgId), ne(findings.status, 'REMEDIATED'))),
    ]);
    // Only the newest report of each task says what that task covers today.
    const latest = new Map<string, (typeof reportRows)[number]>();
    for (const report of reportRows) if (!latest.has(report.taskId)) latest.set(report.taskId, report);
    const match = hostMatcher(assets);
    const listed = new Set(assets.map((asset) => asset.key));
    const respelled = respellings(listed);
    const scanned = new Map<string, number>();
    const unmatched = new Map<string, { ip: string; hostname: string; scannedAt: string }>();
    for (const report of latest.values()) {
      for (const host of report.hosts) {
        // The device a host was resolved to when its report was loaded stays, under its current spelling; only a host
        // nobody matched then is tried again.
        const key = host.key.startsWith('ip:') ? match(host.ip, host.hostname) : listed.has(host.key) ? host.key : respelled(host.key) ?? host.key;
        if (key.startsWith('ip:')) {
          if (!unmatched.has(host.ip)) unmatched.set(host.ip, { ip: host.ip, hostname: host.hostname, scannedAt: report.scanEnd.toISOString() });
          continue;
        }
        scanned.set(key, Math.max(scanned.get(key) ?? 0, report.scanEnd.getTime()));
      }
    }
    const incomplete = [...latest.values()].some((report) => !report.hostsComplete);
    const counts = new Map<string, number>();
    for (const finding of openFindings) {
      // A finding recorded before its device was in the inventory is counted on the device it resolves to now.
      const owner = finding.assetKey.startsWith('ip:') ? match(finding.ip, finding.hostname) : listed.has(finding.assetKey) ? finding.assetKey : respelled(finding.assetKey) ?? finding.assetKey;
      counts.set(owner, (counts.get(owner) ?? 0) + 1);
    }
    const now = Date.now();
    const rows: CoverageRow[] = assets.map((asset) => {
      const at = scanned.get(asset.key);
      const active = counts.get(asset.key) ?? 0;
      const rowState: CoverageState = at === undefined ? (incomplete ? 'unknown' : 'not_scanned') : now - at > settings.staleDays * DAY ? 'stale' : active ? 'findings' : 'clean';
      return { key: asset.key, name: asset.name, ip: asset.ip, assetClass: asset.assetClass, state: rowState, scannedAt: at === undefined ? null : new Date(at).toISOString(), activeFindings: active };
    });
  return { rows, reports: latest.size, unmatched: [...unmatched.values()] };
}
