import { z } from 'zod';
import { warrantyEnds } from './warranty.js';

/** What an auditor asks of a register: that warranties are watched, that someone goes over it, and that nothing is kept longer than said. Pure. */

export const COMPLIANCE_KEY = 'inventory.compliance';
export const REVIEW_MONTHS = [0, 3, 6, 12] as const;
/** 0 is for ever. */
export const KEEP_YEARS = [0, 3, 5, 7, 10] as const;
export const complianceSchema = z.object({ reviewMonths: z.literal(REVIEW_MONTHS), keepYears: z.literal(KEEP_YEARS) });
export type Compliance = z.infer<typeof complianceSchema>;
export const DEFAULT_COMPLIANCE: Compliance = { reviewMonths: 12, keepYears: 0 };

export interface Review { at: string; by: string; inService: number; needs: number; out: number; note: string }
export interface ComplianceView extends Compliance {
  /** The day the next review is due; none when they are off or nothing is registered. */
  due: string | null;
  late: boolean;
  reviews: Review[];
  /** How many devices out of service would go tonight with each choice. */
  leaving: Record<string, number>;
}
export interface PersonRow { id: string; name: string; email: string; devices: number }
/** `mentioned`: devices where the name, or personal data of who had them before, may still be written, which only a person can judge. */
export interface Erased { freed: number; mentioned: string[] }

/** The same day some months later, or the last one of a shorter month. */
export function monthsAfter(day: string, months: number): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(date, last))).toISOString().slice(0, 10);
}

/** `last` is the day of the last review or, before the first one, the day the first device was registered. */
export const reviewDue = (last: string | null, months: number): string | null => (last && months ? monthsAfter(last, months) : null);

export interface Covered { id: string; out: boolean; boughtOn: string | null; warrantyYears: number | null; noticeDays: number | null }
/** The month in which each device was announced, and for which end of warranty. */
export type Told = Record<string, { month: string; ends: string }>;

/**
 * The devices to tell of, by month. A month tells at once of every device whose notice starts in it, so there is one message and not one a day.
 * One registered when its notice had already started is told of in the month it is found. A new end of warranty is news again.
 */
export function noticesOf(devices: Covered[], told: Told, today: string): { told: Told; months: Map<string, string[]>; fresh: Set<string> } {
  const month = today.slice(0, 7);
  const next: Told = {};
  const months = new Map<string, string[]>();
  const fresh = new Set<string>();
  for (const { id, out, boughtOn, warrantyYears, noticeDays } of devices) {
    const ends = warrantyEnds(boughtOn, warrantyYears);
    if (out || !noticeDays || !ends || ends < today) continue;
    const starts = new Date(Date.parse(ends) - noticeDays * 86_400_000).toISOString();
    if (starts.slice(0, 7) > month) continue;
    const before = told[id]?.ends === ends ? told[id] : null;
    const entry = before ?? { month, ends };
    if (!before) fresh.add(month);
    next[id] = entry;
    months.set(entry.month, [...(months.get(entry.month) ?? []), id]);
  }
  return { told: next, months, fresh };
}

/** When one that left then goes for good; null: never. */
export function keptUntil(left: Date, years: number): Date | null {
  if (!years) return null;
  const until = new Date(left);
  until.setUTCFullYear(until.getUTCFullYear() + years);
  return until;
}

/** Devices that left service before this moment are no longer kept. */
export function keptSince(now: Date, years: number): Date {
  const since = new Date(now);
  since.setUTCFullYear(since.getUTCFullYear() - years);
  return since;
}
