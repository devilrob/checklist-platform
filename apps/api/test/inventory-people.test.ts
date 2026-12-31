import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;
interface View { id: string; name: string; version: number; state: string; place: string; note: string; person: { id: string; name: string; email: string } | null; values: Record<string, string> }
interface Detail { device: View; given: Record<string, { value: string; system: string }>; missing: string[]; people: { id: string }[]; history: { action: string; changes: { field: string; from: unknown; to: unknown; hidden?: true }[] }[] }
interface Done { changed: number; undo: string; devices: { id: string; version: number }[] }

let platform: Platform;
let admin: Client;
let operator: Client;
/** Writes devices, and does not see people. */
let clerk: Client;
let laptop: string;
let badge: string;

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

const URL = '/api/inventory/devices';
const base = (name: string, more: object = {}) => ({ name, template: laptop, place: 'Office 1', category: '2', ...more });
const add = (list: object[], client: Client = operator) => client.call('POST', URL, { devices: list });
const detail = async (id: string, client: Client = operator) => (await client.call('GET', `${URL}/${id}`)).body as Detail;
const made = async (name: string, more: object = {}, client: Client = operator) => { const answer = await add([base(name, more)], client); expect(answer.status, JSON.stringify(answer.body)).toBe(201); return (answer.body as { ids: string[] }).ids[0]!; };
const at = async (id: string) => ({ id, version: (await detail(id)).device.version });
const change = async (ids: string[], more: object, client: Client = operator) => client.call('POST', `${URL}/change`, { devices: await Promise.all(ids.map(at)), ...more });
const lists = async (client: Client = operator) => (await client.call('GET', '/api/inventory/lists')).body as { lists: Record<string, string[]>; people: { id: string; name: string; email: string }[] };

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  clerk = await platform.account(admin, 'viewer', 'clerk@example.com');
  const clerkId = ((await admin.call('GET', '/api/users')).body as { id: string; email: string }[]).find((user) => user.email === 'clerk@example.com')!.id;
  const clerks = await admin.call('POST', '/api/groups', { name: 'Clerks', permissions: ['inventory.read', 'inventory.devices.write'] });
  await admin.call('POST', `/api/groups/${(clerks.body as { id: string }).id}/members`, { userId: clerkId });
  await admin.call('POST', '/api/inventory/templates/factory', {});
  badge = ((await admin.call('POST', '/api/inventory/templates/fields', { name: 'Badge', type: 'text', options: [], personal: true })).body as { id: string }).id;
  const template = ((await admin.call('GET', '/api/inventory/templates')).body as { templates: Record<string, unknown>[] }).templates.find((entry) => entry.name === 'Laptop')!;
  laptop = template.id as string;
  const keep = ['name', 'icon', 'kind', 'inReport', 'systems', 'otherSystems', 'mdrEither', 'whenKnown', 'fields', 'tools', 'norms'];
  const definition = Object.fromEntries(keep.map((part) => [part, template[part]]));
  const carried = (definition.fields as { field: string }[]).filter((entry) => !['cost', 'use', 'supplier', badge].includes(entry.field));
  const saved = await admin.call('PUT', `/api/inventory/templates/${laptop}`, { version: template.version, definition: { ...definition, norms: [], fields: [...carried, ...['cost', 'use', 'supplier', badge].map((field) => ({ field, from: 'each' }))] } });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
});

afterAll(() => platform.stop());

