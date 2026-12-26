/**
 * Temperature, humidity and battery charge of the PDUs and UPSs of one LibreNMS group, ported from V7.
 * `get` reads a LibreNMS API path.
 */
import { LibreNmsError } from './librenms.js';
import type { Power, PowerDevice, PowerStatus, Reading, ReadingState, Rules, Unavailable } from './model.js';
import { isDown, locationIn, type Raw } from './scope.js';

export type Get = (path: string) => Promise<unknown>;

const AT_ONCE = 8;
const GROUP_NAME = /pdu.*ups|ups.*pdu|pdu/i;

type SensorClass = 'temperature' | 'humidity' | 'charge';

export const noPower = (reason: Unavailable): Power => ({ status: 'unavailable', reason, devices: [], unrecognized: 0 });

const listIn = (data: unknown, key: string): Raw[] => {
  const list = (data as Record<string, unknown> | null)?.[key] ?? data;
  return Array.isArray(list) ? (list as Raw[]) : [];
};

/** The devices of a group, whichever way this LibreNMS version wraps them. */
function groupDevices(data: unknown): Raw[] {
  const body = data as { groups?: { devices?: Raw[] }[]; group?: { devices?: Raw[] } } & Record<string, unknown>;
  const found = body.groups?.[0]?.devices ?? body.group?.devices
    ?? [body, ...Object.values(body)].find((value) => Array.isArray(value) && (value as Raw[])[0]?.device_id !== undefined);
  return Array.isArray(found) ? (found as Raw[]) : [];
}

function firstSensor(data: unknown): Raw | null {
  const body = data as { health?: unknown; sensors?: unknown } | unknown[] | null;
  if (!body) return null;
  if (Array.isArray(body)) return (body[0] as Raw) ?? null;
  const list = body.health ?? body.sensors;
  if (Array.isArray(list)) return (list[0] as Raw) ?? null;
  return (list as Raw) ?? null;
}

const has = (sensor: Raw | null | undefined) => sensor?.sensor_current !== null && sensor?.sensor_current !== undefined;

/** LibreNMS moves `lastupdate` only when a value changes, so a steady reading is as recent as the last poll. */
function readingTime(sensor: Raw | null, device: Raw): string | null {
  const times = [sensor?.lastupdate ?? sensor?.sensor_last_updated, device.last_polled]
    .filter((value): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value)))
    .sort((a, b) => Date.parse(b) - Date.parse(a));
  return times[0] ?? null;
}

const limit = (value: unknown) => (value === null || value === undefined ? null : Number(value));

function reading(sensor: Raw, device: Raw, staleMs: number, now: number): Reading {
  const value = Number(sensor.sensor_current);
  const at = readingTime(sensor, device);
  const [high, low, highWarn, lowWarn] = [sensor.sensor_limit, sensor.sensor_limit_low, sensor.sensor_limit_warn, sensor.sensor_limit_low_warn].map(limit);
  const above = (bound: number | null | undefined) => bound != null && value >= bound;
  const below = (bound: number | null | undefined) => bound != null && value <= bound;
  const state: ReadingState = !at || now - Date.parse(at) > staleMs
    ? 'stale'
    : !Number.isFinite(value)
      ? 'unsupported'
      : above(high) || below(low) ? 'critical' : above(highWarn) || below(lowWarn) ? 'warning' : 'ok';
  const direction = above(high) || above(highWarn) ? 'high' : below(low) || below(lowWarn) ? 'low' : undefined;
  const crossed = state === 'critical' ? (above(high) ? high : low) : state === 'warning' ? (above(highWarn) ? highWarn : lowWarn) : null;
  return { value: Number.isFinite(value) ? value : null, state, ...(direction && { direction }), ...(crossed != null && { limit: crossed }), at };
}

const written = (kind: string, number: string, letter = '') => `${kind.toUpperCase()}${number.replace(/^0+(?=\d)/, '').padStart(2, '0')}${letter.toUpperCase()}`;

