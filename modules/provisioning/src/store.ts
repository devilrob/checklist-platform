import { readSetting } from '@platform/core';
import type { Db } from '@platform/db';
import { type AllowedGroup, DEFAULT_SETTINGS, SETTINGS_KEY, type Settings } from './model.js';

export async function readSettings(db: Pick<Db, 'select'>, orgId: string): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await readSetting<Partial<Settings>>(db, orgId, SETTINGS_KEY)) };
}

export const CREDENTIAL_SECRET = 'provisioning.credential';
export const GRAPH_SECRET = 'provisioning.graph';
/** A password waiting for its one use (and its one reveal). */
/** The operator's own directory account, kept only while their request is being carried out. */
export const operatorSecret = (requestId: string) => `provisioning.operator.${requestId}`;
export const PRIVILEGED_KEY = 'provisioning.privileged';

/** The privileged groups an administrator has said may be given, with confirmation. */
export async function readPrivileged(db: Pick<Db, 'select'>, orgId: string): Promise<AllowedGroup[]> {
  return (await readSetting<{ groups: AllowedGroup[] }>(db, orgId, PRIVILEGED_KEY))?.groups ?? [];
}

export const passwordSecret = (requestId: string) => `provisioning.password.${requestId}`;
