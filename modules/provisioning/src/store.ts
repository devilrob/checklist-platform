import { readSetting } from '@platform/core';
import { type Db, organizations } from '@platform/db';
import { eq } from 'drizzle-orm';
import { type AllowedGroup, DEFAULT_SETTINGS, SETTINGS_KEY, type Settings } from './model.js';

export async function readSettings(db: Pick<Db, 'select'>, orgId: string): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await readSetting<Partial<Settings>>(db, orgId, SETTINGS_KEY)) };
}

/** The company's clock: every time on the screens is shown in it. */
export async function zoneOf(db: Pick<Db, 'select'>, orgId: string): Promise<string> {
  const [row] = await db.select({ zone: organizations.timezone }).from(organizations).where(eq(organizations.id, orgId));
  return row?.zone ?? 'UTC';
}

export const CREDENTIAL_SECRET = 'provisioning.credential';
export const GRAPH_SECRET = 'provisioning.graph';
/** The operator's own directory account, kept only while their request is being carried out. */
export const operatorSecret = (requestId: string) => `provisioning.operator.${requestId}`;
export const PRIVILEGED_KEY = 'provisioning.privileged';

/** The privileged groups an administrator has said may be given, with confirmation. */
export async function readPrivileged(db: Pick<Db, 'select'>, orgId: string): Promise<AllowedGroup[]> {
  return (await readSetting<{ groups: AllowedGroup[] }>(db, orgId, PRIVILEGED_KEY))?.groups ?? [];
}

/** A password waiting for its one use (and its one reveal). */
export const PASSWORD_PREFIX = 'provisioning.password.';
export const passwordSecret = (requestId: string) => `${PASSWORD_PREFIX}${requestId}`;
