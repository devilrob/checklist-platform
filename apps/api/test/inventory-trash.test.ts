import { dropOldDevices } from '@modules/inventory/compliance-store';
import { connect, organizations } from '@platform/db';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;
interface Trashed { id: string; version: number; name: string; by: string; note: string; serial: string; tag: string; place: string; until: string | null }

let platform: Platform;
let admin: Client;
let operator: Client;
let viewer: Client;
let database: ReturnType<typeof connect>;
let org = '';
const made: Record<string, string> = {};
const URL_ = '/api/inventory/devices';

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

const add = async (name: string, more: object = {}) => { const answer = await operator.call('POST', URL_, { devices: [{ name, template: made.Laptop, place: 'Office 1', category: '2', ...more }] }); expect(answer.status, JSON.stringify(answer.body)).toBe(201); return answer.body.ids[0] as string; };
const read = async (id: string) => (await admin.call('GET', `${URL_}/${id}`)).body;
const chosen = (ids: string[]) => Promise.all(ids.map(async (id) => ({ id, version: (await read(id)).device.version as number })));
const remove = async (ids: string[], note = 'Written by mistake', client = operator) => client.call('POST', `${URL_}/delete`, { devices: await chosen(ids), note });
const trash = async (q = '') => (await operator.call('GET', `${URL_}/trash?q=${encodeURIComponent(q)}`)).body.items as Trashed[];
const recover = async (ids: string[], client = operator, as?: object) => { const all = await trash(); return client.call('POST', `${URL_}/recover`, { devices: ids.map((id) => ({ id, version: all.find((device) => device.id === id)?.version ?? 1 })), as }); };
const registered = async () => ((await admin.call('GET', URL_)).body.items as { name: string }[]).map((device) => device.name);
const listed = async () => ((await admin.call('GET', '/api/inventory/assets')).body.items as { name: string }[]).map((device) => device.name);

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  viewer = await platform.account(admin, 'viewer', 'viewer@example.com');
  database = connect(platform.config.DATABASE_URL);
  org = (await database.db.select().from(organizations))[0]!.id;
  await admin.call('POST', '/api/inventory/templates/factory', {});
  for (const { id, name } of (await admin.call('GET', '/api/inventory/templates')).body.templates) made[name] = id;
});
afterAll(async () => {
  await database.close();
  await platform.stop();
});

describe('deleting a device', () => {
  it('needs a note, the permission and the version that was looked at', async () => {
    const id = await add('TRY-1');
    for (const note of ['', '   ']) expect((await remove([id], note)).status).toBe(400);
    expect((await operator.call('POST', `${URL_}/delete`, { devices: await chosen([id]) })).status).toBe(400);
    expect((await remove([id], 'No', viewer)).status).toBe(403);
    expect((await viewer.call('GET', `${URL_}/trash`)).status).toBe(403);
    expect((await operator.call('POST', `${URL_}/delete`, { devices: [{ id, version: 7 }], note: 'Old' })).body.error).toBe('changed_since');
    expect(await registered()).toContain('TRY-1');
    expect(await trash()).toEqual([]);
  });

  it('takes it out of every list, and keeps who did it, when and why', async () => {
    const id = await add('GONE-1', { serial: 'SN-70001', tag: 'TR-70' });
    expect(await listed()).toContain('GONE-1');
    expect((await remove([id], 'Bought twice')).body).toEqual({ deleted: 1 });
    expect(await registered()).not.toContain('GONE-1');
    expect(await listed()).not.toContain('GONE-1');
    expect((await admin.call('GET', `${URL_}/${id}`)).status).toBe(404);
    expect(await trash('bought TWICE')).toMatchObject([{ id, name: 'GONE-1', by: 'operator@example.com', note: 'Bought twice', serial: 'SN-70001', tag: 'TR-70', place: 'Office 1', until: null }]);
    expect(await trash('nothing like it')).toEqual([]);
    expect(await sql('select actor from audit_events where action = $1 and target = $2', ['inventory.device.deleted', id])).toEqual([{ actor: 'operator@example.com' }]);
    // Nothing is written to one in the trash, and it is not deleted again.
    for (const [path, body] of [['change', { place: 'Office 2' }], ['delete', { note: 'Again' }]] as const) expect((await operator.call('POST', `${URL_}/${path}`, { devices: [{ id, version: 2 }], ...body })).status).toBe(404);
    expect((await operator.call('POST', `${URL_}/${id}/papers`, { kind: 'document', name: 'Invoice', url: 'https://files.example.com/1' })).status).toBe(404);
    // Its template is still needed to bring it back.
    expect((await admin.call('DELETE', `/api/inventory/templates/${made.Laptop}`)).body.error).toBe('template_in_use');
  });

  it('is of all of them or of none', async () => {
    const [one, two] = [await add('ALL-1'), await add('ALL-2')];
    expect((await operator.call('POST', `${URL_}/delete`, { devices: [{ id: one, version: 1 }, { id: two, version: 9 }], note: 'Both' })).status).toBe(409);
    expect(await registered()).toEqual(expect.arrayContaining(['ALL-1', 'ALL-2']));
    expect((await remove([one, two])).body).toEqual({ deleted: 2 });
  });
});

