import { readSetting } from '@platform/core';
import type { Db } from '@platform/db';
import { DEFAULT_SETTINGS, SETTINGS_KEY, type Settings } from './model.js';

export async function readSettings(db: Pick<Db, 'select'>, orgId: string): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await readSetting<Partial<Settings>>(db, orgId, SETTINGS_KEY)) };
}

export const CREDENTIAL_SECRET = 'provisioning.credential';
export const GRAPH_SECRET = 'provisioning.graph';
/** A password waiting for its one use (and its one reveal). */
export const passwordSecret = (requestId: string) => `provisioning.password.${requestId}`;