describe('the person who has a device', () => {
  it('is made by writing the name, once, and found again by its email or its name', async () => {
    const first = await made('PC-1', { person: { name: 'Ana Lopez', email: 'ana@example.com' } });
    const second = await made('PC-2', { person: { name: 'A. Lopez', email: 'ANA@example.com' } });
    const third = await made('PC-3', { person: { name: 'ana lopez' } });
    const ana = (await detail(first)).device.person!;
    expect(ana).toMatchObject({ name: 'Ana Lopez', email: 'ana@example.com' });
    expect((await detail(second)).device.person!.id).toBe(ana.id);
    expect((await detail(third)).device.person!.id).toBe(ana.id);
    expect((await lists()).people).toHaveLength(1);
    await made('PC-4', { person: { name: 'Ana Lopez', email: 'other@example.com' } });
    expect(await add([base('PC-5', { person: { name: 'Ana Lopez' } })])).toMatchObject({ status: 400, body: { error: 'person_ambiguous', devices: ['PC-5'] } });
    expect((await add([base('PC-5', { person: { id: '00000000-0000-4000-8000-000000000000' } })])).body).toMatchObject({ error: 'person_unknown' });
  });

  it('is never shown without the permission: not in the lists, the search, the device nor its history', async () => {
    const id = await made('PC-10', { person: { name: 'Bea Ruiz', email: 'bea@example.com' }, values: { [badge]: 'B-77', cost: '10' } });
    const seen = await detail(id);
    expect(seen.device.values).toEqual({ [badge]: 'B-77', cost: '10' });
    await operator.call('PUT', `${URL}/${id}`, { version: seen.device.version, device: base('PC-10', { person: { name: 'Carl Diaz' }, values: { [badge]: 'B-78' } }) });
    const texts = await Promise.all([clerk.call('GET', `${URL}/${id}`), clerk.call('GET', `${URL}?q=PC-10`), clerk.call('GET', '/api/inventory/lists')]);
    for (const answer of texts) { expect(answer.status).toBe(200); expect(JSON.stringify(answer.body)).not.toMatch(/Bea|Carl|B-7[78]|bea@/); }
    expect((texts[0].body as Detail).history[0]!.changes.filter((entry) => entry.hidden).map((entry) => entry.field).sort()).toEqual(['person', `values.${badge}`]);
    expect(((await clerk.call('GET', `${URL}?q=Carl`)).body as { total: number }).total).toBe(0);
    expect(((await operator.call('GET', `${URL}?q=Carl`)).body as { total: number }).total).toBe(1);
  });

  it('is not written nor erased by who cannot see it', async () => {
    const id = await made('PC-11', { person: { name: 'Dan Roe' }, values: { [badge]: 'B-1' } });
    const { version } = (await detail(id)).device;
    expect(await clerk.call('PUT', `${URL}/${id}`, { version, device: base('PC-11', { person: { name: 'Eve' } }) })).toMatchObject({ status: 403, body: { error: 'people_hidden' } });
    expect(await clerk.call('PUT', `${URL}/${id}`, { version, device: base('PC-11', { values: { [badge]: 'B-2' } }) })).toMatchObject({ status: 403 });
    expect((await clerk.call('PUT', `${URL}/${id}`, { version, device: base('PC-11', { person: null, note: 'Checked' }) })).status).toBe(200);
    expect((await detail(id)).device).toMatchObject({ note: 'Checked', person: { name: 'Dan Roe' }, values: { [badge]: 'B-1' } });
  });

  it('can be erased without breaking the history of what they had', async () => {
    const id = await made('PC-12', { person: { name: 'Fay Kim' } });
    await change([id], { state: 'spare' });
    await sql("DELETE FROM inventory_people WHERE name = 'Fay Kim'");
    const seen = await detail(id);
    expect(seen.history[0]!.changes.map((entry) => entry.field).sort()).toEqual(['person', 'state']);
    expect(seen.people).toEqual([]);
    expect(JSON.stringify(await sql('SELECT changes FROM inventory_device_events'))).not.toContain('Fay');
    expect(JSON.stringify(await sql('SELECT detail FROM audit_events'))).not.toMatch(/Fay|Bea|B-77/);
  });
});

describe('the list of devices once it is made here', () => {
  it('says who has each one only to who may see people, also in the file', async () => {
    await made('PC-15', { person: { name: 'Hal Orr' } });
    expect((await admin.call('PUT', '/api/inventory/origin', { origin: 'register' })).status).toBe(200);
    for (const path of ['/api/inventory/assets?q=PC-15', '/api/inventory/assets/export.csv']) {
      expect((await operator.download(path)).content.toString()).toContain('Hal Orr');
      const answer = await clerk.download(path);
      expect(answer.status).toBe(200);
      expect(answer.content.toString()).toContain('PC-15');
      expect(answer.content.toString()).not.toContain('Hal');
    }
    await admin.call('PUT', '/api/inventory/origin', { origin: 'systems' });
  });
});

describe('the values written before', () => {
  it('are kept once whatever the case, and offered to the next', async () => {
    await made('PC-20', { place: 'Warehouse', maker: 'Acme', values: { use: 'Desk', supplier: 'Shop' } });
    const id = await made('PC-21', { place: 'WAREHOUSE', maker: 'acme', values: { use: 'desk' } });
    expect((await detail(id)).device).toMatchObject({ place: 'Warehouse', maker: 'Acme', values: { use: 'Desk' } });
    expect((await lists()).lists).toMatchObject({ place: expect.arrayContaining(['Office 1', 'Warehouse']), maker: ['Acme'], use: ['Desk'], supplier: ['Shop'] });
    await change([id], { place: 'warehouse' });
    expect((await detail(id)).device.place).toBe('Warehouse');
  });

  it('are refused when they are not of their type or the template does not ask for them, and nothing is saved', async () => {
    expect(await add([base('PC-22'), base('PC-23', { values: { cost: 'ten' } })])).toMatchObject({ status: 400, body: { error: 'value_invalid', devices: ['PC-23'], fields: ['cost'] } });
    expect((await add([base('PC-22', { values: { terminal: '9' } })])).body).toMatchObject({ error: 'value_invalid' });
    expect(((await operator.call('GET', `${URL}?q=PC-22`)).body as { total: number }).total).toBe(0);
  });

  it('hold the data of the company while a device has it', async () => {
    expect((await admin.call('DELETE', `/api/inventory/templates/fields/${badge}`)).body).toMatchObject({ error: 'field_in_use' });
  });
});

