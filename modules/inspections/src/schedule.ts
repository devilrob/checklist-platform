/** Days in the company's calendar. Every date here is compared with this one, not with UTC. */
const pad = (value: number) => String(value).padStart(2, '0');

export const dayOf = (date: Date, zone: string) => date.toLocaleDateString('sv-SE', { timeZone: zone });

export const weekdayOf = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

export function minutesOf(date: Date, zone: string): number {
  const [hours = 0, minutes = 0] = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date).split(':').map(Number);
  return hours * 60 + minutes;
}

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

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
