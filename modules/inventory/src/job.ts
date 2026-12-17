import type { ModuleJob } from '@platform/core';
import { manifest } from './manifest.js';
import { sourceParam } from './model.js';
import { syncSource } from './sync.js';

/** Work asked for from the screen. */
export const job: ModuleJob = {
  moduleId: manifest.id,
  async run(context, data, requestId) {
    const source = sourceParam.safeParse(data.connector);
    if (source.success) await syncSource(context, source.data, requestId);
  },
};
