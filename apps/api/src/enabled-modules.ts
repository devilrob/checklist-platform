import { isModuleEnabled } from '@platform/core';
import type { Db } from '@platform/db';
import { moduleManifests } from './modules.js';

export { isModuleEnabled };

export async function enabledModules(db: Db, orgId: string): Promise<string[]> {
  const states = await Promise.all(moduleManifests.map(async ({ id }) => ((await isModuleEnabled(db, orgId, id)) ? id : null)));
  return states.filter((id) => id !== null);
}
