/** Whether what the module depends on is set up and answering, and what has been going on. */
import { audit, readSetting, type TaskContext, writeSetting } from '@platform/core';
import type { ExchangeProbe } from '@platform/directory';
import { connections } from './directory.js';
import { exchangeConfigured, sourceOf } from './mailbox-sync.js';
import { textOf } from './service.js';
import { readSettings } from './store.js';

export const PROBE_KEY = 'provisioning.exchangeProbe';

export interface StoredProbe { at: string; source: string; result: ExchangeProbe | null; error: string }

/** The last check of the organization that is connected now; one of another organization counts as none. */
export async function readProbe(db: Parameters<typeof readSetting>[0], orgId: string, source: string): Promise<StoredProbe | null> {
  const kept = await readSetting<StoredProbe>(db, orgId, PROBE_KEY);
  return kept && kept.source === source ? kept : null;
}

/** Asks Exchange, with reads only, what the application may do, and keeps the answer. */
export async function probeExchange(context: TaskContext, requestId: string): Promise<void> {
  const { db, orgId, secrets } = context;
  const settings = await readSettings(db, orgId);
  if (!exchangeConfigured(settings)) return;
  const exchange = await connections().exchange(orgId, settings, secrets);
  if (!exchange) return;
  let result: ExchangeProbe | null = null;
  let error = '';
  try {
    result = await exchange.probe();
  } catch (failure) {
    error = textOf(failure);
  }
  const probe: StoredProbe = { at: new Date().toISOString(), source: sourceOf(settings), result, error };
  await writeSetting(db, orgId, PROBE_KEY, probe);
  await audit(db, { orgId, actor: 'system', action: 'provisioning.exchange.checked', detail: { ok: result !== null && !result.error, ...(error ? { reason: error } : {}) }, requestId });
}
