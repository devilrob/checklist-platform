import type { Db } from '@platform/db';
import { and, eq, gt, lt } from 'drizzle-orm';
import { monthReader } from './report-name.js';
import { scanReports } from './schema.js';
import { zoneOf } from './store.js';

const DAY = 86_400_000;

type Looked = Pick<typeof scanReports.$inferSelect, 'taskId' | 'scanEnd' | 'hosts'>;
type Judged = { firstSeen: Date; lastReportAt: Date; taskId: string; ip: string; assetKey: string };

export interface ScanMonth {
  /** `YYYY-MM` */
  month: string;
  zone: string;
  /** The scan ended in this month: only these say how things stand. */
  scanned(date: Date): boolean;
  /**
   * A scan of this month looked for the finding, whether it was still there or not. For a month already over, later scans
   * have moved `lastReportAt` on, so the kept reports of the month say whether one of its task looked at its device.
   */
  counts(finding: Judged): boolean;
}

/** `reports` are only needed for a month already over. */
export function scanMonthOf(now: Date, zone: string, reports: Looked[] = []): ScanMonth {
  const read = monthReader(zone);
  const month = read(now);
  const scanned = (date: Date) => read(date) === month;
  const looked = new Set(reports.filter((report) => scanned(report.scanEnd)).flatMap((report) => report.hosts.flatMap((host) => [`${report.taskId}|${host.ip}`, `${report.taskId}|${host.key}`])));
  return {
    month, zone, scanned,
    counts: (finding) => scanned(finding.lastReportAt)
      || (read(finding.firstSeen) <= month && read(finding.lastReportAt) > month && (looked.has(`${finding.taskId}|${finding.ip}`) || looked.has(`${finding.taskId}|${finding.assetKey}`))),
  };
}

export async function readScanMonth(db: Pick<Db, 'select'>, orgId: string, now = new Date()): Promise<ScanMonth> {
  const zone = await zoneOf(db, orgId);
  const read = monthReader(zone);
  if (read(now) >= read(new Date())) return scanMonthOf(now, zone);
  const around = and(eq(scanReports.orgId, orgId), gt(scanReports.scanEnd, new Date(now.getTime() - 32 * DAY)), lt(scanReports.scanEnd, new Date(now.getTime() + 32 * DAY)));
  return scanMonthOf(now, zone, await db.select({ taskId: scanReports.taskId, scanEnd: scanReports.scanEnd, hosts: scanReports.hosts }).from(scanReports).where(around));
}
