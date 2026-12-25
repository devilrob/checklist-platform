import { type AnyColumn, type SQL, sql } from 'drizzle-orm';

/** Rows where any of these columns contains the text; nothing when there is no text. */
export function contains(text: string | undefined, ...columns: AnyColumn[]): SQL | undefined {
  const wanted = (text ?? '').trim().slice(0, 100).replace(/[\\%_]/g, (char) => `\\${char}`);
  return wanted ? sql`(${sql.join(columns.map((column) => sql`${column} ilike ${`%${wanted}%`}`), sql` or `)})` : undefined;
}
