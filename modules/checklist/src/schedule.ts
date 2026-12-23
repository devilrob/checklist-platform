/** Which days a template is due and whether it was sent, in the server's calendar. */
import type { DayState } from './model.js';

const pad = (value: number) => String(value).padStart(2, '0');

/** The company's calendar day, `YYYY-MM-DD`. Every date here is compared with this one, not with UTC. */
export const dayOf = (date: Date, zone: string) => date.toLocaleDateString('sv-SE', { timeZone: zone });

export const weekdayOf = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

export function minutesOf(date: Date, zone: string): number {
  const [hours = 0, minutes = 0] = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date).split(':').map(Number);
  return hours * 60 + minutes;
}

const dueMinutes = (time: string | null, grace: number) => {
  if (!time) return null;
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * 60 + minutes + grace;
};

export function daysOfMonth(month: string): string[] {
  const [year = 0, number = 1] = month.split('-').map(Number);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return Array.from({ length: last }, (_, index) => `${month}-${pad(index + 1)}`);
}

export const addDays = (day: string, amount: number) => {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
};

/** The next day after `day` it is due, or null when it has no days. */
export const nextDue = (days: number[], day: string): string | null =>
  Array.from({ length: 7 }, (_, index) => addDays(day, index + 1)).find((entry) => days.includes(weekdayOf(entry))) ?? null;

export interface Schedule {
  days: number[];
  dueTime: string | null;
  graceMinutes: number;
  /** The first day it counted; earlier days were never due. */
  since: string;
}

/**
 * `none`: not due that day. `pending`: due but its time has not passed.
 * Without a due time a past day it was due still counts, and today is only pending.
 */
export function stateOf(schedule: Schedule, day: string, sent: ReadonlySet<string>, now: Date, zone: string): DayState {
  if (day < schedule.since || !schedule.days.includes(weekdayOf(day))) return 'none';
  if (sent.has(day)) return 'submitted';
  const today = dayOf(now, zone);
  if (day > today) return 'none';
  if (day < today) return 'missed';
  const limit = dueMinutes(schedule.dueTime, schedule.graceMinutes);
  return limit !== null && minutesOf(now, zone) > limit ? 'missed' : 'pending';
}
