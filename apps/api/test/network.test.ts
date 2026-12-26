import { v7Import } from '@modules/network-watch/import';
import { daily, frequent } from '@modules/network-watch/tasks';
import { SecretStore } from '@platform/core';
import { connect, organizations } from '@platform/db';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;

const TOKEN = 'test-librenms-token';
const now = () => new Date().toISOString();

/** What the fake LibreNMS answers; tests change it. */
const lnms = {
  failing: new Set<string>(),
  asked: [] as string[],
  devices: [] as object[],
  group: [] as object[],
  sensors: [] as object[],
};

let platform: Platform;
let admin: Client;
let viewer: Client;
let server: Server;
let address: string;

const sw = (id: number, changes: object = {}) => ({
  device_id: id, hostname: `core-${id}.example.com`, sysName: `core-${id}`, os: 'ios', hardware: 'Cisco switch', status: true,
  last_polled: now(), community: 'not-to-be-kept', ...changes,
});

beforeAll(async () => {
  server = createServer((request, response) => {
    const path = request.url!.split('?')[0]!;
    lnms.asked.push(path);
    if (request.headers['x-auth-token'] !== TOKEN) return void response.writeHead(401).end();
    if (lnms.failing.has(path)) return void response.writeHead(500).end();
    const body = path === '/api/v0/devices' ? { devices: lnms.devices }
      : path === '/api/v0/devicegroups' ? { groups: [{ id: 7, name: 'PDU & UPS' }] }
        : path === '/api/v0/devicegroups/7' ? { devices: lnms.group }
          : path === '/api/v0/resources/sensors' ? { sensors: lnms.sensors }
            : null;
    if (!body) return void response.writeHead(404).end();
    response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  address = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  viewer = await platform.account(admin, 'viewer', 'viewer@example.com');
});

afterAll(async () => {
  await platform.stop();
  server.close();
});

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

const connection = (changes: object = {}) => ({ url: address, verifyTls: true, ca: '', ...changes });
const rules = async () => (await admin.call('GET', '/api/network/rules')).body;
const check = async () => (await admin.call('POST', '/api/network/checks')).body;

describe('connection', () => {
  it('says so while there is none', async () => {
    expect((await admin.call('GET', '/api/network/overview')).body).toMatchObject({ configured: false, latest: null });
    expect((await admin.call('POST', '/api/network/checks')).body.error).toBe('not_configured');
  });

  it('keeps the token write-only and asks for it again when the address changes', async () => {
    await admin.call('PUT', '/api/network/connection', connection({ url: 'http://127.0.0.1:9', token: TOKEN }));
    expect((await admin.call('PUT', '/api/network/connection', connection())).body.error).toBe('token_required');
    expect((await admin.call('PUT', '/api/network/connection', connection({ token: TOKEN }))).status).toBe(200);
    const stored = (await admin.call('GET', '/api/network/connection')).body;
    expect(stored).toEqual({ ...connection(), tokenConfigured: true });
    expect(JSON.stringify(await sql('select * from settings'))).not.toContain(TOKEN);
    expect(JSON.stringify(await sql('select * from audit_events'))).not.toContain(TOKEN);
    expect(await sql("select 1 from secrets where key like 'network.token.%'")).toHaveLength(1);
    expect((await admin.call('PUT', '/api/network/connection', connection({ url: 'ftp://example.com' }))).status).toBe(400);
  });

  it('lets only administrators change it and viewers only look', async () => {
    expect((await viewer.call('GET', '/api/network/connection')).status).toBe(403);
    expect((await viewer.call('POST', '/api/network/checks')).status).toBe(403);
    expect((await viewer.call('GET', '/api/network/overview')).status).toBe(200);
  });
});

describe('switches and firewalls', () => {
  it('reports healthy, down and silent devices, keeping nothing secret', async () => {
    lnms.devices = [sw(1), sw(2, { status: false }), sw(3, { last_polled: '2020-01-01 00:00:00' }), { device_id: 4, hostname: 'files', os: 'windows', status: true }];
    const result = await check();
    expect(result.network).toMatchObject({ status: 'attention', listed: 4, assessed: 3, down: 1, stale: 1 });
    expect(result.network.findings.map((finding: { state: string }) => finding.state)).toEqual(['down', 'stale']);
    const devices = (await viewer.call('GET', '/api/network/devices')).body.devices;
    expect(devices).toContainEqual(expect.objectContaining({ id: '4', role: 'excluded', rule: 'excluded_endpoint' }));
    expect(JSON.stringify([devices, await sql('select * from network_inventory'), await sql('select * from network_checks')])).not.toContain('not-to-be-kept');

    lnms.devices = [sw(1)];
    expect((await check()).network).toMatchObject({ status: 'healthy', findings: [] });
  });

  it('never calls an empty scope or a failed query healthy', async () => {
    lnms.devices = [];
    expect((await check()).network).toMatchObject({ status: 'unavailable', reason: 'empty_scope' });
    lnms.devices = [sw(1)];
    lnms.failing.add('/api/v0/devices');
    expect((await check()).network).toMatchObject({ status: 'unavailable', reason: 'bad_response' });
    lnms.failing.clear();
    await admin.call('PUT', '/api/network/connection', connection({ token: 'wrong' }));
    expect((await check()).network).toMatchObject({ status: 'unavailable', reason: 'unauthorized' });
    await admin.call('PUT', '/api/network/connection', connection({ token: TOKEN }));
  });

  it('keeps a switched-off kind out, whatever its type says', async () => {
    lnms.devices = [sw(1, { type: 'network' }), { device_id: 2, hostname: 'edge', type: 'firewall', status: true, last_polled: now() }];
    const preview = async (changes: object) =>
      (await admin.call('POST', '/api/network/rules/preview', { ...(await rules()), ...changes })).body.devices.map((item: { role: string }) => item.role);
    expect(await preview({ includeSwitches: false })).toEqual(['excluded', 'firewall']);
    expect(await preview({ includeFirewalls: false })).toEqual(['switch', 'excluded']);
  });

  it('previews rules without saving them and applies saved ones', async () => {
    lnms.devices = [sw(1), { device_id: 9, hostname: 'edge-gw-01', os: 'other', status: true, last_polled: now() }];
    const proposed = { ...(await rules()), firewallPatterns: ['^edge-gw-'], excludedDeviceIds: ['1'] };
    const preview = (await admin.call('POST', '/api/network/rules/preview', proposed)).body;
    expect(preview).toMatchObject({ listed: 2, included: 1 });
    expect(preview.devices[1]).toMatchObject({ role: 'firewall', rule: 'firewall_name' });
    expect((await rules()).firewallPatterns).toEqual([]);
    expect((await admin.call('PUT', '/api/network/rules', { ...proposed, switchPatterns: ['('] })).status).toBe(400);
    await admin.call('PUT', '/api/network/rules', proposed);
    expect((await check()).network).toMatchObject({ status: 'healthy', assessed: 1 });
  });
});

describe('power', () => {
  const device = (id: number, name: string, changes: object = {}) => ({ device_id: id, hostname: name, status: true, last_polled: now(), ...changes });
  const sensor = (id: number, sensorClass: string, value: number, changes: object = {}) => ({
    sensor_id: id * 10, device_id: id, sensor_class: sensorClass, sensor_current: value, ...changes,
  });

  it('puts each device where LibreNMS says, and reads its name only when that says nothing', async () => {
    const places: [string, string | object | null, string][] = [
      ['pdu-idf04m', 'IDF04M', 'IDF04M'], ['pdu-idf05', 'IDF09', 'IDF09'], ['pdu-idf06', { location: 'idf-6b' }, 'IDF06B'], ['pdu-idf07', 'Main street 1', 'Main street 1'],
      ['pdu-idf08m', null, 'IDF08M'], ['idf-10pdu-01', 'IDF', 'IDF10'], ['pdu-idf11', 'Uninitialized', 'IDF11'], ['mdf-pdu-12', '', 'MDF12'],
    ];
    lnms.sensors = [];
    lnms.group = places.map(([name, location], index) => device(index + 1, name, { location }));
    const placed = async () => (await check()).power.devices.map((item: { name: string; location: string }) => [item.name, item.location]).sort();
    expect(await placed()).toEqual(places.map(([name, , expected]) => [name, expected]).sort());
    // Some versions leave the place out of the devices of a group, and give it in the list of all of them.
    const before = lnms.devices;
    lnms.group = [device(1, 'pdu-idf04')];
    lnms.devices = [device(1, 'pdu-idf04', { location: 'IDF04M' })];
    expect(await placed()).toEqual([['pdu-idf04', 'IDF04M']]);
    lnms.devices = [device(1, 'pdu-idf04', { location: { location: 'IDF-04-M' } })];
    expect(await placed()).toEqual([['pdu-idf04', 'IDF04M']]);
    // Without that list the reading is still kept.
    lnms.failing.add('/api/v0/devices');
    expect(await placed()).toEqual([['pdu-idf04', 'IDF04']]);
    lnms.failing.clear();
    lnms.devices = before;
  });

  it('judges temperature, humidity and battery against the limits of LibreNMS', async () => {
    lnms.group = [
      device(1, 'idf-04pdu-01'), device(2, 'mdf-pdu-10'), device(3, 'mdf-bat-07'), device(4, 'idf02-ups'),
      device(5, 'idf-05pdu-01', { status: false }), device(6, 'strip'), device(7, 'idf-07pdu-01'),
    ];
    lnms.sensors = [
      sensor(1, 'temperature', 22), sensor(1, 'humidity', 80, { sensor_limit_warn: 70 }),
      sensor(2, 'temperature', 45, { sensor_limit: 40 }), sensor(2, 'humidity', 40),
      sensor(3, 'charge', 0), sensor(4, 'charge', 100), sensor(5, 'temperature', 20),
    ];
    const { power } = await check();
    const of = (name: string) => power.devices.find((item: { name: string }) => item.name === name);
    expect(power).toMatchObject({ status: 'critical', unrecognized: 1 });
    expect(of('idf-04pdu-01')).toMatchObject({ status: 'warning', location: 'IDF04', humidity: { state: 'warning', direction: 'high' } });
    expect(of('mdf-pdu-10')).toMatchObject({ status: 'critical', location: 'MDF10', temperature: { value: 45, state: 'critical', limit: 40 } });
    expect(of('mdf-bat-07')).toMatchObject({ status: 'critical', batteryDead: true });
    expect(of('idf02-ups')).toMatchObject({ status: 'ok' });
    // The last value of an unreachable device says nothing.
    expect(of('idf-05pdu-01')).toMatchObject({ status: 'critical', temperature: { value: null, state: 'down' } });
    expect(of('idf-07pdu-01')).toMatchObject({ status: 'unsupported' });
    const [today] = (await viewer.call('GET', '/api/network/history')).body;
    expect(today).toMatchObject({ maxTemperature: 45 });
    // One device, one line: what is wrong with it, and not each reading an unreachable one did not give.
    const { attention } = (await viewer.call('GET', '/api/network/overview')).body;
    expect(attention.map((item: { name: string }) => item.name)).toEqual(['idf-05pdu-01', 'mdf-bat-07', 'mdf-pdu-10', 'idf-04pdu-01']);
    expect(attention.map((item: { issues: object[] }) => item.issues)).toEqual([
      [{ what: 'down', state: 'down', value: null }], [{ what: 'battery', state: 'critical', value: 0 }],
      [{ what: 'temperature', state: 'critical', value: 45, direction: 'high', limit: 40 }], [{ what: 'humidity', state: 'warning', value: 80, direction: 'high', limit: 70 }],
    ]);
    // The checklist lists what is wrong, and says apart which ones have no sensor.
    const found = (await admin.call('POST', '/api/checklist/evidence/power')).body;
    expect(found).toMatchObject({ status: 'attention', summary: '6 PDU and UPS devices read: 3 critical, 1 with a warning, 1 without a sensor.' });
    expect(found.lines).toHaveLength(4);
    expect(found.lines.join()).not.toContain('idf-07pdu-01');
    expect(found.notes).toEqual([expect.stringContaining('No sensor in LibreNMS: idf-07pdu-01 (IDF07).')]);
    expect(found.figures).toContainEqual({ label: 'No sensor', value: 1 });
    expect(found.table.rows).toHaveLength(4);
    expect(found.table.rows.map((row: { text: string }[]) => row[5]!.text)).toEqual(expect.arrayContaining(['battery dead', 'critical', 'warning']));
  });

  it('needs a time, an answer and at least one reading to call power good', async () => {
    lnms.group = [device(1, 'idf-04pdu-01', { last_polled: null })];
    lnms.sensors = [sensor(1, 'temperature', 22)];
    expect((await check()).power).toMatchObject({ status: 'unverified', devices: [{ temperature: { state: 'stale' } }] });

    lnms.group = [device(1, 'idf-04pdu-01')];
    lnms.sensors = [];
    // The fake answers "not found" for a device without that sensor.
    expect((await check()).power).toMatchObject({ status: 'unverified', devices: [{ status: 'unsupported' }] });
    lnms.failing.add('/api/v0/devices/1/health/temperature');
    expect((await check()).power).toMatchObject({ status: 'unverified', devices: [{ temperature: { state: 'unread' } }] });
    lnms.failing.clear();
  });

  it('does not take an old or unread value as good', async () => {
    lnms.group = [device(1, 'idf-04pdu-01', { last_polled: '2020-01-01 00:00:00' })];
    lnms.sensors = [sensor(1, 'temperature', 22, { lastupdate: '2020-01-01 00:00:00' })];
    expect((await check()).power).toMatchObject({ status: 'unverified', devices: [{ temperature: { state: 'stale' } }] });
    lnms.failing.add('/api/v0/resources/sensors').add('/api/v0/devices/1/health/temperature').add('/api/v0/devices/1/health/humidity');
    expect((await check()).power).toMatchObject({ status: 'unavailable', reason: 'unreachable' });
    lnms.failing.clear();
    lnms.failing.add('/api/v0/devicegroups');
    expect((await check()).power).toMatchObject({ status: 'unavailable' });
    lnms.failing.clear();
    await admin.call('PUT', '/api/network/rules', { ...(await rules()), powerDeviceGroup: 'Elsewhere' });
    expect((await check()).power).toMatchObject({ status: 'unavailable', reason: 'no_power_group' });
    await admin.call('PUT', '/api/network/rules', { ...(await rules()), powerDeviceGroup: '' });
  });
});

describe('what needs a look', () => {
  it('says since when, and what had problems each day of the company', async () => {
    await sql('delete from network_checks');
    lnms.group = [];
    await admin.call('PUT', '/api/network/rules', { ...(await rules()), excludedDeviceIds: [] });
    const minutesAgo = async (minutes: number) => sql("update network_checks set at = now() - make_interval(mins => $1) where at > now() - interval '5 seconds'", [minutes]);
    const overview = async () => (await viewer.call('GET', '/api/network/overview')).body;

    // Wrong in every check there is: it can only be said that it was so already then.
    lnms.devices = [sw(1, { status: false })];
    await check();
    await minutesAgo(60);
    await check();
    expect((await overview()).attention).toMatchObject([{ deviceId: '1', area: 'network', kind: 'switch', severity: 'bad', known: false }]);

    await sql('delete from network_checks');
    lnms.devices = [sw(1)];
    await check();
    await minutesAgo(60);
    lnms.devices = [sw(1, { status: false })];
    await check();
    await minutesAgo(40);
    // A check that could not read says nothing: the problem neither ended nor began there.
    lnms.failing.add('/api/v0/devices');
    await check();
    await minutesAgo(20);
    lnms.failing.clear();
    await check();
    const { attention, old } = await overview();
    expect(old).toBe(false);
    expect(attention).toMatchObject([{ known: true }]);
    expect(Math.round((Date.now() - Date.parse(attention[0].since)) / 60_000)).toBe(40);

    // A check of long ago is not how things are now.
    await sql("update network_checks set at = at - interval '50 minutes'");
    expect((await overview()).old).toBe(true);

    // 03:30 UTC is still the day before in New York.
    const [{ timezone }] = (await sql<{ timezone: string }>('select timezone from organizations')) as [{ timezone: string }];
    await sql("update organizations set timezone = 'America/New_York'");
    const [day] = (await sql<{ day: string }>("select to_char(now() - interval '3 days', 'YYYY-MM-DD') as day")) as [{ day: string }];
    const before = new Date(Date.parse(`${day.day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    await sql("update network_checks set at = $1::timestamptz + (at - (select max(at) from network_checks))", [`${day.day}T03:30:00Z`]);
    expect((await viewer.call('GET', '/api/network/history')).body).toMatchObject([{ day: before, checks: 4, attention: 2, unavailable: 1, powerChecks: 0 }]);
    const problems = (await viewer.call('GET', `/api/network/history/${before}`)).body;
    expect(problems).toMatchObject({ zone: 'America/New_York', problems: [{ deviceId: '1', checks: 2, to: `${day.day}T03:30:00.000Z`, issues: [{ what: 'down' }] }] });
    expect((await viewer.call('GET', `/api/network/history/${day.day}`)).body.problems).toEqual([]);
    expect((await viewer.call('GET', '/api/network/history/yesterday')).status).toBe(400);
    await sql('update organizations set timezone = $1', [timezone]);
  });
});

describe('scheduled work and import', () => {
  let database: ReturnType<typeof connect>;
  let secrets: SecretStore;
  let orgId: string;

  beforeAll(async () => {
    database = connect(platform.config.DATABASE_URL);
    secrets = new SecretStore(database.db, platform.config.APP_MASTER_KEY);
    [{ id: orgId }] = (await database.db.select().from(organizations)) as [{ id: string }];
  });
  afterAll(() => database.close());

  it('checks on its own and forgets checks after a month', async () => {
    const context = { db: database.db, orgId, secrets, sendMail: async () => false };
    const count = async () => (await sql<{ n: number }>('select count(*)::int as n from network_checks'))[0]!.n;
    const before = await count();
    await frequent.run(context);
    expect(await count()).toBe(before + 1);
    expect(await sql('select 1 from network_checks where requested_by is null')).toHaveLength(1);
    await sql("update network_checks set at = now() - interval '31 days' where requested_by is not null");
    await daily.run(context);
    expect(await count()).toBe(1);
  });

  it('brings V7 settings across without overwriting what is set here', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'v7-network-'));
    await mkdir(join(folder, 'data'));
    const v7 = new DatabaseSync(join(folder, 'data', 'app.sqlite3'));
    v7.exec('create table kv_json (k text primary key, v text not null, updated_at integer not null)');
    v7.prepare('insert into kv_json values (?, ?, 0)').run('config', JSON.stringify({ libreNmsUrl: 'librenms.example.com/' }));
    v7.close();
    await writeFile(join(folder, 'data', 'network-watch-settings.json'), JSON.stringify({
      hostnamePatterns: ['^HQ-FW-', '^HQ-SW-', '('], excludedHostnames: ['lab'], staleAfterMinutes: 45, powerDeviceGroup: 'Power',
    }));
    const run = (apply: boolean) => v7Import.run({ db: database.db, orgId, secrets, folder, apply });
    await sql("delete from settings where key like 'network-watch.%'");

    const trial = await run(false);
    expect(trial.counts).toMatchObject({ 'firewall name patterns': 1, 'switch name patterns': 1, 'excluded devices': 1, 'LibreNMS address found': 1 });
    expect((await rules()).firewallPatterns).toEqual([]);

    await run(true);
    expect(await rules()).toMatchObject({ firewallPatterns: ['^HQ-FW-'], switchPatterns: ['^HQ-SW-'], staleAfterMinutes: 45, powerDeviceGroup: 'Power' });
    expect((await admin.call('GET', '/api/network/connection')).body).toMatchObject({ url: 'http://librenms.example.com', tokenConfigured: false });
    expect((await run(true)).notes).toEqual(expect.arrayContaining(['Device rules already set here were kept.', 'The connection already set here was kept.']));
    await rm(folder, { recursive: true, force: true });
  });
});
