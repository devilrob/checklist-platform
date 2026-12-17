import type { ModuleJob } from '@platform/core';
import { manifest } from './manifest.js';
import { CONNECTORS } from './connector-model.js';
import { syncGreenbone, syncSource } from './sync.js';

/** Work asked for from the screen. */
export const job: ModuleJob = {
  moduleId: manifest.id,
  async run(context, data, requestId) {
    const connector = CONNECTORS.find((name) => name === data.connector);
    if (connector === 'greenbone') await syncGreenbone(context, requestId);
    else if (connector) await syncSource(context, connector, requestId);
  },
};
