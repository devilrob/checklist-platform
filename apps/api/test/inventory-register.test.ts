import { connect, organizations } from '@platform/db';
import ExcelJS from 'exceljs';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;

let platform: Platform;
let admin: Client;
let operator: Client;
let viewer: Client;
let database: ReturnType<typeof connect>;

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  viewer = await platform.account(admin, 'viewer', 'viewer@example.com');
  database = connect(platform.config.DATABASE_URL);
  await admin.call('POST', '/api/inventory/templates/factory', {});
  for (const { id, name } of (await admin.call('GET', '/api/inventory/templates')).body.templates) made[name] = id;
});

afterAll(async () => {
  await database.close();
  await platform.stop();
});

/** The templates a company starts with, by name. */
const made: Record<string, string> = {};
const LINK = 'https://files.example.com/disposal/42';
const device = (name: string, more: object = {}) => ({ name, template: made.Laptop, place: 'Office 1', category: '2', ...more });
const add = (list: object[], more: object = {}, client: Client = operator) => client.call('POST', '/api/inventory/devices', { devices: list, ...more });
const read = async (id: string) => (await admin.call('GET', `/api/inventory/devices/${id}`)).body;
const edit = async (id: string, changes: object, more: object = {}) => {
  const { device: now } = await read(id);
  const fields = Object.fromEntries(['name', 'template', 'tag', 'serial', 'maker', 'model', 'state', 'place', 'owner', 'category', 'boughtOn', 'warrantyYears', 'noticeDays', 'ips', 'note'].map((field) => [field, now[field]]));
  return operator.call('PUT', `/api/inventory/devices/${id}`, { version: now.version, device: { ...fields, ...changes }, ...more });
};
const change = (list: { id: string; version: number }[], more: object) => operator.call('POST', '/api/inventory/devices/change', { devices: list, ...more });
const upload = (source: string, text: string) => admin.upload(`/api/inventory/snapshots?source=${source}`, `${source}.csv`, Buffer.from(text, 'utf8'));
const assets = async () => (await admin.call('GET', '/api/inventory/assets')).body as { total: number; empty: string[]; items: { key: string; name: string; unregistered: boolean; deviceId: string | null; missing: string[]; expected: string[] }[] };
const origin = (value: string, client: Client = admin) => client.call('PUT', '/api/inventory/origin', { origin: value });

describe('registering devices', () => {
  it('lets operators register, and viewers neither read nor write', async () => {
    expect((await add([device('NO-1')], {}, viewer)).status).toBe(403);
    expect((await viewer.call('GET', '/api/inventory/devices')).status).toBe(403);
    expect((await origin('register')).body.error).toBe('register_empty');
    const done = await add([device('LPT-1', { tag: 'TAG-1', serial: 'SN-1', boughtOn: '2024-02-29', warrantyYears: 1, noticeDays: 30, ips: ['192.0.2.1'] })]);
    expect(done.status).toBe(201);
    const found = await read(done.body.ids[0]);
    expect(found.device).toMatchObject({ key: 'LPT-1', tag: 'TAG-1', state: 'active', warrantyEnds: '2025-02-28', warranty: 'over', version: 1, updatedBy: 'operator@example.com', out: false });
    expect(found.history).toMatchObject([{ action: 'created', by: 'operator@example.com', changes: [] }]);
    expect((await origin('register', operator)).status).toBe(403);
  });

  it('registers many at once or none, and names the ones in the way', async () => {
    const before = (await operator.call('GET', '/api/inventory/devices')).body.total;
    expect(await add([device('NEW-1'), device('lpt-1.example.com')])).toMatchObject({ status: 409, body: { error: 'name_in_use', devices: ['lpt-1.example.com'] } });
    expect(await add([device('NEW-1'), device('NEW-2', { tag: 'tag-1' })])).toMatchObject({ status: 409, body: { error: 'tag_in_use', devices: ['NEW-2'] } });
    expect(await add([device('NEW-1'), device('new-1')])).toMatchObject({ status: 409, body: { error: 'name_in_use', devices: ['new-1'] } });
    expect(await add([device('NEW-1', { tag: 'X' }), device('NEW-2', { tag: 'x' })])).toMatchObject({ status: 409, body: { error: 'tag_in_use', devices: ['NEW-2'] } });
    expect((await add([device('NEW-1'), device('NEW-2', { place: '' })])).status).toBe(400);
    expect((await operator.call('GET', '/api/inventory/devices')).body.total).toBe(before);
    // Without a tag there is nothing to repeat.
    expect((await add([device('NEW-1'), device('NEW-2')])).status).toBe(201);
  });

  it('gives a name to only one of two people who write it at the same moment', async () => {
    const answers = await Promise.all([add([device('RACE-1')]), add([device('RACE-1')], {}, admin)]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409]);
  });

  it('refuses a save made over someone else\'s change, and keeps the change', async () => {
    const { body } = await add([device('LPT-2')]);
    const id = body.ids[0];
    const old = (await read(id)).device;
    expect((await edit(id, { place: 'Gym' })).status).toBe(200);
    expect(await operator.call('PUT', `/api/inventory/devices/${id}`, { version: old.version, device: device('LPT-2', { place: 'Lobby' }) })).toMatchObject({ status: 409, body: { error: 'changed_since' } });
    const found = await read(id);
    expect(found.device).toMatchObject({ place: 'Gym', version: 2 });
    expect(found.history[0]).toMatchObject({ action: 'edited', by: 'operator@example.com', changes: [{ field: 'place', from: 'Office 1', to: 'Gym' }] });
    expect(found.history[0].requestId).toBeTruthy();
    // Saving the same thing again is not a change.
    expect((await edit(id, {})).body).toMatchObject({ device: { version: 2 } });
    expect((await read(id)).history).toHaveLength(2);
  });
});