describe('recovering a device', () => {
  it('brings it back as it was, with its documents, its other names and its history', async () => {
    const id = await add('BACK-1', { serial: 'SN-70010', answers: [{ name: 'BACK-OLD', same: true }] });
    await operator.call('POST', `${URL_}/${id}/papers`, { kind: 'document', name: 'Invoice', url: 'https://files.example.com/2' });
    await remove([id], 'By mistake');
    expect((await recover([id], viewer)).status).toBe(403);
    expect((await recover([id])).body).toEqual({ recovered: 1 });
    const back = await read(id);
    expect(back).toMatchObject({ device: { name: 'BACK-1', serial: 'SN-70010', place: 'Office 1' }, names: ['BACK-OLD'], papers: [{ name: 'Invoice' }] });
    const actions = (back.history as { action: string; changes: object[] }[]).filter(({ action }) => action === 'deleted' || action === 'recovered');
    expect(actions).toMatchObject([{ action: 'recovered' }, { action: 'deleted', changes: [{ field: 'reason', to: 'By mistake' }] }]);
    expect((await trash()).map((device) => device.id)).not.toContain(id);
    expect((await recover([id])).status).toBe(404);
  });

  it('connects again what it had, and leaves alone what somebody connected since', async () => {
    const [laptop, first, second, other] = [await add('SET-1'), await add('SET-MON-1', { template: made.Monitor }), await add('SET-MON-2', { template: made.Monitor }), await add('SET-2')];
    for (const monitor of [first, second]) expect((await operator.call('POST', `${URL_}/${laptop}/links`, { other: monitor })).status).toBe(200);
    await remove([laptop]);
    expect((await read(first)).partOf).toBeNull();
    await operator.call('POST', `${URL_}/${other}/links`, { other: second });
    await recover([laptop]);
    expect((await read(first)).partOf).toMatchObject({ name: 'SET-1' });
    expect((await read(second)).partOf).toMatchObject({ name: 'SET-2' });
    // The one that goes with another, too.
    await remove([first]);
    expect((await read(laptop)).parts).toEqual([]);
    await recover([first]);
    expect((await read(laptop)).parts).toMatchObject([{ name: 'SET-MON-1' }]);
    // Both at once, which come back together.
    await remove([laptop, first]);
    await recover([laptop, first]);
    expect((await read(laptop)).parts).toMatchObject([{ name: 'SET-MON-1' }]);
  });

  it('leaves apart what would end up connected to itself', async () => {
    const [a, b, c] = [await add('RING-A'), await add('RING-B'), await add('RING-C')];
    const under = async (part: string, whole: string) => expect((await operator.call('POST', `${URL_}/${whole}/links`, { other: part })).status).toBe(200);
    await under(a, b);
    await under(c, a);
    await remove([a]);
    await under(b, c);
    expect((await recover([a])).status).toBe(200);
    const above = Object.fromEntries(await Promise.all([a, b, c].map(async (id) => [id, (await read(id)).partOf?.id ?? null] as const)));
    expect(above[b]).toBe(c);
    let up: string | null = a;
    for (let step = 0; up && step < 3; step += 1) up = above[up] ?? null;
    expect(up).toBeNull();
  });

  it('keeps warning whoever depends on it, and a sheet does not take it off', async () => {
    const server = (name: string, more: object) => add(name, { template: made.Server, values: { rto: '1', rpo: '1' }, ...more });
    const base = await server('BASE-1', { dependsOn: [] });
    const top = await server('TOP-1', { dependsOn: [base] });
    expect((await read(top)).recovery.stopped).toEqual([]);
    await remove([base]);
    expect(await read(top)).toMatchObject({ recovery: { stopped: ['BASE-1'] }, dependsOn: [{ id: base, gone: true }] });
    expect(((await admin.call('GET', `${URL_}?view=needs`)).body.items as { name: string }[]).map((device) => device.name)).toContain('TOP-1');
    await recover([base]);
    expect((await read(top)).recovery.stopped).toEqual([]);
  });

  it('frees its other names, and comes back without the ones that are somebody else\'s now', async () => {
    const old = await add('AGAIN-1', { answers: [{ name: 'AGAIN-OLD', same: true }] });
    await remove([old]);
    const named = await add('AGAIN-OLD');
    expect((await recover([old])).status).toBe(200);
    expect((await read(old)).names).toEqual([]);
    expect((await read(named)).device.name).toBe('AGAIN-OLD');
    // Its name may have become another name of somebody else.
    const alone = await add('ALIAS-1');
    await remove([alone]);
    await add('ALIAS-2', { answers: [{ name: 'ALIAS-1', same: true }] });
    expect((await recover([alone])).body.error).toBe('name_in_use');
    expect((await recover([alone], operator, { name: 'ALIAS-3' })).status).toBe(200);
    expect((await read(alone)).device.name).toBe('ALIAS-3');
  });
});

