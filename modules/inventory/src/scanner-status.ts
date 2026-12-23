import type { Db } from '@platform/db';
import { desc, eq } from 'drizzle-orm';
import type { ScannerStatus } from './model.js';
import { readScanMonth } from './scan-month.js';
import { scanReports } from './schema.js';
import { readConnector, readConnectorStatus } from './store.js';

/** How the last read of Greenbone went and how recent its scans are; null when the company neither reads it nor loaded a report. */
export async function scannerStatus(db: Db, orgId: string, now = new Date()): Promise<ScannerStatus | null> {
  const [settings, status, reports, month] = await Promise.all([
    readConnector(db, orgId, 'greenbone'), readConnectorStatus(db, orgId, 'greenbone'),
    db.select({ taskId: scanReports.taskId, scanEnd: scanReports.scanEnd }).from(scanReports).where(eq(scanReports.orgId, orgId)).orderBy(desc(scanReports.scanEnd)),
    readScanMonth(db, orgId, now),
  ]);
  if (!settings.enabled && !reports.length) return null;
  const counted = new Set(reports.filter((report) => month.scanned(report.scanEnd)).map((report) => report.taskId)).size;
  const automatic = settings.enabled ? status : null;
  return {
    state: automatic?.state === 'failed' ? 'failed' : !reports.length ? 'empty' : counted ? 'ok' : 'stale',
    enabled: settings.enabled, automatic, month: month.month, counted, latestScan: reports[0]?.scanEnd.toISOString() ?? null,
  };
}
