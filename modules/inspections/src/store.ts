import { readSetting } from '@platform/core';
import { type Db, organizations } from '@platform/db';
import { eq } from 'drizzle-orm';
import { DEFAULT_SETTINGS, SETTINGS_KEY, type Settings } from './model.js';

/** The company's time zone: "today" and the due time are read in it. */
export async function zoneOf(db: Pick<Db, 'select'>, orgId: string): Promise<string> {
  const [row] = await db.select({ zone: organizations.timezone }).from(organizations).where(eq(organizations.id, orgId));
  return row?.zone ?? 'UTC';
}

export async function readSettings(db: Pick<Db, 'select'>, orgId: string): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await readSetting<Partial<Settings>>(db, orgId, SETTINGS_KEY)) };
}