describe('the Tag Ref', () => {
  it('stays reserved for a device in the trash, which never comes back to find it taken', async () => {
    const old = await add('TAG-1', { tag: 'TR-80' });
    const other = await add('TAG-2');
    await remove([old]);
    const taken = await operator.call('POST', URL_, { devices: [{ name: 'TAG-3', template: made.Laptop, place: 'Office 1', category: '2', tag: 'tr-80' }] });
    expect(taken).toMatchObject({ status: 409, body: { error: 'tag_in_trash', devices: ['TAG-3'] } });
    const { device: now } = await read(other);
    const fields = Object.fromEntries(['name', 'template', 'serial', 'maker', 'model', 'state', 'place', 'owner', 'category', 'boughtOn', 'warrantyYears', 'noticeDays', 'ips', 'note'].map((field) => [field, now[field]]));
    expect((await operator.call('PUT', `${URL_}/${other}`, { version: now.version, device: { ...fields, tag: 'TR-80' } })).body.error).toBe('tag_in_trash');
    const [look] = (await operator.call('POST', `${URL_}/look`, { template: made.Laptop, devices: [{ name: 'TAG-3', serial: '', tag: 'tr-80' }] })).body;
    expect(look.tagOf).toMatchObject({ id: old, name: 'TAG-1' });
    expect((await recover([old])).status).toBe(200);
    expect((await read(old)).device.tag).toBe('TR-80');
  });

  it('passes to another device when a person says so, and the history keeps whose it was', async () => {
    const old = await add('TAG-4', { tag: 'TR-81' });
    await remove([old]);
    const [{ version }] = (await trash('TR-81')) as [Trashed];
    expect((await viewer.call('POST', `${URL_}/trash/tag`, { id: old, version })).status).toBe(403);
    expect((await operator.call('POST', `${URL_}/trash/tag`, { id: old, version: version + 5 })).status).toBe(409);
    expect((await operator.call('POST', `${URL_}/trash/tag`, { id: old, version })).status).toBe(200);
    await add('TAG-5', { tag: 'TR-81' });
    expect((await recover([old])).status).toBe(200);
    const back = await read(old);
    expect(back.device.tag).toBe('');
    expect((back.history as { changes: object[] }[]).flatMap((event) => event.changes)).toContainEqual({ field: 'tag', from: 'TR-81', to: '' });
  });
});

