import { useConnections } from '@modules/inventory/connections';
import { job } from '@modules/inventory/job';
import { daily, frequent } from '@modules/inventory/tasks';
import { SecretStore } from '@platform/core';
import { connect, organizations } from '@platform/db';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;

let platform: Platform;
let admin: Client;
let operator: Client;
let database: ReturnType<typeof connect>;
let org = '';
let laptop = '';
const TOKEN = 'not-a-real-token';
const BASE = '/api/inventory/connectors/manageEngine';

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

/** A server that only exists here: what it lists, how each computer answers, and what it was asked. */
let computers: { resource_id: number; resource_name: string }[] = [{ resource_id: 1, resource_name: 'TEC-1' }, { resource_id: 2, resource_name: 'TEC-2' }, { resource_id: 9, resource_name: 'NOT-HERE' }];
let summary: (id: string) => { status?: number; body: unknown } = () => ({ body: {} });
const asked: string[] = [];
const good = (memory: string) => ({ body: { status: 'success', message_response: { compdetailssummary: {
  computer_hardware_summary: { device_manufacturer: 'Dell', device_model: 'Latitude', processor: 'Example CPU', memory, serial_number: 'SN-1' }, computer_disk_summary: { total_size: '476' }, computer_os_summary: { os_cd_key: 'KEEP-OUT' },
} } } });

const context = () => ({ db: database.db, orgId: org, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY), sendMail: async () => true });
/** As every morning, or as when a person asks for it, which insists on what failed. */
const read = async (byHand = false) => {
  asked.length = 0;
  if (byHand) await job.run(context(), { connector: 'manageEngine' }, 'test');
  else await daily.run(context());
  return (await admin.call('GET', BASE)).body.status;
};
const add = async (name: string) => { const answer = await operator.call('POST', '/api/inventory/devices', { devices: [{ name, template: laptop, place: 'Office 1', category: '2' }] }); expect(answer.status, JSON.stringify(answer.body)).toBe(201); return answer.body.ids[0] as string; };
const detail = async (id: string) => (await operator.call('GET', `/api/inventory/devices/${id}`)).body;
const given = async (id: string) => (await detail(id)).given;
const settings = async (more: object) => { const saved = (await admin.call('GET', BASE)).body.settings; expect((await admin.call('PUT', BASE, { ...saved, ...more })).status).toBe(200); };

let first = '';
beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  database = connect(platform.config.DATABASE_URL);
  org = (await database.db.select().from(organizations))[0]!.id;
  await admin.call('POST', '/api/inventory/templates/factory', {});
  const { templates } = (await admin.call('GET', '/api/inventory/templates')).body as { templates: (Record<string, unknown> & { id: string; name: string; version: number })[] };
  const template = templates.find((entry) => entry.name === 'Laptop')!;
  laptop = template.id;
  const parts = ['name', 'icon', 'kind', 'inReport', 'otherSystems', 'mdrEither', 'whenKnown', 'tools'];
  const definition = {
    ...Object.fromEntries(parts.map((part) => [part, template[part]])), systems: ['manageEngine'], norms: [],
    fields: [...['place', 'state', 'category'].map((field) => ({ field, from: 'each' })), ...['cpu', 'ram', 'disk', 'maker', 'serial'].map((field) => ({ field, from: 'manageEngine' }))],
  };
  const saved = await admin.call('PUT', `/api/inventory/templates/${laptop}`, { version: template.version, definition });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
  useConnections({
    greenbone: async () => { throw new Error('not used'); },
    activeDirectory: () => ({ computers: async () => [] }),
    http: async (call) => {
      const url = new URL(call.url);
      expect(call.method ?? 'GET').toBe('GET');
      if (url.pathname.endsWith('/compdetailssummary')) {
        asked.push(url.searchParams.get('resid')!);
        const { status = 200, body } = summary(url.searchParams.get('resid')!);
        return { status, body: JSON.stringify(body) };
      }
      const list = url.pathname.split('/').at(-1)!;
      return { status: 200, body: JSON.stringify({ status: 'success', message_response: { [list]: computers, total: computers.length } }) };
    },
  });
  await settings({ enabled: true, baseUrl: 'https://me.example.test' });
  await admin.call('PUT', `${BASE}/secrets/password`, { value: TOKEN });
  first = await add('TEC-1');
});

