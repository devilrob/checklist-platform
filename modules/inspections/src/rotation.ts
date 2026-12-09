/** Which closet is next. One rule for the plan, the calendar and the screen that suggests it. */
import { weekdayOf } from './schedule.js';

export interface RotationCloset {
  id: string;
  code: string;
  location: string;
  floor: string;
  priority: number;
  days: number[];
  /** Day of its last inspection before the plan starts, and how many there have been. */
  last: string | null;
  count: number;
  /** The day it was added: before it, it was not expected. */
  since?: string;
}

/** The longest without an inspection first; then the fewest inspections, the lowest priority number and the code. */
const order = (a: RotationCloset, b: RotationCloset) =>
  (a.last ?? '').localeCompare(b.last ?? '') || a.count - b.count || a.priority - b.priority || a.code.localeCompare(b.code) || a.id.localeCompare(b.id);

export interface RotationDay {
  date: string;
  weekday: number;
  eligible: number;
  proposals: RotationCloset[];
}

/**
 * For each day from `from` to `to` (inclusive), the closets the rotation proposes. A closet inspected on a day
 * (`done`) is counted before the next day is planned, so the plan follows what really happened.
 */
export function plan(closets: RotationCloset[], days: string[], perDay: number, done: Map<string, string[]>): RotationDay[] {
  const state = new Map(closets.map((closet) => [closet.id, { ...closet }]));
  return days.map((date) => {
    const weekday = weekdayOf(date);
    const already = done.get(date) ?? [];
    for (const id of already) {
      const entry = state.get(id);
      if (entry) {
        entry.last = date;
        entry.count += 1;
      }
    }
    const open = [...state.values()].filter((closet) => (!closet.days.length || closet.days.includes(weekday)) && (!closet.since || closet.since <= date));
    const proposals = open.filter((closet) => !already.includes(closet.id)).sort(order).slice(0, Math.max(0, perDay - already.length));
    for (const proposal of proposals) {
      proposal.last = date;
      proposal.count += 1;
    }
    return { date, weekday, eligible: open.length, proposals: proposals.map((closet) => closets.find((entry) => entry.id === closet.id)!) };
  });
}