describe('a name that several devices have', () => {
  const state = async (id: string, value: string) => operator.call('POST', `${URL_}/change`, { devices: await chosen([id]), state: value });
  const keyOf = async (id: string) => (await sql<{ key: string }>('select key from inventory_devices where id = $1', [id]))[0]!.key;

  it('is of the one in service, with the others kept, and never of two in service', async () => {
    const old = await add('SAME-1', { serial: 'SN-OLD-900' });
    const twice = await operator.call('POST', URL_, { devices: [{ name: 'same-1', template: made.Laptop, place: 'Office 1', category: '2' }] });
    expect(twice.body.error).toBe('name_in_use');
    expect((await state(old, 'spare')).status).toBe(200);
    const next = await add('SAME-1', { serial: 'SN-NEW-900' });
    expect([await keyOf(next), await keyOf(old)]).toEqual(['SAME-1', `SAME-1 ${old}`]);
    expect((await registered()).filter((name) => name === 'SAME-1')).toHaveLength(2);
    // What they say of each other is on its own record, never mixed.
    expect((await read(old)).device).toMatchObject({ name: 'SAME-1', serial: 'SN-OLD-900' });
    expect((await read(next)).device).toMatchObject({ name: 'SAME-1', serial: 'SN-NEW-900' });
    expect((await read(old)).history).toHaveLength(2);
    expect((await read(next)).history).toHaveLength(1);
    // Back in service it would be two.
    expect((await state(old, 'active')).body).toMatchObject({ error: 'name_in_use' });
    expect((await state(next, 'spare')).status).toBe(200);
    expect((await state(old, 'active')).status).toBe(200);
    expect([await keyOf(old), await keyOf(next)]).toEqual(['SAME-1', `SAME-1 ${next}`]);
    // The one that is left alone has the name whole.
    await remove([old]);
    expect(await keyOf(next)).toBe('SAME-1');
  });

  it('takes the notes and what the systems say with it', async () => {
    const old = await add('HAND-1');
    await admin.upload('/api/inventory/snapshots?source=ad', 'ad.csv', Buffer.from('Name,Operating System\nHAND-1,Windows 11\nLEFT-1,Windows 11\nLEFT-2,Windows 11\n'));
    const item = (await admin.call('GET', '/api/inventory/notes')).body.items.find((entry: { device: string }) => entry.device === 'HAND-1');
    await admin.call('POST', '/api/inventory/notes', { entries: [{ key: item.key, status: 'Needs Review', note: 'The agent is to be installed in January.' }] });
    await state(old, 'spare');
    const next = await add('HAND-1');
    const rows = await sql<{ asset_key: string }>("select asset_key from inventory_notes where note like 'The agent%'");
    expect(rows).toEqual([{ asset_key: `HAND-1 ${old}` }]);
    const list = (await admin.call('GET', '/api/inventory/assets?q=HAND-1')).body.items as { deviceId: string; presence: object }[];
    expect(Object.fromEntries(list.map((asset) => [asset.deviceId, Object.keys(asset.presence)]))).toEqual({ [next]: ['ad'], [old]: [] });
    // Two that may share a name are not asked about again.
    const pairs = (await operator.call('GET', '/api/inventory/devices/duplicates')).body.pairs as { device: { name: string } }[];
    expect(pairs.some((pair) => pair.device.name === 'HAND-1')).toBe(false);
  });

  it('does not say of a new device what was written of the one in the trash with its name', async () => {
    const written = async () => (await sql<{ asset_key: string }>("select asset_key from inventory_notes where note = 'Approved for the old one.'")).map((row) => row.asset_key);
    const old = await add('HEIR-1');
    const item = (await admin.call('GET', '/api/inventory/notes')).body.items.find((entry: { device: string }) => entry.device === 'HEIR-1');
    await admin.call('POST', '/api/inventory/notes', { entries: [{ key: item.key, status: 'Needs Review', note: 'Approved for the old one.' }] });
    await remove([old]);
    const next = await add('HEIR-1');
    expect((await admin.call('GET', '/api/inventory/notes')).body.items.find((entry: { device: string }) => entry.device === 'HEIR-1').note).toBe('');
    expect(await written()).toEqual([`HEIR-1 ${old}`]);
    // It comes back with them, also when the other has left.
    await remove([next]);
    await recover([old]);
    expect(await written()).toEqual(['HEIR-1']);
  });

  it('lets one in the trash come back kept, or under another name, when somebody in service has its name', async () => {
    const old = await add('TWICE-1');
    await remove([old]);
    const next = await add('TWICE-1');
    expect((await recover([old])).body).toMatchObject({ error: 'name_in_use', devices: ['TWICE-1'] });
    expect((await recover([old], operator, { state: 'spare' })).status).toBe(200);
    expect((await read(old)).device).toMatchObject({ name: 'TWICE-1', state: 'spare' });
    expect(await keyOf(next)).toBe('TWICE-1');
    await remove([old]);
    expect((await recover([old], operator, { name: 'TWICE-2', state: 'active' })).status).toBe(200);
    expect((await read(old)).device).toMatchObject({ name: 'TWICE-2', state: 'active' });
    expect(await keyOf(old)).toBe('TWICE-2');
    // Two of the trash with one name do not come back in service together.
    await remove([next]);
    const third = await add('TWICE-1');
    await remove([third]);
    expect((await recover([next, third])).body.error).toBe('name_in_use');
    expect((await recover([next])).status).toBe(200);
  });

  it('becomes one device when a person says that both are the same', async () => {
    const old = await add('JOIN-1', { serial: 'SN-90100' });
    await state(old, 'spare');
    const next = await add('JOIN-1', { tag: 'TR-90', serial: 'SN-90100' });
    const pair = ((await operator.call('GET', '/api/inventory/devices/duplicates')).body.pairs as { device: { id: string }; other: { id: string } }[]).find((entry) => [entry.device.id, entry.other.id].includes(old));
    expect(pair).toBeDefined();
    const [stays, goes] = await chosen([next, old]) as [{ id: string; version: number }, { id: string; version: number }];
    expect((await operator.call('POST', '/api/inventory/devices/same', { ...stays, other: { name: 'JOIN-1', ...goes }, same: true })).status).toBe(200);
    expect((await read(next)).names).toEqual([]);
    expect(await keyOf(next)).toBe('JOIN-1');
    expect((await admin.call('GET', `${URL_}/${old}`)).status).toBe(404);
  });

  it('is another version once joined, though nothing it says has changed', async () => {
    const old = await add('MERGED-1');
    await state(old, 'spare');
    const next = await add('MERGED-1');
    const [stays, goes] = await chosen([next, old]) as [{ id: string; version: number }, { id: string; version: number }];
    expect((await operator.call('POST', '/api/inventory/devices/same', { ...stays, other: { name: 'MERGED-1', ...goes }, same: true })).status).toBe(200);
    expect((await read(next)).device.version).toBeGreaterThan(stays.version);
  });
});

