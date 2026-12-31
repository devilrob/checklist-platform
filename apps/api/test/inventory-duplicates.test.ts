import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;
interface Side { id: string | null; version: number; name: string; sources: string[]; about: Record<string, string> }

let platform: Platform;
let admin: Client;
let operator: Client;
let viewer: Client;
const made: Record<string, string> = {};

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
  await admin.call('POST', '/api/inventory/templates/factory', {});
  for (const { id, name } of (await admin.call('GET', '/api/inventory/templates')).body.templates) made[name] = id;
  await upload('locationLogic', 'Asset / Device Name,Type,Serial Number,Asset Tag,Model\nOLD-PC,Laptop,SN-10001,TR-1,Model 1\nSAME-PC,Laptop,SN-10002,TR-2,Model 2\nLONE-PC,Laptop,SN-10003,TR-3,Model 3\nSTORE-LPT-15,Laptop,SN-10004,,\n');
});
afterAll(() => platform.stop());

const upload = (source: string, text: string) => admin.upload(`/api/inventory/snapshots?source=${source}`, `${source}.csv`, Buffer.from(text, 'utf8'));
const device = (name: string, more: object = {}) => ({ name, template: made.Laptop, place: 'Office 1', category: '2', ...more });
const add = async (name: string, more: object = {}): Promise<string> => { const answer = await operator.call('POST', '/api/inventory/devices', { devices: [device(name, more)] }); expect(answer.status, JSON.stringify(answer.body)).toBe(201); return answer.body.ids[0]; };
const read = async (id: string) => (await admin.call('GET', `/api/inventory/devices/${id}`)).body;
const versionOf = async (id: string): Promise<number> => (await read(id)).device.version;
const look = async (name: string, more: object = {}) => (await operator.call('POST', '/api/inventory/devices/look', { template: made.Laptop, devices: [{ name, ...more }] })).body[0];
const pairs = async () => ((await operator.call('GET', '/api/inventory/devices/duplicates')).body.pairs as { device: Side; other: Side; reasons: string[] }[]).map(({ device: one, other, reasons }) => [one.name, other.name, reasons.join('+')]);
const same = async (id: string, other: object, is = true, client = operator) => client.call('POST', '/api/inventory/devices/same', { id, version: await versionOf(id), other, same: is });
const listed = async () => ((await admin.call('GET', '/api/inventory/assets')).body.items as { name: string; presence: object; deviceId: string | null }[]);

describe('before registering a device', () => {
  it('says that Location Logic has it, and what it says of it', async () => {
    expect(await look('SAME-PC')).toMatchObject({ taken: '', sources: ['locationLogic'], says: { serial: 'SN-10002', tag: 'TR-2', model: 'Model 2' }, alike: [] });
    expect(await look('NOBODY-9')).toMatchObject({ taken: '', sources: [], alike: [] });
  });

  it('asks whether it is one with its serial number, its Tag Ref or almost its name', async () => {
    const of = async (...asked: Parameters<typeof look>) => ((await look(...asked)).alike as (Side & { reasons: string[] })[]).map((other) => [other.name, other.id, other.reasons.join('+')]);
    expect(await of('NEW-PC', { serial: 'sn 10001' })).toEqual([['OLD-PC', null, 'serial']]);
    expect(await of('NEW-PC', { tag: 'tr-3' })).toEqual([['LONE-PC', null, 'tag']]);
    expect(await of('STORE-LPT15')).toEqual([['STORE-LPT-15', null, 'name']]);
    expect(await of('STORE-LPT15', { serial: 'SN-99999' })).toEqual([]);
  });

  it('keeps the answer given while adding it: one is the same, the other is not', async () => {
    const id = await add('RENAMED-1', { serial: 'SN-10001', tag: 'TR-3', answers: [{ name: 'OLD-PC', same: true }, { name: 'LONE-PC', same: false }] });
    expect((await read(id)).names).toEqual(['OLD-PC']);
    expect(await pairs()).toEqual([]);
    expect((await listed()).filter((asset) => ['OLD-PC', 'RENAMED-1'].includes(asset.name))).toMatchObject([{ name: 'RENAMED-1', deviceId: id, presence: { locationLogic: {} } }]);
    // The other name is taken too, whoever tries it and however.
    expect(await look('old-pc')).toMatchObject({ taken: 'RENAMED-1' });
    expect((await operator.call('POST', '/api/inventory/devices', { devices: [device('OLD-PC')] })).body.error).toBe('name_in_use');
    const other = await add('RENAMED-2');
    const { device: now } = await read(other);
    expect((await operator.call('PUT', `/api/inventory/devices/${other}`, { version: now.version, device: device('OLD-PC') })).body.error).toBe('name_in_use');
    expect((await same(other, { name: 'OLD-PC' })).body.error).toBe('name_in_use');
  });
});