/** The closet a device name says: "idf-04pdu-01", "pdu-idf04m" and "mdf-bat-07". A letter after the number is part of it. */
export function closetInName(name: string): string {
  const lower = name.toLowerCase();
  const found = /(?:^|[^a-z])(idf|mdf)[\s_-]?(\d{1,4})(?:([a-z])(?![a-z]))?/.exec(lower) ?? /^(idf|mdf)-[a-z]+-(\d{1,4})(?:-\d+)?$/.exec(lower);
  return found ? written(found[1]!, found[2]!, found[3]) : '';
}

/** Where LibreNMS says a device is. Its name is only read when that place is empty or says nothing. */
export function placeOf(name: string, location: string): string {
  const place = location.trim();
  const closet = /^(idf|mdf)[\s_-]*(\d{1,4})[\s_-]?([a-z]?)$/i.exec(place);
  if (closet) return written(closet[1]!, closet[2]!, closet[3]);
  return /^(?:idf|mdf|uninitialized|unknown)?$/i.test(place) ? closetInName(name) : place;
}

/** The closet written in a longer place ("IDF04M, floor 2"), whole or not at all: "IDF04-2" is another closet, not IDF04. Null when it names none. */
export function closetInPlace(place: string): string | null {
  if (!/(?:^|[^a-z])(?:idf|mdf)[\s_-]?\d/i.test(place)) return null;
  const found = /(?:^|[^a-z])(idf|mdf)[\s_-]?(\d{1,4})(?:[\s_-]?([a-z]))?(?=$|[\s,;:()/])/i.exec(place);
  return found ? written(found[1]!, found[2]!, found[3]) : '';
}

const RANK: Record<ReadingState, number> = { down: 5, critical: 4, warning: 3, stale: 2, unread: 2, ok: 1, unsupported: 0 };
const AS_STATUS: Record<ReadingState, PowerStatus> = {
  down: 'critical', critical: 'critical', warning: 'warning', stale: 'unverified', unread: 'unverified', ok: 'ok', unsupported: 'unsupported',
};

