/** The calendar month of a date in a time zone, `YYYY-MM`. */
export function monthReader(zone: string): (date: Date) => string {
  const format = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit' });
  return (date) => format.format(date);
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The month the report is for in the company's time zone, from a date; today's when the date is not a date. */
export function reportMonth(date: Date | string | number | undefined, now = new Date(), zone = 'UTC'): { month: string; year: number } {
  const given = date === undefined ? now : new Date(date);
  const valid = Number.isNaN(given.getTime()) ? now : given;
  const [year, month] = monthReader(zone)(valid).split('-').map(Number);
  return { month: MONTHS[month! - 1]!, year: year! };
}

/** "Monthly Inventory - December 2026.xlsx": what the file is called when it is downloaded. */
export const monthlyName = (date?: Date | string | number, now = new Date(), zone = 'UTC'): string => {
  const { month, year } = reportMonth(date, now, zone);
  return `Monthly Inventory - ${month} ${year}.xlsx`;
};
