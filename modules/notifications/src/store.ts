import { readSetting } from '@platform/core';
import { type Db, organizations } from '@platform/db';
import { eq } from 'drizzle-orm';
import { DEFAULT_SETTINGS, SETTINGS_KEY, type Settings } from './model.js';

/** The company's time zone: the times of a maintenance are typed and shown in it. */
export async function zoneOf(db: Pick<Db, 'select'>, orgId: string): Promise<string> {
  const [row] = await db.select({ zone: organizations.timezone }).from(organizations).where(eq(organizations.id, orgId));
  return row?.zone ?? 'UTC';
}

export async function organizationName(db: Pick<Db, 'select'>, orgId: string): Promise<string> {
  const [row] = await db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, orgId));
  return row?.name ?? '';
}

/** Whether there is a mail server to send with; without one every notice stays unsent. */
export const mailReady = async (db: Pick<Db, 'select'>, orgId: string): Promise<boolean> => (await readSetting(db, orgId, 'smtp')) !== null;

export async function readSettings(db: Pick<Db, 'select'>, orgId: string): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await readSetting<Partial<Settings>>(db, orgId, SETTINGS_KEY)) };
}
