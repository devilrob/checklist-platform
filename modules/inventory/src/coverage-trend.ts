import type { Db } from '@platform/db';
import { and, asc, eq, gte } from 'drizzle-orm';
import { coverageOf } from './coverage.js';
import type { CoverageRow } from './model.js';
import { SCOPES } from './scanner-health.js';
import { coverageSnapshots } from './schema.js';

const DAY = 86_400_000;
export const MAX_RANGE_DAYS = 400;
export const PRESETS = [7, 30, 90, 180, 365] as const;

const covered = (row: CoverageRow) => row.state === 'clean' || row.state === 'findings';

/** Writes how much of the inventory has a valid scan, as of the report just loaded. One per report. */
export async function recordCoverage(db: Db, orgId: string, reportId: string, at: Date): Promise<void> {
  const { rows } = await coverageOf(db, orgId);
  const byScope = Object.fromEntries(SCOPES.map((scope) => {
    const list = rows.filter((row) => row.scope === scope);
    return [scope, { total: list.length, covered: list.filter(covered).length }];
  }));
  await db.insert(coverageSnapshots).values({ orgId, at, reportId, total: rows.length, covered: rows.filter(covered).length, byScope }).onConflictDoNothing();
}

export interface TrendPoint { at: string; percent: number | null; byScope: Record<string, number | null> }
export interface CoverageTrend {
  days: number;
  points: TrendPoint[];
  /** From the first point of the range to the last, in points of percentage. */
  change: number | null;
  /** The share fell by this much or more: worth a look. */
  warning: boolean;
}
export const DROP_WARNING = 5;

const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : null);

/** The trend over a range: the last snapshot of each day, oldest first. A range is 1 to 400 days. */
export async function coverageTrend(db: Pick<Db, 'select'>, orgId: string, daysAsked: number, now = new Date()): Promise<CoverageTrend> {
  const days = Math.min(MAX_RANGE_DAYS, Math.max(1, Math.floor(daysAsked) || 30));
  const rows = await db.select().from(coverageSnapshots).where(and(eq(coverageSnapshots.orgId, orgId), gte(coverageSnapshots.at, new Date(now.getTime() - days * DAY)))).orderBy(asc(coverageSnapshots.at));
  const lastOfDay = new Map<string, (typeof rows)[number]>();
  for (const row of rows) lastOfDay.set(row.at.toISOString().slice(0, 10), row);
  const points = [...lastOfDay.values()].map((row): TrendPoint => ({
    at: row.at.toISOString(), percent: share(row.covered, row.total),
    byScope: Object.fromEntries(Object.entries(row.byScope).map(([scope, value]) => [scope, share(value.covered, value.total)])),
  }));
  const first = points[0]?.percent;
  const last = points.at(-1)?.percent;
  const change = points.length > 1 && first != null && last != null ? Math.round((last - first) * 10) / 10 : null;
  return { days, points, change, warning: change !== null && change <= -DROP_WARNING };
}
