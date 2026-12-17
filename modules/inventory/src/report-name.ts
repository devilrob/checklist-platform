export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The month the report is for, from a date; today's when the date is not a date. */
export function reportMonth(date: Date | string | number | undefined, now = new Date()): { month: string; year: number } {
  const given = date === undefined ? now : new Date(date);
  const valid = Number.isNaN(given.getTime()) ? now : given;
  return { month: MONTHS[valid.getUTCMonth()]!, year: valid.getUTCFullYear() };
}

/** "Monthly Inventory - December 2026.xlsx": what the file is called when it is downloaded. */
export const monthlyName = (date?: Date | string | number, now = new Date()): string => {
  const { month, year } = reportMonth(date, now);
  return `Monthly Inventory - ${month} ${year}.xlsx`;
};
