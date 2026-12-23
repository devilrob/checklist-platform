import type { Db } from '@platform/db';
import { and, asc, eq, gte } from 'drizzle-orm';
import { coverageOf } from './coverage.js';
import { categoryOf } from './exception-policy.js';
import type { CoverageRow } from './model.js';
import { SCOPES } from './scanner-health.js';
import { coverageSnapshots } from './schema.js';

const DAY = 86_400_000;
export const MAX_RANGE_DAYS = 400;
export const PRESETS = [7, 30, 90, 180, 365] as const;

const covered = (row: CoverageRow) => row.state === 'clean' || row.state === 'findings';

/** Writes how much of the inventory has a valid scan, as of the report just loaded. One per report. */
export async function recordCoverage(db: Db, orgId: string, reportId: string, at: Date): Promise<void> {
  const { rows, scanners, unmatched } = await coverageOf(db, orgId, at);
  const byScope = Object.fromEntries(SCOPES.map((scope) => {
    const list = rows.filter((row) => row.scope === scope);
    return [scope, { total: list.length, covered: list.filter(covered).length }];
  }));
  const uncovered = [
    ...rows.flatMap((row) => { const category = categoryOf(row); return category ? [{ key: row.key, name: row.name, category }] : []; }),
    ...unmatched.filter((host) => host.reason === 'review').map((host) => ({ key: `ip:${host.ip}`, name: host.hostname || host.ip, category: 'MATCH_REVIEW' })),
  ];
  // Per kind of device, the worst state among the newest reports: one that cannot be trusted outweighs the ones that can.
  const worst: Record<string, string> = {};
  const order = ['healthy', 'unknown', 'degraded', 'incomplete'];
  for (const scanner of scanners) if (!(scanner.scope in worst) || order.indexOf(scanner.state) > order.indexOf(worst[scanner.scope]!)) worst[scanner.scope] = scanner.state;
  await db.insert(coverageSnapshots).values({ orgId, at, reportId, total: rows.length, covered: rows.filter(covered).length, byScope, uncovered, health: worst }).onConflictDoNothing();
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

/** A device is called recurring when it was found uncovered, the same way, in this many reports. */
export const MIN_REPEATS = 3;

export interface Recurring { key: string; name: string; category: string; count: number; firstAt: string; latestAt: string; stillUncovered: boolean }

/** Devices that keep coming back without a valid scan, the same way, in several reports. The most frequent first. */
export async function recurringExceptions(db: Pick<Db, 'select'>, orgId: string, daysAsked: number, now = new Date()): Promise<Recurring[]> {
  const days = Math.min(MAX_RANGE_DAYS, Math.max(1, Math.floor(daysAsked) || 90));
  const rows = await db.select().from(coverageSnapshots).where(and(eq(coverageSnapshots.orgId, orgId), gte(coverageSnapshots.at, new Date(now.getTime() - days * DAY)))).orderBy(asc(coverageSnapshots.at));
  const seen = new Map<string, Recurring>();
  for (const snapshot of rows) {
    for (const entry of snapshot.uncovered) {
      const id = `${entry.key}|${entry.category}`;
      const current = seen.get(id) ?? { key: entry.key, name: entry.name, category: entry.category, count: 0, firstAt: snapshot.at.toISOString(), latestAt: snapshot.at.toISOString(), stillUncovered: false };
      current.count += 1;
      current.latestAt = snapshot.at.toISOString();
      current.name = entry.name;
      seen.set(id, current);
    }
  }
  const newest = rows.at(-1)?.at.toISOString();
  return [...seen.values()].filter((entry) => entry.count >= MIN_REPEATS).map((entry) => ({ ...entry, stillUncovered: entry.latestAt === newest })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export interface ScannerHistoryRow { scope: string; snapshots: number; healthy: number; degraded: number; incomplete: number; unknown: number }

/** How often the scanner could be trusted, by kind of device, over a range. */
export async function scannerHistory(db: Pick<Db, 'select'>, orgId: string, daysAsked: number, now = new Date()): Promise<{ days: number; scopes: ScannerHistoryRow[] }> {
  const days = Math.min(MAX_RANGE_DAYS, Math.max(1, Math.floor(daysAsked) || 90));
  const rows = await db.select({ health: coverageSnapshots.health }).from(coverageSnapshots).where(and(eq(coverageSnapshots.orgId, orgId), gte(coverageSnapshots.at, new Date(now.getTime() - days * DAY))));
  const scopes = new Map<string, ScannerHistoryRow>();
  for (const { health } of rows) {
    for (const [scope, state] of Object.entries(health)) {
      const row = scopes.get(scope) ?? { scope, snapshots: 0, healthy: 0, degraded: 0, incomplete: 0, unknown: 0 };
      row.snapshots += 1;
      if (state === 'healthy' || state === 'degraded' || state === 'incomplete' || state === 'unknown') row[state] += 1;
      scopes.set(scope, row);
    }
  }
  return { days, scopes: [...scopes.values()].sort((a, b) => a.scope.localeCompare(b.scope)) };
}
