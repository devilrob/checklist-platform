import type { Db } from '@platform/db';
import { and, eq } from 'drizzle-orm';
import { bucketOf } from './lifecycle.js';
import { hostsComplete, type ScanReport } from './greenbone.js';
import { hostMatcher, reconcile } from './reconcile.js';
import { scanReports } from './schema.js';
import { loadAssets, readSettings } from './store.js';
import { recordCoverage } from './coverage-trend.js';

/** How many results the report gave of each severity; the ones with none are information only. */
export function severityOf(results: { severity: number }[]): Record<string, number> {
  const counts: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0, log: 0 };
  for (const result of results) {
    const bucket = bucketOf(result.severity) ?? 'log';
    counts[bucket] = (counts[bucket] ?? 0) + 1;
  }
  return counts;
}

export type LoadedReport = { row: typeof scanReports.$inferSelect; alreadyLoaded: boolean };

/**
 * Keeps a report and applies it to the findings, however it arrived. The same report twice changes nothing.
 * Null means someone else is loading it right now.
 */
export async function loadReport(db: Db, orgId: string, report: ScanReport, fileName: string, uploadedBy: string): Promise<LoadedReport | null> {
  const scanEnd = new Date(report.scanEnd);
  const [known] = await db.select().from(scanReports).where(and(eq(scanReports.orgId, orgId), eq(scanReports.taskId, report.taskId), eq(scanReports.scanEnd, scanEnd)));
  if (known) return { row: known, alreadyLoaded: true };

  const [settings, assets] = await Promise.all([readSettings(db, orgId), loadAssets(db, orgId)]);
  const match = hostMatcher(assets);
  const saved = await db.transaction(async (tx) => {
    const [row] = await tx.insert(scanReports).values({
      orgId, externalId: report.externalId, taskId: report.taskId, taskName: report.taskName, scanStart: report.scanStart ? new Date(report.scanStart) : null, scanEnd,
      fileName, uploadedBy, hosts: report.hosts.map((host) => ({ ...host, key: match(host.ip, host.hostname) })), hostsComplete: hostsComplete(report),
      resultCount: report.results.length, outcome: {}, severity: severityOf(report.results),
    }).onConflictDoNothing().returning();
    // A report loaded at the same moment by someone else was applied by them.
    if (!row) return null;
    const outcome = await reconcile(tx, orgId, report, row.id, assets, settings.vulnerabilities);
    const [done] = await tx.update(scanReports).set({ outcome }).where(and(eq(scanReports.id, row.id), eq(scanReports.orgId, orgId))).returning();
    return done!;
  });
  if (saved) await recordCoverage(db, orgId, saved.id, saved.scanEnd);
  return saved ? { row: saved, alreadyLoaded: false } : null;
}
