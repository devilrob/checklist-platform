import type { Db } from '@platform/db';
import { monthReader } from './report-name.js';
import { zoneOf } from './store.js';

export interface ScanMonth {
  /** `YYYY-MM` */
  month: string;
  zone: string;
  /** The scan ended in this month: only these say how things stand. */
  scanned(date: Date): boolean;
  /**
   * A scan of this month looked for the finding, whether it was still there or not. For a month already over, later scans
   * have moved `lastReportAt` on, so one that was known by then and looked for since still belongs to it.
   */
  counts(finding: { firstSeen: Date; lastReportAt: Date }): boolean;
}

export function scanMonthOf(now: Date, zone: string): ScanMonth {
  const read = monthReader(zone);
  const month = read(now);
  return { month, zone, scanned: (date) => read(date) === month, counts: (finding) => read(finding.firstSeen) <= month && read(finding.lastReportAt) >= month };
}

export const readScanMonth = async (db: Pick<Db, 'select'>, orgId: string, now = new Date()): Promise<ScanMonth> => scanMonthOf(now, await zoneOf(db, orgId));
