/** Warranty as dates without a time: `YYYY-MM-DD`. Pure. */

export type WarrantyState = 'none' | 'ok' | 'soon' | 'over';

/** The last day covered, worked out from the purchase and never typed. Bought on 29 February, it ends on the 28th of a year without one. */
export function warrantyEnds(boughtOn: string | null, years: number | null): string | null {
  if (!boughtOn || !years) return null;
  const [year, month, day] = boughtOn.split('-').map(Number) as [number, number, number];
  const lastOfMonth = new Date(Date.UTC(year + years, month, 0)).getUTCDate();
  return new Date(Date.UTC(year + years, month - 1, Math.min(day, lastOfMonth))).toISOString().slice(0, 10);
}

/** Where the warranty stands on a day of the company's calendar. The day it ends it is still covered. */
export function warrantyState(ends: string | null, noticeDays: number | null, today: string): WarrantyState {
  if (!ends) return 'none';
  if (ends < today) return 'over';
  return noticeDays && (Date.parse(ends) - Date.parse(today)) / 86_400_000 <= noticeDays ? 'soon' : 'ok';
}

/** Today's date where the company is. */
export const todayIn = (zone: string, now = new Date()): string => new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
