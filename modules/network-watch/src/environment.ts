/** What the closet inspections take from this module: the PDU and UPS readings of one closet. */
import type { Environment, EnvironmentSource } from '@platform/core';
import { and, desc, eq, gt } from 'drizzle-orm';
import { runCheck } from './check.js';
import type { Check, PowerDevice, Reading } from './model.js';
import { closetInName, closetInPlace } from './power.js';
import { checks } from './schema.js';

const RECENT_MS = 60_000;
const fahrenheit = (celsius: number) => Math.round((celsius * 9 / 5 + 32) * 10) / 10;

/** "IDF 1", "idf-01" and "IDF01" are the same closet. */
export const closetKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/([a-z]+)0+(\d)/, '$1$2');

/** Only a reading that is current counts: an old or missing one never fills in a value. */
const current = (reading?: Reading): number | null =>
  reading && reading.value !== null && (reading.state === 'ok' || reading.state === 'warning' || reading.state === 'critical') ? reading.value : null;

const pick = (devices: PowerDevice[], of: (device: PowerDevice) => Reading | undefined, best: (a: number, b: number) => number): number | null => {
  const values = devices.map((device) => current(of(device))).filter((value): value is number => value !== null);
  return values.length ? values.reduce(best) : null;
};

export function closetEnvironment(check: Check, closet: string): Environment {
  const { power } = check;
  const none = (summary: string): Environment => ({ available: false, summary, at: check.at, devices: [], temperatureF: null, humidityPct: null, chargePct: null });
  if (power.status === 'unavailable') return none('LibreNMS could not be read, so nothing was filled in.');
  const wanted = closetKey(closet);
  // A place with more words ("IDF04, floor 2") still says its closet; for one that says none, as an address, the name of the device does.
  const found = power.devices.filter(({ location, name }) => closetKey(location) === wanted || closetKey(closetInPlace(location) ?? closetInName(name)) === wanted);
  if (!found.length) return none('No PDU or UPS of this closet was found in LibreNMS.');
  const hottest = pick(found, (device) => device.temperature, Math.max);
  const humid = pick(found, (device) => device.humidity, Math.max);
  const charge = pick(found, (device) => device.charge, Math.min);
  const read = [hottest, humid, charge].filter((value) => value !== null).length;
  return {
    available: read > 0,
    summary: read ? `Read from ${found.map((device) => device.name).join(', ')}.` : 'The devices of this closet have no recent reading, so nothing was filled in.',
    at: check.at,
    devices: found.map((device) => device.name),
    temperatureF: hottest === null ? null : fahrenheit(hottest),
    humidityPct: humid,
    chargePct: charge,
  };
}

export const environment: EnvironmentSource = {
  moduleId: 'network-watch',
  async read(context, closet, requestedBy) {
    const [recent] = await context.db.select().from(checks)
      .where(and(eq(checks.orgId, context.orgId), gt(checks.at, new Date(Date.now() - RECENT_MS)))).orderBy(desc(checks.at)).limit(1);
    const check = recent
      ? { id: recent.id, at: recent.at.toISOString(), requestedBy: recent.requestedBy, network: recent.network, power: recent.power }
      : await runCheck(context.db, context.secrets, context.orgId, requestedBy);
    if (!check) return { available: false, summary: 'LibreNMS is not connected, so nothing was filled in.', at: new Date().toISOString(), devices: [], temperatureF: null, humidityPct: null, chargePct: null };
    return closetEnvironment(check, closet);
  },
};