describe('state and place', () => {
  it('asks for the document of a disposal on every way in, and refuses a link that is not safe to open', async () => {
    const gone = device('OLD-1', { state: 'disposal' });
    expect(await add([gone])).toMatchObject({ status: 400, body: { error: 'disposal_document_required', devices: ['OLD-1'] } });
    for (const link of ['javascript:alert(1)', 'https://ana:secret@files.example.com/42', 'not a link']) expect((await add([gone], { disposalLink: link })).status).toBe(400);
    expect((await operator.call('GET', '/api/inventory/devices?q=OLD-1')).body.total).toBe(0);

    const { body } = await add([device('OLD-1'), device('OLD-2')]);
    const both = body.ids.map((id: string) => ({ id, version: 1 }));
    expect((await change(both, { state: 'disposal' })).body.error).toBe('disposal_document_required');
    expect((await edit(body.ids[0], { state: 'disposal' })).body.error).toBe('disposal_document_required');
    expect((await read(body.ids[0])).device).toMatchObject({ state: 'active', version: 1 });
    expect(await change(both, { state: 'disposal', disposalLink: LINK })).toMatchObject({ status: 200, body: { changed: 2 } });
    const found = await read(body.ids[0]);
    expect(found.papers).toMatchObject([{ kind: 'disposal', url: LINK, by: 'operator@example.com' }]);
    expect(found.history[0].changes).toEqual([{ field: 'state', from: 'active', to: 'disposal' }, { field: 'disposalLink', from: null, to: LINK }]);
    // What was already sent can still be corrected without proving it again.
    expect((await edit(body.ids[0], { note: 'Collected' })).status).toBe(200);
  });

  it('changes all the devices ticked or none', async () => {
    const { body } = await add([device('SP-1'), device('SP-2')]);
    const [first, second] = body.ids as [string, string];
    await edit(second, { place: 'Gym' });
    expect(await change([{ id: first, version: 1 }, { id: second, version: 1 }], { state: 'spare' })).toMatchObject({ status: 409, body: { devices: ['SP-2'] } });
    expect((await read(first)).device.state).toBe('active');
    expect((await change([{ id: first, version: 1 }], {})).status).toBe(400);
    expect((await change([{ id: first, version: 1 }, { id: second, version: 2 }], { state: 'spare', place: 'Store room' })).body).toMatchObject({ changed: 2, devices: expect.arrayContaining([{ id: first, version: 2 }, { id: second, version: 3 }]) });
    expect((await operator.call('GET', '/api/inventory/devices?state=spare&q=store')).body).toMatchObject({ total: 2, byState: { spare: 2 } });
  });

  it('says which systems still report a device out of service, and nothing about its warranty', async () => {
    const { body } = await add([device('OUT-1', { state: 'retired', boughtOn: '2020-01-01', warrantyYears: 1 })]);
    await upload('ad', 'Name,Operating System\nOUT-1,Windows 11 Pro\n');
    expect((await read(body.ids[0])).device).toMatchObject({ out: true, stillIn: ['ad'], warranty: 'none', warrantyEnds: '2021-01-01' });
    expect((await operator.call('GET', '/api/inventory/devices?view=out&q=OUT-')).body.items).toHaveLength(1);
    expect((await operator.call('GET', '/api/inventory/devices?view=in&q=OUT-')).body.items).toHaveLength(0);
  });
});

