/** The rotation read from the stored inspections. */
import type { Db } from '@platform/db';
import { and, eq, sql } from 'drizzle-orm';
import { plan, type RotationDay } from './rotation.js';
import { addDays, dayOf, daysBetween } from './schedule.js';
import { closets, inspections } from './schema.js';

/** The days from `from` to `to`, inclusive. */
function rangeOf(from: string, to: string): string[] {
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

/** The longest stretch of days the rotation is simulated over, so that a far date cannot make the server build millions of days. */
export const MAX_SPAN_DAYS = 800;

export interface LoadedPlan {
  days: RotationDay[];
  /** Closets inspected on each day, by code, for the days asked about. */
  done: Map<string, { id: string; code: string }[]>;
}

/**
 * What the rotation proposes from `from` to `to`, counting every inspection already made. The state starts
 * from the oldest of `from` and today, so that a closet inspected today is not proposed again today.
 */
export async function loadPlan(db: Db, orgId: string, zone: string, from: string, to: string, perDay: number): Promise<LoadedPlan> {
  const start = [from, dayOf(new Date(), zone)].sort()[0]!;
  if (daysBetween(start, to) > MAX_SPAN_DAYS) throw new RangeError('invalid_range');
  const rows = await db.select().from(closets).where(and(eq(closets.orgId, orgId), eq(closets.active, true)));
  const history = await db.select({ closetId: inspections.closetId, last: sql<string>`max(${inspections.localDate})::text`, count: sql<number>`count(*)::int` })
    .from(inspections).where(and(eq(inspections.orgId, orgId), sql`${inspections.localDate} < ${start}`)).groupBy(inspections.closetId);
  const made = await db.select({ closetId: inspections.closetId, code: inspections.closetCode, day: sql<string>`${inspections.localDate}::text` }).from(inspections)
    .where(and(eq(inspections.orgId, orgId), sql`${inspections.localDate} between ${start} and ${to}`));
  const done = new Map<string, string[]>();
  const named = new Map<string, { id: string; code: string }[]>();
  for (const entry of made) {
    if (!entry.closetId) continue;
    done.set(entry.day, [...(done.get(entry.day) ?? []), entry.closetId]);
    named.set(entry.day, [...(named.get(entry.day) ?? []), { id: entry.closetId, code: entry.code }]);
  }
  const state = rows.map((row) => {
    const seen = history.find((entry) => entry.closetId === row.id);
    return {
      id: row.id, code: row.code, location: row.location, floor: row.floor, priority: row.priority, days: row.days,
      last: seen?.last ?? null, count: seen?.count ?? 0, since: dayOf(row.createdAt, zone),
    };
  });
  const days = plan(state, rangeOf(start, to), perDay, done).filter((day) => day.date >= from);
  return { days, done: named };
}
