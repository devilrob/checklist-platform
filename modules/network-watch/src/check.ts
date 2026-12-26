/** One check of a company's network: asks LibreNMS and keeps the result. */
import { readSetting, type SecretStore } from '@platform/core';
import type { Db } from '@platform/db';
import { assess, unavailable } from './assess.js';
import { client, LibreNmsError, type Target } from './librenms.js';
import { type Check, DEFAULT_RULES, type Device, type Rules, type Unavailable } from './model.js';
import { noPower, readPower } from './power.js';
import { checks, inventory } from './schema.js';
import { deviceRecords, toDevice } from './scope.js';

export const CONNECTION_KEY = 'network-watch.connection';
export const RULES_KEY = 'network-watch.rules';

export interface StoredConnection {
  url: string;
  verifyTls: boolean;
  ca: string;
  tokenRef: string | null;
}

export const readRules = async (db: Db, orgId: string): Promise<Rules> =>
  ({ ...DEFAULT_RULES, ...(await readSetting<Partial<Rules>>(db, orgId, RULES_KEY)) });

export async function readTarget(db: Db, secrets: SecretStore, orgId: string): Promise<Target | null> {
  const stored = await readSetting<StoredConnection>(db, orgId, CONNECTION_KEY);
  const token = stored?.tokenRef ? await secrets.get(orgId, stored.tokenRef) : null;
  return stored && token ? { url: stored.url, verifyTls: stored.verifyTls, ca: stored.ca, token } : null;
}

const reasonOf = (error: unknown): Unavailable => (error instanceof LibreNmsError ? error.reason : 'bad_response');

export async function listDevices(target: Target, rules: Rules): Promise<Device[]> {
  return deviceRecords(await client(target)('/api/v0/devices')).map((raw) => toDevice(raw, rules));
}

/** Null when the company has no connection to LibreNMS. A failed query is kept as `unavailable`. */
export async function runCheck(db: Db, secrets: SecretStore, orgId: string, requestedBy: string | null): Promise<Check | null> {
  const target = await readTarget(db, secrets, orgId);
  if (!target) return null;
  const rules = await readRules(db, orgId);
  const now = Date.now();

  const listing = listDevices(target, rules).then((devices) => ({ devices }), (error: unknown) => ({ reason: reasonOf(error) }));
  const places = listing.then((answer) => new Map('devices' in answer ? answer.devices.map((device) => [device.id, device.location]) : []));
  const [listed, power] = await Promise.all([
    listing,
    readPower(client(target), rules, now, places).catch((error: unknown) => noPower(reasonOf(error))),
  ]);
  const network = 'devices' in listed ? assess(listed.devices, rules, now) : unavailable(listed.reason);

  if ('devices' in listed) {
    const values = { devices: listed.devices, at: new Date(now) };
    await db.insert(inventory).values({ orgId, ...values }).onConflictDoUpdate({ target: inventory.orgId, set: values });
  }
  const [row] = await db.insert(checks).values({ orgId, at: new Date(now), requestedBy, network, power }).returning();
  return { id: row!.id, at: row!.at.toISOString(), requestedBy, network, power };
}