describe('deleted here, and still in a system', () => {
  const needs = async (query = '') => (await admin.call('GET', `${URL_}?view=needs${query}`)).body as { views: { needs: number }; items: { name: string; stillIn: string[] }[]; lingering: { id: string; name: string; note: string; stillIn: string[] }[] };

  it('shows among what needs something until it is recovered or leaves those systems', async () => {
    const id = await add('LEFT-1');
    const before = await needs();
    expect(before.lingering).toEqual([]);
    await remove([id], 'Sold');
    const after = await needs();
    expect(after.lingering).toMatchObject([{ id, name: 'LEFT-1', note: 'Sold', stillIn: ['ad'] }]);
    expect((await admin.call('GET', URL_)).body.lingering).toEqual([]);
    expect((await needs('&q=nothing')).lingering).toEqual([]);
    const seen = (await admin.call('GET', '/api/inventory/assets?q=LEFT-1')).body.items[0];
    expect(seen.deletedAt).toEqual(expect.any(String));
    await admin.upload('/api/inventory/snapshots?source=ad', 'ad.csv', Buffer.from('Name,Operating System\nLEFT-2,Windows 11\n'));
    expect((await needs()).lingering).toEqual([]);
  });

  it('says it too of one out of service', async () => {
    const id = await add('LEFT-2');
    expect((await operator.call('POST', `${URL_}/change`, { devices: await chosen([id]), state: 'retired' })).status).toBe(200);
    expect((await needs()).items.find((device) => device.name === 'LEFT-2')).toMatchObject({ stillIn: ['ad'] });
  });
});

describe('what the trash keeps', () => {
  it('goes with the devices out of service when the company says how long', async () => {
    const [old, recent] = [await add('KEEP-1'), await add('KEEP-2')];
    await remove([old, recent]);
    await sql("update inventory_devices set deleted_at = now() - interval '6 years' where id = $1", [old]);
    expect(await dropOldDevices(database.db, org)).toBe(0);
    await admin.call('PUT', '/api/inventory/compliance', { reviewMonths: 0, keepYears: 5 });
    expect(await dropOldDevices(database.db, org)).toBe(1);
    const names = (await trash()).map((device) => device.name);
    const kept = (await trash('KEEP-2'))[0]!;
    expect(new Date(kept.until!).getUTCFullYear()).toBe(new Date().getUTCFullYear() + 5);
    expect(names).toContain('KEEP-2');
    expect(names).not.toContain('KEEP-1');
  });

  it('is emptied of a person who is erased', async () => {
    const id = await add('HAD-1', { person: { name: 'Ana Lopez', email: 'ana@example.com' } });
    await remove([id], 'Ana Lopez gave it back');
    const ana = ((await admin.call('GET', '/api/inventory/people')).body as { id: string; name: string }[]).find((person) => person.name === 'Ana Lopez')!;
    expect((await admin.call('DELETE', `/api/inventory/people/${ana.id}`)).body).toMatchObject({ freed: 1, mentioned: ['HAD-1'] });
    expect((await recover([id])).status).toBe(200);
    expect((await read(id)).device.person).toBeNull();
  });
});