describe('changing many and taking it back', () => {
  it('restores only what that change did', async () => {
    const ids = [await made('PC-30', { person: { name: 'Gil Paz' } }), await made('PC-31', { place: 'Shop' })];
    const done = (await change(ids, { state: 'spare', place: 'Store' })).body as Done;
    expect(done.changed).toBe(2);
    expect((await detail(ids[0]!)).device).toMatchObject({ state: 'spare', place: 'Store', person: null });
    expect((await clerk.call('POST', `${URL}/undo`, { undo: done.undo, devices: done.devices })).status).toBe(404);
    expect((await operator.call('POST', `${URL}/undo`, { undo: done.undo, devices: done.devices })).body).toMatchObject({ changed: 2 });
    expect((await detail(ids[0]!)).device).toMatchObject({ state: 'active', place: 'Office 1', person: { name: 'Gil Paz' } });
    expect((await detail(ids[1]!)).device).toMatchObject({ state: 'active', place: 'Shop' });
    expect((await detail(ids[0]!)).history.map((event) => event.action)).toEqual(['undone', 'edited', 'created']);
    expect((await sql<{ action: string }>("SELECT action FROM audit_events WHERE action = 'inventory.device.restored'"))).toHaveLength(2);
  });

  it('is refused for all of them once someone edited one', async () => {
    const ids = [await made('PC-32'), await made('PC-33')];
    const done = (await change(ids, { state: 'in_repair' })).body as Done;
    await operator.call('PUT', `${URL}/${ids[0]}`, { version: done.devices.find((entry) => entry.id === ids[0])!.version, device: base('PC-32', { state: 'in_repair', note: 'Later' }) });
    expect(await operator.call('POST', `${URL}/undo`, { undo: done.undo, devices: done.devices })).toMatchObject({ status: 409, body: { error: 'changed_since' } });
    expect((await detail(ids[1]!)).device.state).toBe('in_repair');
  });

  it('takes back a disposal, and the document stays on record', async () => {
    const id = await made('PC-34');
    expect((await change([id], { state: 'disposal' })).body).toMatchObject({ error: 'disposal_document_required' });
    const done = (await change([id], { state: 'disposal', disposalLink: 'https://files.example.com/paper.pdf' })).body as Done;
    expect((await operator.call('POST', `${URL}/undo`, { undo: done.undo, devices: done.devices })).status).toBe(200);
    expect((await detail(id)).device.state).toBe('active');
  });
});

describe('several devices registered as sent for disposal', () => {
  it('keep each its own document, and none is saved when one has none', async () => {
    const link = (name: string) => `https://files.example.com/${name}.pdf`;
    expect(await add([base('PC-40', { state: 'disposal', disposalLink: link('a') }), base('PC-41', { state: 'disposal' })])).toMatchObject({ status: 400, body: { error: 'disposal_document_required', devices: ['PC-41'] } });
    const { ids } = (await add([base('PC-40', { state: 'disposal', disposalLink: link('a') }), base('PC-41', { state: 'disposal', disposalLink: link('b') })])).body as { ids: string[] };
    const kept = await sql<{ device_id: string; url: string }>('SELECT device_id, url FROM inventory_papers WHERE device_id = ANY($1)', [ids]);
    expect(new Map(kept.map((row) => [row.device_id, row.url]))).toEqual(new Map([[ids[0], link('a')], [ids[1], link('b')]]));
  });
});

describe('what is known of a name before registering it', () => {
  it('says which are taken, and writes nothing', async () => {
    const before = await sql('SELECT count(*) FROM audit_events');
    const looked = (await operator.call('POST', `${URL}/look`, { template: laptop, devices: ['pc-1', 'NEW-1'].map((name) => ({ name })) })).body as { name: string; taken: string; seen: boolean; given: object }[];
    expect(looked.map((entry) => [entry.name, entry.taken, entry.seen])).toEqual([['pc-1', 'PC-1', false], ['NEW-1', '', false]]);
    expect(await sql('SELECT count(*) FROM audit_events')).toEqual(before);
    expect((await operator.call('POST', `${URL}/look`, { template: '00000000-0000-4000-8000-000000000000', devices: [{ name: 'A' }] })).status).toBe(404);
  });
});