describe('the possible duplicates', () => {
  it('shows a registered device beside the one the systems know, and joins them when a person says so', async () => {
    const id = await add('FRONT-DESK', { serial: 'SN-10003' });
    await sql(`insert into inventory_notes (org_id, note_key, asset_key, device, problem, status, note, updated_by, updated_at) select id, 'LONE-PC|GROUP|MISSING INTUNE', 'LONE-PC', 'LONE-PC', 'Missing Intune', 'pending', 'Being looked at', 'x', now() from organizations`);
    expect(await pairs()).toEqual([['FRONT-DESK', 'LONE-PC', 'serial']]);
    const done = await same(id, { name: 'LONE-PC' });
    expect([done.status, done.body.changed]).toEqual([200, 1]);
    expect(await pairs()).toEqual([]);
    expect((await listed()).some((asset) => asset.name === 'LONE-PC')).toBe(false);
    expect(await sql("select asset_key, device, note from inventory_notes where note = 'Being looked at'")).toEqual([{ asset_key: 'FRONT-DESK', device: 'FRONT-DESK', note: 'Being looked at' }]);
    expect((await read(id)).history[0]).toMatchObject({ action: 'edited', changes: [{ field: 'alsoCalled', from: null, to: 'LONE-PC' }] });
    // It is not something to undo as an edit: it is separated in its record.
    expect((await operator.call('POST', '/api/inventory/devices/undo', { undo: done.body.undo, devices: done.body.devices })).body.error).toBe('changed_since');
  });

  it('separates them again, and does not ask about them any more', async () => {
    const [front] = (await admin.call('GET', '/api/inventory/devices?q=FRONT-DESK')).body.items;
    expect((await same(front.id, { name: 'LONE-PC' }, false)).body.changed).toBe(1);
    expect((await read(front.id)).names).toEqual([]);
    expect((await listed()).some((asset) => asset.name === 'LONE-PC')).toBe(true);
    expect(await pairs()).toEqual([]);
  });

  it('joins two registered devices in the one chosen, with the papers, the history and what hung from the other', async () => {
    const stays = await add('TWIN-ALPHA', { serial: 'SN-20000', maker: 'Maker A' });
    const goes = await add('OTHER-BETA', { serial: 'SN-20000', maker: 'Maker B', tag: 'TR-20', note: 'From the other' });
    const monitor = (await operator.call('POST', '/api/inventory/devices', { devices: [device('MON-1', { template: made.Monitor })] })).body.ids[0];
    expect((await operator.call('POST', `/api/inventory/devices/${monitor}/links`, { other: goes })).status).toBe(200);
    expect((await operator.call('POST', `/api/inventory/devices/${goes}/papers`, { kind: 'document', name: 'Invoice', url: 'https://files.example.com/1' })).status).toBeLessThan(300);
    const [one, two] = [stays, goes].sort();
    expect(await pairs()).toHaveLength(1);
    expect(one).not.toBe(two);

    expect((await same(stays, { name: 'OTHER-BETA', id: goes, version: 99 })).body.error).toBe('changed_since');
    const done = await same(stays, { name: 'OTHER-BETA', id: goes, version: await versionOf(goes) });
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    const now = await read(stays);
    expect(now.device).toMatchObject({ name: 'TWIN-ALPHA', maker: 'Maker A', tag: 'TR-20', note: 'From the other' });
    expect([now.names, now.parts.map((part: { name: string }) => part.name), now.papers.map((paper: { name: string }) => paper.name)]).toEqual([['OTHER-BETA'], ['MON-1'], ['Invoice']]);
    // What the other said and did not stay is still written.
    expect(now.history.find((event: { action: string }) => event.action === 'joined').changes).toContainEqual({ field: 'maker', from: 'Maker B', to: 'Maker A' });
    expect(now.history.filter((event: { action: string }) => event.action === 'created')).toHaveLength(2);
    expect((await admin.call('GET', `/api/inventory/devices/${goes}`)).status).toBe(404);
    expect(await pairs()).toEqual([]);
    const [event] = await sql<{ detail: object }>("select detail from audit_events where action = 'inventory.device.joined' and target = $1", [stays]);
    expect(event!.detail).toMatchObject({ registered: true, gone: goes });
  });

  it('leaves two registered devices as they are when a person says that they are different', async () => {
    const [one, two] = [await add('PAIR-ONE', { serial: 'SN-30000' }), await add('SECOND-PAIR', { serial: 'SN-30000' })];
    expect(await pairs()).toHaveLength(1);
    expect((await same(one, { name: 'SECOND-PAIR', id: two, version: await versionOf(two) }, false)).body.changed).toBe(0);
    expect(await pairs()).toEqual([]);
    expect([await versionOf(one), await versionOf(two)]).toEqual([1, 1]);
  });

  it('gives a device the name that was its other one', async () => {
    const [{ id }] = (await admin.call('GET', '/api/inventory/devices?q=RENAMED-1')).body.items;
    const { device: now } = await read(id);
    expect((await operator.call('PUT', `/api/inventory/devices/${id}`, { version: now.version, device: device('OLD-PC', { serial: now.serial, tag: now.tag }) })).status).toBe(200);
    expect(await read(id)).toMatchObject({ names: [], device: { name: 'OLD-PC' } });
  });

  it('is only for who may change devices, and only of the own company', async () => {
    expect((await viewer.call('GET', '/api/inventory/devices/duplicates')).status).toBe(403);
    const [{ id }] = (await admin.call('GET', '/api/inventory/devices?q=PAIR-ONE')).body.items;
    expect((await same(id, { name: 'ANY' }, true, viewer)).status).toBe(403);
    expect((await operator.call('POST', '/api/inventory/devices/same', { id: '7b0f1e1c-3c55-4c8e-9d57-0f6f3c1d2a10', version: 1, other: { name: 'X' }, same: true })).status).toBe(404);
  });
});

