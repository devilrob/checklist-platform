import type { ModuleJob } from '@platform/core';
import { manifest } from './manifest.js';
import { syncActiveDirectory } from './sync.js';

/** Work asked for from the screen. */
export const job: ModuleJob = {
  moduleId: manifest.id,
  async run(context, data, requestId) {
    if (data.connector === 'ad') await syncActiveDirectory(context, requestId);
  },
};