describe('the list made from the register', () => {
  let renamed = '';
  const scan = (id: string, name: string) => `<report id="r-${id}"><report id="r-${id}"><scan_run_status>Done</scan_run_status><scan_start>${new Date(Date.now() - 7_200_000).toISOString()}</scan_start><scan_end>${new Date(Date.now() - 3_600_000).toISOString()}</scan_end>
    <task id="t-${id}"><name>Task</name></task><host><ip>192.0.2.50</ip><end>${new Date().toISOString()}</end><detail><name>hostname</name><value>${name}</value></detail></host>
    <results max="100" start="1"><result id="x-${id}"><name>Old TLS</name><host>192.0.2.50<hostname>${name}</hostname></host><port>443/tcp</port><nvt oid="1.2.3"><cves/></nvt><severity>7.5</severity><qod><value>98</value></qod></result></results></report></report>`;

  it('joins what is registered here with what the systems know, each device once', async () => {
    await upload('ad', 'Name,Operating System,IPv4 Address\nLPT-1,Windows 11 Pro,192.0.2.1\nREN-1,Windows 11 Pro,192.0.2.50\nSTRAY-1,Windows 11 Pro,192.0.2.9\n');
    await upload('manageEngine', 'Computer Name,Operating System\nLPT-1,Windows 11 Pro\nREN-1,Windows 11 Pro\n');
    const list = await assets();
    const keys = list.items.map((asset) => asset.key);
    expect(new Set(keys).size).toBe(keys.length);
    // Registered and reported, registered only, and reported only. One out of service is not there.
    expect(keys).toEqual(expect.arrayContaining(['LPT-1', 'NEW-1', 'STRAY-1', 'REN-1']));
    expect(keys.some((key) => ['OUT-1', 'OLD-1'].includes(key))).toBe(false);
    const of = (key: string) => list.items.find((asset) => asset.key === key)!;
    expect(of('LPT-1')).toMatchObject({ deviceId: expect.any(String), unregistered: false });
    expect(of('LPT-1').missing).not.toContain('locationLogic');
    expect(of('STRAY-1')).toMatchObject({ deviceId: null, unregistered: false, missing: expect.arrayContaining(['locationLogic']) });
    expect((await operator.call('GET', '/api/inventory/origin')).body).toEqual({ origin: 'systems', registered: expect.any(Number) });
  });

  it('keeps the notes already written when it is turned on, and gives them back when it is turned off', async () => {
    const notes = async () => (await admin.call('GET', '/api/inventory/notes')).body.items as { key: string; device: string; problem: string; note: string }[];
    const before = (await notes()).find((item) => item.device === 'STRAY-1')!;
    const rest = before.problem.replace('LL', 'Inventory');
    expect(before.problem).toContain('LL, ');
    expect((await admin.call('POST', '/api/inventory/notes', { entries: [{ key: before.key, status: 'Approved Exception', note: 'Kiosk that runs without an agent until March.' }] })).body.changed).toBe(1);

    expect((await origin('register')).status).toBe(200);
    expect((await notes()).find((item) => item.device === 'STRAY-1')).toMatchObject({ problem: rest, status: 'Approved Exception', note: 'Kiosk that runs without an agent until March.' });
    const list = await assets();
    expect(list.empty).not.toContain('locationLogic');
    expect(list.items.some((asset) => asset.expected.includes('locationLogic'))).toBe(false);
    expect(list.items.find((asset) => asset.key === 'STRAY-1')).toMatchObject({ unregistered: true, deviceId: null, missing: expect.arrayContaining(['register']) });
    expect((await admin.call('GET', '/api/inventory/assets?missing=register')).body.items.map((asset: { key: string }) => asset.key)).toContain('STRAY-1');
    expect((await admin.call('GET', '/api/inventory/assets?source=register')).body.items.map((asset: { key: string }) => asset.key)).not.toContain('STRAY-1');
    expect(list.items.find((asset) => asset.key === 'NEW-1')).toMatchObject({ unregistered: false });
    expect(list.items.some((asset) => ['OUT-1', 'OLD-1'].includes(asset.key))).toBe(false);

    expect((await origin('systems')).status).toBe(200);
    expect((await notes()).find((item) => item.device === 'STRAY-1')).toMatchObject({ problem: before.problem, note: 'Kiosk that runs without an agent until March.' });
  });

  it('keeps the note of a device when it is registered, now without Location Logic among what it lacks', async () => {
    const notes = async () => (await admin.call('GET', '/api/inventory/notes')).body.items as { key: string; device: string; problem: string; note: string }[];
    const before = (await notes()).find((item) => item.device === 'REN-1')!;
    await admin.call('POST', '/api/inventory/notes', { entries: [{ key: before.key, status: 'Needs Review', note: 'Being looked at since the move of the office.' }] });
    const { body } = await add([device('REN-1')]);
    const after = (await notes()).find((item) => item.device === 'REN-1')!;
    expect(before.problem).toContain('LL');
    expect(after).toMatchObject({ problem: before.problem.split(', ').filter((label) => label !== 'LL').join(', '), note: 'Being looked at since the move of the office.' });
    renamed = body.ids[0];
  });

  it('gives the devices registered before the update the notes they had, once', async () => {
    const [kept] = await sql<{ id: string; note_key: string; problem: string }>("select id, note_key, problem from inventory_notes where asset_key = 'REN-1' and problem not like '%LL%'");
    await sql(`delete from inventory_notes where id = '${kept!.id}'`);
    const migration = await readFile(new URL('../../../modules/inventory/migrations/0015_notes_of_registered.sql', import.meta.url), 'utf8');
    await sql(migration);
    await sql(migration);
    expect(await sql("select note_key, problem from inventory_notes where asset_key = 'REN-1' and problem not like '%LL%'")).toEqual([{ note_key: kept!.note_key, problem: kept!.problem }]);
    // One only the systems know stays as it was.
    expect(await sql("select 1 from inventory_notes where asset_key = 'STRAY-1' and problem like 'LL%'")).toHaveLength(1);
  });

  it('takes the notes, the findings and the scans of a device to its new name', async () => {
    const id = renamed;
    expect((await admin.upload('/api/inventory/vulnerabilities/reports', 'scan.xml', Buffer.from(scan('1', 'REN-1')))).status).toBe(201);
    const keys = async () => ({
      findings: (await sql<{ asset_key: string }>('select asset_key from inventory_findings')).map((row) => row.asset_key),
      hosts: (await sql<{ key: string }>("select h ->> 'key' as key from inventory_scan_reports, jsonb_array_elements(hosts) h")).map((row) => row.key),
    });
    await edit(id, { name: 'REN-DRAFT' });
    expect(await keys()).toEqual({ findings: ['REN-DRAFT'], hosts: ['REN-DRAFT'] });
    await edit(id, { name: 'REN-1' });

    await origin('register');
    const item = (await admin.call('GET', '/api/inventory/notes')).body.items.find((entry: { device: string }) => entry.device === 'REN-1');
    await admin.call('POST', '/api/inventory/notes', { entries: [{ key: item.key, status: 'Needs Review', note: 'Waiting for the agent to be installed in January.' }] });
    await admin.call('PUT', '/api/inventory/vulnerabilities/coverage/device/scope', { key: 'REN-1', scope: 'server', reason: 'Runs a service' });
    const done = await edit(id, { name: 'REN-2' });
    expect(done.body.device).toMatchObject({ key: 'REN-2', name: 'REN-2' });
    expect(await keys()).toEqual({ findings: ['REN-2'], hosts: ['REN-2'] });
    expect(await sql("select asset_key, device, note_key like 'REN-2|GROUP|%' as moved from inventory_notes where note like 'Waiting%'")).toEqual([{ asset_key: 'REN-2', device: 'REN-2', moved: true }]);
    expect((await admin.call('GET', '/api/inventory/settings')).body.vulnerabilities.deviceScopes).toEqual({ 'REN-2': { scope: 'server', reason: 'Runs a service' } });

    // The next scan under the new name finds the same weakness, not another one.
    await admin.upload('/api/inventory/vulnerabilities/reports', 'scan-2.xml', Buffer.from(scan('1', 'REN-2').replaceAll('r-1', 'r-2')));
    expect(await sql('select asset_key from inventory_findings')).toEqual([{ asset_key: 'REN-2' }]);
    expect(await edit(id, { name: 'LPT-1' })).toMatchObject({ status: 409, body: { error: 'name_in_use' } });
    expect((await keys()).findings).toEqual(['REN-2']);
  });

  it('makes the monthly report from the register, with Location Logic neither asked for nor mentioned', async () => {
    // The company asks for a note when Location Logic lacks a device, and its last upload is still there, without any of these.
    await upload('locationLogic', 'Asset / Device Name,Type\nELSEWHERE-1,Laptop\n');
    const settings = (await admin.call('GET', '/api/inventory/settings')).body;
    await admin.call('PUT', '/api/inventory/settings', { ...settings, notes: { ...settings.notes, required: [...settings.notes.required, 'Missing Location Logic'] } });
    await add([device('FW-1', { template: made.Firewall, ips: ['192.0.2.254'] }), device('TV-1', { template: made.Television })]);

    const read = async () => (await admin.call('GET', '/api/inventory/notes')).body as { items: { key: string; device: string; problem: string; required: boolean; note: string }[]; blocksReport: boolean };
    const pending = (await read()).items.filter((item) => item.required && !item.note);
    expect(pending.length).toBeGreaterThan(0);
    expect(pending.some((item) => item.problem.includes('LL') || item.device === 'TV-1')).toBe(false);
    expect((await admin.download('/api/inventory/export.xlsx?confirm=1')).status).toBe(400);
    await admin.call('POST', '/api/inventory/notes', { entries: pending.map((item) => ({ key: item.key, status: 'Needs Review', note: 'The agent is to be installed in January.' })) });
    expect((await read()).blocksReport).toBe(false);

    const book = new ExcelJS.Workbook();
    await book.xlsx.load((await admin.download('/api/inventory/export.xlsx?confirm=1')).content as unknown as ArrayBuffer);
    const sheet = (name: string) => { const rows: string[][] = []; book.getWorksheet(name)!.eachRow((row) => rows.push(Array.from(row.values as unknown[], (cell) => String(cell ?? '')).slice(1))); return rows; };
    const everything = book.worksheets.map((one) => sheet(one.name).flat().join('\n')).join('\n');
    expect(everything).not.toMatch(/location ?logic|ELSEWHERE-1|OUT-1/i);
    const [head, ...rows] = sheet('WS VM SRV LPT POS Devices');
    const registered = head!.indexOf('Inventory Register');
    expect(rows.find((row) => row[0] === 'LPT-1')![registered]).toBe('Yes');
    expect(rows.find((row) => row[0] === 'STRAY-1')![registered]).toBe('');
    expect(rows.some((row) => ['FW-1', 'TV-1'].includes(row[0]!))).toBe(false);
    expect(sheet('Network Infrastructure').find((row) => row[0] === 'FW-1')!.slice(1, 3)).toEqual(['Yes', '192.0.2.254']);
  });

  it('loses no registered device from the report when Location Logic takes it for network equipment', async () => {
    await upload('locationLogic', 'Asset / Device Name,Type\nPC-9,Laptop\nLPT-1,Switch\nTV-1,Switch\nSW-9,Switch\n');
    await origin('systems');
    const settings = (await admin.call('GET', '/api/inventory/settings')).body;
    expect((await admin.call('PUT', '/api/inventory/settings', { ...settings, notes: { ...settings.notes, requireBeforeReport: false } })).status).toBe(200);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load((await admin.download('/api/inventory/export.xlsx?confirm=1')).content as unknown as ArrayBuffer);
    const names = (sheet: string) => { const found: string[] = []; book.getWorksheet(sheet)!.eachRow((row) => found.push(String(row.getCell(1).value))); return found; };
    expect(names('WS VM SRV LPT POS Devices').filter((name) => name === 'LPT-1')).toHaveLength(1);
    // The template of the television says that it is not in the report.
    expect(names('Network Infrastructure').filter((name) => ['LPT-1', 'TV-1', 'FW-1', 'SW-9'].includes(name)).sort()).toEqual(['FW-1', 'SW-9']);
  });
});