/** `places` is where the list of all devices says each one is: some versions of LibreNMS leave it out of the devices of a group. */
export async function readPower(get: Get, rules: Rules, now: number, places: Promise<Map<string | null, string>>): Promise<Power> {
  const wanted = rules.powerDeviceGroup.toLowerCase();
  const groups = listIn(await get('/api/v0/devicegroups'), 'groups');
  const group = wanted
    ? groups.find((item) => String(item.name ?? '').toLowerCase() === wanted || String(item.id ?? item.group_id) === wanted)
    : groups.find((item) => GROUP_NAME.test(String(item.name ?? '')));
  const groupId = group?.id ?? group?.group_id;
  if (groupId === undefined || groupId === null) return noPower('no_power_group');
  const members = groupDevices(await get(`/api/v0/devicegroups/${encodeURIComponent(String(groupId))}?full=1`));

  const kinds = new Map<string, 'pdu' | 'ups'>();
  for (const device of members) {
    const words = ['sysName', 'sysname', 'display', 'hostname', 'type', 'os'].map((key) => String(device[key] ?? '')).join(' ').toLowerCase();
    const named = (markers: string[]) => markers.some((marker) => words.includes(marker.toLowerCase()));
    if (named(rules.pduNameMarkers)) kinds.set(String(device.device_id), 'pdu');
    else if (named(rules.upsNameMarkers)) kinds.set(String(device.device_id), 'ups');
  }

  // All sensors at once; what is missing is asked per device afterwards.
  let bulkFailed = false;
  const sensors = new Map<string, Raw>();
  const key = (deviceId: string, sensorClass: SensorClass) => `${deviceId}:${sensorClass}`;
  try {
    for (const sensor of listIn(await get('/api/v0/resources/sensors'), 'sensors')) {
      if (Number(sensor.sensor_deleted) === 1) continue;
      const id = String(sensor.device_id);
      const kind = kinds.get(id);
      const sensorClass = sensor.sensor_class as SensorClass;
      const used = kind === 'pdu' ? sensorClass === 'temperature' || sensorClass === 'humidity' : kind === 'ups' && sensorClass === 'charge';
      if (used && !sensors.has(key(id, sensorClass))) sensors.set(key(id, sensorClass), sensor);
    }
  } catch {
    bulkFailed = true;
  }

  const wantedReadings: { id: string; sensorClass: SensorClass }[] = [];
  for (const [id, kind] of kinds) {
    for (const sensorClass of kind === 'pdu' ? (['temperature', 'humidity'] as const) : (['charge'] as const)) {
      if (!has(sensors.get(key(id, sensorClass)))) wantedReadings.push({ id, sensorClass });
    }
  }

  // A missing sensor is only believed when LibreNMS actually answered.
  const unread = new Set<string>();
  const resolve = async ({ id, sensorClass }: { id: string; sensorClass: SensorClass }) => {
    const known = sensors.get(key(id, sensorClass));
    try {
      const path = `/api/v0/devices/${encodeURIComponent(id)}/health/${sensorClass}`;
      let sensor = known ?? null;
      if (!sensor?.sensor_id) sensor = firstSensor(await get(path));
      if (!sensor?.sensor_id) return;
      const answer = (await get(`${path}/${encodeURIComponent(String(sensor.sensor_id))}`)) as Raw | null;
      const detail = has(answer) ? answer : firstSensor(answer);
      sensors.set(key(id, sensorClass), { ...sensor, ...detail });
    } catch (error) {
      const notFound = error instanceof LibreNmsError && error.status === 404;
      if (bulkFailed || known || !notFound) unread.add(key(id, sensorClass));
    }
  };
  for (let index = 0; index < wantedReadings.length; index += AT_ONCE) {
    await Promise.all(wantedReadings.slice(index, index + AT_ONCE).map(resolve));
  }
  if (bulkFailed && unread.size && ![...sensors].some(([name, sensor]) => !name.endsWith(':humidity') && has(sensor))) {
    return noPower('unreachable');
  }

  const placed = await places;
  const staleMs = rules.powerStaleMinutes * 60_000;
  const devices: PowerDevice[] = [];
  let unrecognized = 0;
  for (const device of members) {
    const id = String(device.device_id);
    const kind = kinds.get(id);
    if (!kind) {
      unrecognized += 1;
      continue;
    }
    const hostname = String(device.hostname || device.ip || id);
    const name = String(device.display || device.sysName || device.sysname || hostname);
    const lastSeen = (device.last_polled ?? device.last_ping ?? device.last_discovered ?? null) as string | null;
    const down = isDown(device.status) || device.disabled === true || device.disabled === 1;
    const read = (sensorClass: SensorClass): Reading => {
      // Device state first: the last value of an unreachable device says nothing.
      if (down) return { value: null, state: 'down', at: lastSeen };
      const sensor = sensors.get(key(id, sensorClass));
      if (sensor && has(sensor)) return reading(sensor, device, staleMs, now);
      return { value: null, state: unread.has(key(id, sensorClass)) ? 'unread' : 'unsupported', at: lastSeen };
    };
    const base = { deviceId: id, kind, name, hostname, ip: (device.ip as string) || null, location: placeOf(name, placed.get(id) || locationIn(device)) };
    if (kind === 'pdu') {
      const temperature = read('temperature');
      const humidity = read('humidity');
      // Temperature and humidity count alike; the worst one names the device.
      const worst = RANK[humidity.state] > RANK[temperature.state] ? humidity : temperature;
      devices.push({ ...base, status: AS_STATUS[worst.state], temperature, humidity });
    } else {
      const charge = read('charge');
      // No charge left is a dead battery whatever the limits say.
      const batteryDead = !down && charge.value === 0;
      devices.push({ ...base, status: batteryDead ? 'critical' : AS_STATUS[charge.state], charge, ...(batteryDead && { batteryDead }) });
    }
  }
  devices.sort((a, b) => `${a.location}|${a.name}`.toLowerCase().localeCompare(`${b.location}|${b.name}`.toLowerCase()));

  const worst = (['critical', 'warning', 'unverified'] as const).find((status) => devices.some((device) => device.status === status));
  const nothingRead = devices.every((device) => device.status === 'unsupported');
  return { status: !devices.length ? 'empty' : (worst ?? (nothingRead ? 'unverified' : 'ok')), devices, unrecognized };
}