describe('bringing devices from a sheet', () => {
  const row = (line: number, name: string, more: object = {}) => ({ line, cells: { name, template: 'Laptop', place: 'Office 1', category: '2', ...more } });

  it('says which rows may be here under another name, and remembers that one is not', async () => {
    const check = async (rows: object[]) => (await operator.call('POST', '/api/inventory/devices/import/check', { rows })).body as { action: string; alike?: { name: string; id: string | null }[] }[];
    const [fresh, known] = await check([row(2, 'COUNTER-7', { serial: 'SN-20000' }), row(3, 'OTHER-BETA', { serial: 'SN-1' })]);
    expect(fresh).toMatchObject({ action: 'create', alike: [{ name: 'TWIN-ALPHA' }] });
    expect(known).toMatchObject({ action: 'same' });
    const done = await operator.call('POST', '/api/inventory/devices/import', { update: false, rows: [{ ...row(2, 'COUNTER-7', { serial: 'SN-20000' }), answers: [{ name: 'TWIN-ALPHA', same: false }] }] });
    expect(done.body).toMatchObject({ created: 1 });
    expect(await pairs()).toEqual([]);
    expect((await operator.call('POST', '/api/inventory/devices/undo', { undo: done.body.undo, devices: done.body.devices })).body.changed).toBe(1);
  });
});

