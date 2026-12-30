import type { ModuleJob } from '@platform/core';
import { manifest } from './manifest.js';
import { CONNECTORS } from './connector-model.js';
import { runReport, sendRun } from './report-run.js';
import { syncGreenbone, syncTechnical, syncWhole } from './sync.js';

/** Work asked for from the screen. */
export const job: ModuleJob = {
  moduleId: manifest.id,
  async run(context, data, requestId) {
    if (typeof data.report === 'string') return runReport(context, data.report, data.send === true, requestId);
    if (typeof data.sendReport === 'string') {
      await sendRun(context, data.sendReport, requestId);
      return;
    }
    if (typeof data.testEmail === 'string') {
      await context.sendMail({ to: data.testEmail, subject: 'Inventory report: test message', text: 'If you can read this, the monthly inventory report can be sent to this address.' });
      return;
    }
    if (data.technical === true) return syncTechnical(context, requestId);
    const connector = CONNECTORS.find((name) => name === data.connector);
    if (connector === 'greenbone') await syncGreenbone(context, requestId);
    else if (connector) await syncWhole(context, connector, requestId, true);
  },
};