describe('the audit and the walls between companies', () => {
  it('records who did what, with field names and never what was written', async () => {
    const events = await sql<{ action: string; detail: Record<string, unknown> }>("select action, detail from audit_events where action like 'inventory.device%' or action like 'inventory.origin%'");
    expect(new Set(events.map((event) => event.action))).toEqual(new Set(['inventory.device.created', 'inventory.device.changed', 'inventory.origin.changed']));
    expect(JSON.stringify(events)).not.toContain('files.example.com');
  });

  it('never shows or changes the devices of another organization, and lets it use the same names', async () => {
    const [other] = await database.db.insert(organizations).values({ name: 'Other Co' }).returning();
    const [template] = await sql<{ id: string }>(`insert into inventory_templates (org_id, name, icon, kind, in_report, systems, mdr_either, when_known, fields, tools, norms, updated_by)
      values ($1, 'Laptop', 'laptop', 'laptop', true, '[]', false, false, '[]', '[]', '[]', 'x') returning id`, [other!.id]);
    const [foreign] = await sql<{ id: string }>(`insert into inventory_devices (org_id, key, name, template_id, tag, serial, maker, model, state, place, owner, category, ips, note, created_by, updated_by)
      values ($1, 'LPT-1', 'LPT-1', $2, 'TAG-1', '', '', '', 'active', 'Elsewhere', '', '1', '[]', '', 'x', 'x') returning id`, [other!.id, template!.id]);
    expect((await admin.call('GET', '/api/inventory/devices?q=elsewhere')).body.total).toBe(0);
    expect((await admin.call('GET', `/api/inventory/devices/${foreign!.id}`)).status).toBe(404);
    expect((await admin.call('PUT', `/api/inventory/devices/${foreign!.id}`, { version: 1, device: device('MINE') })).status).toBe(404);
    expect((await change([{ id: foreign!.id, version: 1 }], { state: 'spare' })).status).toBe(404);
    expect(await sql('select name, state from inventory_devices where id = $1', [foreign!.id])).toEqual([{ name: 'LPT-1', state: 'active' }]);
  });
});

describe('a large company', () => {
  it('answers with 5,000 devices in under a second', async () => {
    const [org] = await sql<{ id: string }>("select id from organizations where name = 'Example Co'");
    await sql(`insert into inventory_devices (org_id, key, name, template_id, tag, serial, maker, model, state, place, owner, category, ips, note, created_by, updated_by)
      select $1, 'BIG-' || n, 'BIG-' || n, $2, 'BIG-' || n, '', '', '', 'active', 'Office 1', '', '2', '[]', '', 'x', 'x' from generate_series(1, 5000) n`, [org!.id, made.Laptop]);
    for (const url of ['/api/inventory/devices?q=BIG-4', '/api/inventory/assets?q=BIG-4']) {
      await admin.call('GET', url);
      const start = performance.now();
      expect((await admin.call('GET', url)).body.total).toBe(1111);
      expect(performance.now() - start).toBeLessThan(1000);
    }
  });
});