describe('a row that is a device known under another name', () => {
  it('leaves that name with the device, though its data is not updated, and is not asked about again', async () => {
    const row = (name: string) => ({ line: 2, cells: { name, template: 'Laptop', place: 'Elsewhere', category: '2', serial: 'SN-20000' }, answers: [{ name: 'STORE-LPT-15', same: true }] });
    const done = await operator.call('POST', '/api/inventory/devices/import', { update: false, rows: [row('TWIN-ALPHA')] });
    expect(done.body, JSON.stringify(done.body)).toMatchObject({ created: 0, updated: 1, devices: [] });
    const [{ id }] = (await admin.call('GET', '/api/inventory/devices?q=TWIN-ALPHA')).body.items;
    expect(await read(id)).toMatchObject({ names: ['OTHER-BETA', 'STORE-LPT-15'], device: { place: 'Office 1' } });
    expect((await operator.call('POST', '/api/inventory/devices/import/check', { rows: [{ line: 2, cells: { name: 'STORE-LPT-15' } }] })).body[0].action).toBe('same');
  });

  it('takes back a device just brought with its other name', async () => {
    const done = await operator.call('POST', '/api/inventory/devices/import', { update: false, rows: [{ line: 2, cells: { name: 'BROUGHT-1', template: 'Laptop', place: 'Office 1', category: '2' }, answers: [{ name: 'BROUGHT-OLD', same: true }] }] });
    expect(done.body.created).toBe(1);
    expect((await operator.call('POST', '/api/inventory/devices/undo', { undo: done.body.undo, devices: done.body.devices })).body.changed).toBe(1);
    expect(await look('BROUGHT-OLD')).toMatchObject({ taken: '' });
  });
});

describe('not needing Location Logic any more', () => {
  it('says what is left, and stops reading it once the list is the one kept here', async () => {
    expect((await admin.call('GET', '/api/inventory/origin/leaving')).body).toEqual({ listed: 4, pending: 2, duplicates: 0 });
    expect((await operator.call('GET', '/api/inventory/origin/leaving')).status).toBe(403);
    const { settings } = (await admin.call('GET', '/api/inventory/connectors/locationLogic')).body;
    const on = await admin.call('PUT', '/api/inventory/connectors/locationLogic', { ...settings, enabled: true, baseUrl: 'https://assets.example.com', clientId: 'x' });
    expect(on.status, JSON.stringify(settings)).toBe(200);
    expect((await admin.call('POST', '/api/inventory/sync', {})).body.asked).toContain('locationLogic');
    await admin.call('PUT', '/api/inventory/origin', { origin: 'register' });
    expect((await admin.call('POST', '/api/inventory/sync', {})).body.error).toBe('no_connectors');
    expect((await admin.call('GET', '/api/inventory/connectors/locationLogic')).body.settings.enabled).toBe(true);
    // This inventory takes its place: it is not among the sources, nobody is told of it, and its file is not guessed.
    const sources = (await admin.call('GET', '/api/inventory/sources')).body as { source: string }[];
    expect(sources.map((entry) => entry.source)).toEqual(['ad', 'manageEngine', 'intune', 'sophos', 'defender']);
    const pairs = (await operator.call('GET', '/api/inventory/devices/duplicates')).body.pairs as { device: { sources: string[] }; other: { sources: string[] } }[];
    expect(pairs.flatMap(({ device: one, other }) => [...one.sources, ...other.sources])).not.toContain('locationLogic');
    const guess = await admin.upload('/api/inventory/snapshots/detect', 'location-logic.csv', Buffer.from('Asset / Device Name,Type,Serial Number,Asset Tag\nA-1,Laptop,S-1,T-1\n'));
    expect((guess.body.candidates as { source: string }[]).map((entry) => entry.source)).not.toContain('locationLogic');
    expect((await admin.call('POST', '/api/inventory/settings/test-classification', { name: 'X-1', type: '', os: '' })).body.expected).toEqual(['register']);
  });
});

describe('a large company', () => {
  it('looks for duplicates among 5,000 devices and what the systems say of them in a few seconds', async () => {
    await sql(`insert into inventory_devices (org_id, key, name, template_id, tag, serial, maker, model, state, place, owner, category, ips, note, created_by, updated_by)
      select o.id, 'OFFICE-LPT-' || n, 'OFFICE-LPT-' || n, $1, 'BIG-' || n, 'SERIAL-' || n, '', '', 'active', 'Office 1', '', '2', '[]', '', 'x', 'x' from generate_series(1000, 5999) n, organizations o`, [made.Laptop]);
    await upload('intune', `Device name,OS,Serial number\n${Array.from({ length: 5000 }, (_, index) => `OFFICE-LPT${index + 1000},Windows,SERIAL-${index + 1000}`).join('\n')}\n`);
    const start = performance.now();
    expect((await operator.call('GET', '/api/inventory/devices/duplicates')).body).toMatchObject({ total: 5000, pairs: { length: 100 } });
    expect(performance.now() - start).toBeLessThan(5000);
  });
});