afterAll(async () => {
  useConnections();
  await database.close();
  await platform.stop();
});

describe('the technical data of the registered devices', () => {
  it('is not asked for while its list has not been read', async () => {
    summary = () => good('16289');
    await job.run(context(), { technical: true }, 'test');
    expect(asked).toEqual([]);
    expect(await detail(first)).toMatchObject({ given: {}, asking: [] });
  });

  it('is read for what is registered, only once while it is recent, and says when', async () => {
    expect(await read()).toMatchObject({ state: 'ok', details: { technical: 1, technicalLeft: 0 } });
    expect(asked).toEqual(['1']);
    expect(await given(first)).toMatchObject({ cpu: { value: 'Example CPU', system: 'manageEngine' }, ram: { value: '16 GB' }, disk: { value: '476 GB' }, maker: { value: 'Dell' }, serial: { value: 'SN-1', at: expect.stringMatching(/^20/) } });
    await read();
    expect(asked).toEqual([]);
    const kept = JSON.stringify([await sql('select * from inventory_device_facts'), await sql('select * from audit_events')]);
    expect(kept).not.toMatch(/KEEP-OUT|not-a-real-token/);
    expect((await sql<{ detail: object }>("select detail from audit_events where action = 'inventory.technical.read'"))[0]!.detail).toEqual({ source: 'manageEngine', read: 1, failed: 0, left: 0 });
  });

  it('keeps the last value and its date when the system fails, and the list stays good', async () => {
    const before = await given(first);
    await sql("update inventory_device_facts set tried_at = now() - interval '40 days', read_at = $1::timestamptz - interval '40 days'", [before.ram.at]);
    summary = () => ({ status: 500, body: {} });
    expect(await read()).toMatchObject({ state: 'ok', count: 3, technicalError: expect.stringContaining('HTTP 500') });
    expect(asked).toEqual(['1']);
    const after = await given(first);
    expect(after.ram.value).toBe('16 GB');
    expect(Date.parse(after.ram.at)).toBeLessThan(Date.parse(before.ram.at));
    // It is not insisted on the same day unless a person asks; the next one it is read, and the new value replaces the old.
    await read();
    expect(asked).toEqual([]);
    await read(true);
    expect(asked).toEqual(['1']);
    await sql("update inventory_device_facts set tried_at = now() - interval '1 day'");
    summary = () => good('32768');
    expect(await read()).not.toHaveProperty('technicalError', expect.stringMatching(/./));
    expect((await given(first)).ram.value).toBe('32 GB');
  });

  it('stops asking a system that fails again and again', async () => {
    computers = [...computers, ...[3, 4, 5].map((id) => ({ resource_id: id, resource_name: `TEC-${id}` }))];
    for (const name of ['TEC-2', 'TEC-3', 'TEC-4', 'TEC-5']) await add(name);
    summary = () => ({ status: 503, body: {} });
    expect(await read()).toMatchObject({ details: { technical: 0, technicalLeft: 4 } });
    expect(asked).toHaveLength(3);
  });

  it('says in the device that it is being asked for or why it did not come, the reason only to who can mend it', async () => {
    computers = [...computers, { resource_id: 8, resource_name: 'TEC-8' }];
    summary = () => good('16289');
    await read(true);
    const id = await add('TEC-8');
    expect((await detail(id)).asking).toEqual([{ system: 'manageEngine', failed: false, reason: '' }]);
    // A list read by an earlier version says no number: it is read again, and the device is asked about at once.
    summary = () => ({ status: 403, body: { error_code: 1010, error_description: 'Not authorised' } });
    await sql("update inventory_snapshots set records = (select jsonb_agg(record - 'ref') from jsonb_array_elements(records) record) where source = 'manageEngine'");
    asked.length = 0;
    await job.run(context(), { technical: true }, 'test');
    expect(asked).toContain('8');
    expect((await detail(id)).asking).toEqual([{ system: 'manageEngine', failed: true, reason: '' }]);
    expect((await admin.call('GET', `/api/inventory/devices/${id}`)).body.asking).toEqual([{ system: 'manageEngine', failed: true, reason: expect.stringContaining('1010') }]);
    summary = () => good('16289');
    await read(true);
    expect(await detail(id)).toMatchObject({ asking: [], given: { cpu: { value: 'Example CPU' } } });
    // A connection that cannot even be opened leaves no trace in the device, and it is said all the same.
    computers = [...computers, { resource_id: 9, resource_name: 'TEC-9' }];
    await read(true);
    const other = await add('TEC-9');
    await admin.call('PUT', `${BASE}/secrets/password`, { value: '' });
    await job.run(context(), { technical: true }, 'test');
    expect((await admin.call('GET', `/api/inventory/devices/${other}`)).body.asking).toEqual([{ system: 'manageEngine', failed: true, reason: expect.stringContaining('secret is missing') }]);
    await admin.call('PUT', `${BASE}/secrets/password`, { value: TOKEN });
    // By the clock it is left alone for an hour, and then asked about without anybody doing anything.
    asked.length = 0;
    await frequent.run(context());
    expect(asked).toEqual([]);
    await sql("update settings set value = jsonb_set(value, '{technicalAt}', to_jsonb('2020-01-01T00:00:00.000Z'::text)) where key like '%manageEngine%' and value ? 'technicalAt'");
    await frequent.run(context());
    expect(asked).toEqual(['9']);
    expect((await detail(other)).asking).toEqual([]);
    // With nobody left to ask about, no system is called.
    asked.length = 0;
    await frequent.run(context());
    expect(asked).toEqual([]);
    // A list that never says the numbers is read again once, not every quarter hour, and the device says so.
    const without = "update inventory_snapshots set records = (select jsonb_agg(record - 'ref') from jsonb_array_elements(records) record) where source = 'manageEngine'";
    const extra = await (async () => { computers = [...computers, { resource_id: 10, resource_name: 'TEC-10' }]; await read(true); return add('TEC-10'); })();
    await sql(without);
    asked.length = 0;
    await frequent.run(context());
    expect(asked).toEqual([]);
    expect((await admin.call('GET', `/api/inventory/devices/${extra}`)).body.asking).toEqual([{ system: 'manageEngine', failed: true, reason: 'no_number' }]);
    await read(true);
    // What only the system says is found too.
    expect((await operator.call('GET', '/api/inventory/devices?q=sn-1&view=in')).body).toMatchObject({ byKind: { [laptop]: expect.any(Number) }, items: expect.arrayContaining([expect.objectContaining({ name: 'TEC-8', serial: '', about: { model: '', serial: 'SN-1' } })]) });
  });

  it('forgets what was said of another machine with the same name', async () => {
    computers = computers.map((entry) => (entry.resource_name === 'TEC-1' ? { ...entry, resource_id: 77 } : entry));
    summary = (id) => (id === '77' ? { status: 404, body: {} } : good('8192'));
    await read();
    expect(asked).toContain('77');
    expect(await given(first)).toEqual({});
  });

  it('does not ask about one out of service', async () => {
    const id = await add('TEC-6');
    computers = [...computers, { resource_id: 6, resource_name: 'TEC-6' }];
    const { version } = (await operator.call('GET', `/api/inventory/devices/${id}`)).body.device;
    expect((await operator.call('POST', '/api/inventory/devices/change', { devices: [{ id, version }], state: 'retired' })).status).toBe(200);
    await read();
    expect(asked).not.toContain('6');
  });

  it('shows in the test which data was understood, and only names of the rest', async () => {
    summary = () => good('16289');
    const tried = (await admin.call('POST', `${BASE}/test`, {})).body;
    expect(tried).toMatchObject({ ok: true, technical: { device: 'TEC-1', found: ['cpu', 'ram', 'disk', 'serial', 'maker', 'model'], error: '' } });
    expect(tried.technical.names).toContain('computer_os_summary.os_cd_key');
    expect(JSON.stringify(tried)).not.toMatch(/KEEP-OUT|SN-1/);
    summary = () => ({ status: 403, body: {} });
    expect((await admin.call('POST', `${BASE}/test`, {})).body).toMatchObject({ ok: true, technical: { found: [], error: expect.stringContaining('HTTP 403') } });
    expect((await operator.call('POST', `${BASE}/test`, {})).status).toBe(403);
  });
});
