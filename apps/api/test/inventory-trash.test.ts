import { dropOldDevices } from '@modules/inventory/compliance-store';
import { connect, organizations } from '@platform/db';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;
interface Trashed { id: string; version: number; name: string; by: string; note: string; about: string[] }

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
const recover = async (ids: string[], client = operator) => { const all = await trash(); return client.call('POST', `${URL_}/recover`, { devices: ids.map((id) => ({ id, version: all.find((device) => device.id === id)?.version ?? 1 })) }); };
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
    expect(await trash('bought TWICE')).toMatchObject([{ id, name: 'GONE-1', by: 'operator@example.com', note: 'Bought twice', about: ['SN-70001', 'TR-70', 'Office 1'] }]);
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

  it('frees its name, its Tag Ref and its other names, and is refused while another has them', async () => {
    const old = await add('AGAIN-1', { tag: 'TR-80', answers: [{ name: 'AGAIN-OLD', same: true }] });
    await remove([old]);
    const next = await add('AGAIN-1', { tag: 'TR-80' });
    expect((await recover([old])).body).toMatchObject({ error: 'name_in_use', devices: ['AGAIN-1'] });
    await remove([next]);
    const tagged = await add('AGAIN-2', { tag: 'tr-80' });
    expect((await recover([old])).body.error).toBe('tag_in_use');
    await remove([tagged]);
    expect((await recover([old, next])).body.error).toBe('name_in_use');
    const named = await add('AGAIN-OLD');
    expect((await recover([old])).status).toBe(200);
    expect((await read(old)).names).toEqual([]);
    expect((await read(named)).device.name).toBe('AGAIN-OLD');
    // Its name may have become another name of somebody else.
    const alone = await add('ALIAS-1');
    await remove([alone]);
    await add('ALIAS-2', { answers: [{ name: 'ALIAS-1', same: true }] });
    expect((await recover([alone])).body.error).toBe('name_in_use');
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
