import { connect, organizations } from '@platform/db';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;
interface State { id: string | null; name: string; meaning: string; document: boolean; hidden: boolean; inUse?: number }
interface Lists { states: State[]; targets: Record<string, { rto: number | null; rpo: number | null }> }
interface Near { id: string; name: string }
interface Detail {
  device: { version: number; state: string; idle: boolean; out: boolean; values: Record<string, string>; person: unknown };
  dependsOn: (Near & { rto: number | null; rpo: number | null })[] | null; affected: Near[]; near: Near[];
  recovery: { rto: number | null; rpo: number | null; by: string[]; unknown: string[]; stopped: string[] };
  history: { action: string; changes: { field: string; from: unknown; to: unknown }[] }[];
}
interface Done { undo: string; devices: { id: string; version: number }[] }

let platform: Platform;
let admin: Client;
let operator: Client;
const templates: Record<string, string> = {};
const URL = '/api/inventory/devices';
const PROOF = { disposalLink: 'https://files.example.com/act' };

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}
const input = (name: string, template: string, more: object = {}) => ({ name, template: templates[template], place: 'Office 1', category: 'none', ...more });
const add = (name: string, template = 'Laptop', more: object = {}) => operator.call('POST', URL, { devices: [input(name, template, more)] });
const made = async (...args: Parameters<typeof add>) => { const answer = await add(...args); expect(answer.status, JSON.stringify(answer.body)).toBe(201); return (answer.body as { ids: string[] }).ids[0]!; };
const server = (name: string, rto: string, rpo: string, dependsOn?: string[]) => made(name, 'Server', { category: '1', values: { rto, rpo }, ...(dependsOn ? { dependsOn } : {}) });
const detail = async (id: string) => (await operator.call('GET', `${URL}/${id}`)).body as Detail;
const edit = async (id: string, device: object, client = operator) => client.call('PUT', `${URL}/${id}`, { version: (await detail(id)).device.version, device });
const change = async (id: string, more: object) => operator.call('POST', `${URL}/change`, { devices: [{ id, version: (await detail(id)).device.version }], ...more });
const undo = (done: Done) => operator.call('POST', `${URL}/undo`, { undo: done.undo, devices: done.devices });
const lists = async () => (await admin.call('GET', '/api/inventory/lists')).body as Lists;
const setStates = (states: State[], client = admin) => client.call('PUT', '/api/inventory/states', { states: states.map(({ id, name, meaning, document, hidden }) => ({ id, name, meaning, document, hidden })) });

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  await admin.call('POST', '/api/inventory/templates/factory', {});
  for (const { id, name } of (await admin.call('GET', '/api/inventory/templates')).body.templates) templates[name] = id;
});

afterAll(() => platform.stop());

describe('the states of a company', () => {
  it('are changed by an administrator only, and the audit says how many and not which', async () => {
    const { states } = await lists();
    expect(states).toHaveLength(9);
    expect((await setStates(states, operator)).status).toBe(403);
    expect((await setStates([...states.filter((state) => state.id !== 'historical'), { id: null, name: 'In transit', meaning: 'in', document: true, hidden: false }])).status).toBe(200);
    const after = (await lists()).states;
    expect(after.map((state) => state.id)).not.toContain('historical');
    expect(after.at(-1)).toMatchObject({ name: 'In transit', meaning: 'in', document: true, inUse: 0 });
    expect(await sql("select detail from audit_events where action = 'inventory.states.changed'")).toEqual([{ detail: { states: 9, withDocument: 3, hidden: 0 } }]);
  });

  it('ask for their document on adding, on editing and on changing many', async () => {
    const transit = (await lists()).states.at(-1)!.id!;
    expect(await add('LPT-1', 'Laptop', { state: transit })).toMatchObject({ status: 400, body: { error: 'disposal_document_required' } });
    const id = await made('LPT-1');
    expect(await change(id, { state: 'donated' })).toMatchObject({ status: 400, body: { error: 'disposal_document_required' } });
    const given = await change(id, { state: 'donated', ...PROOF });
    expect(given.status).toBe(200);
    // From one to the other, another document; and going back needs none.
    expect(await change(id, { state: 'disposal' })).toMatchObject({ status: 400, body: { error: 'disposal_document_required' } });
    expect((await undo(given.body as Done)).status).toBe(200);
    expect((await detail(id)).device.state).toBe('active');
  });

  it('that a device is in are hidden, not deleted, and nobody else is put in them', async () => {
    const id = await made('LPT-2', 'Laptop', { state: 'spare' });
    const { states } = await lists();
    expect(states.find((state) => state.id === 'spare')?.inUse).toBe(1);
    expect(await setStates(states.filter((state) => state.id !== 'spare'))).toMatchObject({ status: 400, body: { error: 'state_in_use' } });
    expect((await setStates(states.map((state) => (state.id === 'spare' ? { ...state, hidden: true } : state)))).status).toBe(200);
    expect(await add('LPT-3', 'Laptop', { state: 'spare' })).toMatchObject({ status: 400, body: { error: 'state_unknown', devices: ['LPT-3'] } });
    expect((await edit(id, input('LPT-2', 'Laptop', { state: 'spare', place: 'Office 2' }))).status).toBe(200);
    expect((await detail(id)).device).toMatchObject({ state: 'spare', idle: true, out: false });
    expect((await setStates(states)).status).toBe(200);
  });

  it('that were deleted cannot be come back to', async () => {
    const id = await made('LPT-4', 'Laptop', { state: 'loaned' });
    const moved = (await change(id, { state: 'active' })).body as Done;
    const { states } = await lists();
    expect((await setStates(states.filter((state) => state.id !== 'loaned'))).status).toBe(200);
    expect(await undo(moved)).toMatchObject({ status: 400, body: { error: 'state_unknown' } });
    expect((await detail(id)).device.state).toBe('active');
  });
});

describe('what a template requires', () => {
  it('is asked of a new device, and never holds back one that was registered without it', async () => {
    const id = await made('MON-1', 'Monitor');
    const { templates: all } = (await admin.call('GET', '/api/inventory/templates')).body as { templates: Record<string, unknown>[] };
    const monitor = all.find((template) => template.name === 'Monitor')! as { id: string; version: number; fields: { field: string; from: string }[] };
    const keys = ['name', 'icon', 'kind', 'inReport', 'systems', 'otherSystems', 'mdrEither', 'whenKnown', 'fields', 'tools', 'norms'];
    const definition = Object.fromEntries(keys.map((key) => [key, (monitor as unknown as Record<string, unknown>)[key]]));
    const fields = monitor.fields.map((entry) => (entry.field === 'serial' ? { ...entry, required: true } : entry));
    const saved = await admin.call('PUT', `/api/inventory/templates/${monitor.id}`, { version: monitor.version, definition: { ...definition, fields } });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);

    expect(await add('MON-2', 'Monitor')).toMatchObject({ status: 400, body: { error: 'data_required', fields: ['serial'] } });
    await made('MON-2', 'Monitor', { serial: 'S-2' });
    expect((await edit(id, input('MON-1', 'Monitor', { place: 'Office 3' }))).status).toBe(200);
    const { items } = (await operator.call('GET', `${URL}?view=needs`)).body as { items: { name: string; lacking: string[] }[] };
    expect(items.find((item) => item.name === 'MON-1')?.lacking).toContain('serial');
    // Once it is there, nobody takes it away.
    const second = ((await operator.call('GET', `${URL}?q=MON-2`)).body as { items: { id: string }[] }).items[0]!.id;
    expect(await edit(second, input('MON-2', 'Monitor'))).toMatchObject({ status: 400, body: { error: 'data_required' } });
  });
});

it('a device back in service needs the person that its kind requires', async () => {
  const id = await made('IPAD-1', 'iPad', { state: 'spare' });
  await sql(`update inventory_templates set fields = (select jsonb_agg(case when f->>'field' = 'person' then f || '{"required":true}' else f end) from jsonb_array_elements(fields) f) where name = 'iPad'`);
  expect(await change(id, { state: 'active' })).toMatchObject({ status: 400, body: { error: 'data_required', devices: ['IPAD-1'], fields: ['person'] } });
  expect((await change(id, { place: 'Office 7' })).status).toBe(200);
  expect((await detail(id)).device.state).toBe('spare');
});

describe('a critical server', () => {
  it('says how soon it is back, and a sheet takes what the company says of its category', async () => {
    expect(await add('SRV-0', 'Server', { category: '1' })).toMatchObject({ status: 400, body: { error: 'data_required', fields: ['rto', 'rpo'] } });
    await made('SRV-0', 'Server');
    const targets = { 1: { rto: 4, rpo: 1 }, 2: { rto: null, rpo: null }, 3: { rto: null, rpo: null } };
    expect((await operator.call('PUT', '/api/inventory/recovery', targets)).status).toBe(403);
    expect((await admin.call('PUT', '/api/inventory/recovery', targets)).status).toBe(200);
    expect((await lists()).targets).toEqual(targets);
    const sheet = 'Name,Kind,Location,Compliance category\nSRV-S1,Server,Office 1,1\nSRV-S2,Server,Office 1,2\n';
    const { rows } = (await operator.upload(`${URL}/import/file`, 'devices.csv', Buffer.from(sheet))).body as { rows: { line: number; action: string; cells: object; problems: { column: string }[] }[] };
    expect(rows.map((row) => row.action)).toEqual(['create', 'fix']);
    expect(rows[1]!.problems.map((problem) => problem.column)).toEqual(['rto', 'rpo']);
    expect((await operator.call('POST', `${URL}/import`, { rows: [{ line: 2, cells: rows[0]!.cells }], update: false })).status).toBe(200);
    const [kept] = await sql<{ values: object }>("select values from inventory_devices where key = 'SRV-S1'");
    expect(kept!.values).toMatchObject({ rto: '4', rpo: '1' });
  });

  it('is as fast as the slowest thing it depends on, and both ends say it', async () => {
    const disk = await server('SRV-DISK', '8', '1');
    const db = await server('SRV-DB', '2', '1', [disk]);
    const app = await server('SRV-APP', '4', '1', [db]);
    const found = await detail(app);
    expect(found.dependsOn).toMatchObject([{ id: db, name: 'SRV-DB', rto: 8, rpo: 1 }]);
    expect(found.recovery).toEqual({ rto: 8, rpo: 1, by: ['SRV-DISK'], unknown: [], stopped: [] });
    expect((await detail(disk)).affected.map((other) => other.name)).toEqual(['SRV-APP', 'SRV-DB']);
    const { items } = (await operator.call('GET', `${URL}?view=needs&q=SRV-APP`)).body as { items: { recovery: { by: string[] } }[] };
    expect(items[0]!.recovery.by).toEqual(['SRV-DISK']);

    // Out of service, it holds nobody up any more.
    expect((await change(disk, { state: 'retired' })).status).toBe(200);
    expect((await detail(app)).recovery).toMatchObject({ rto: 4, by: [], stopped: ['SRV-DISK'] });
  });

  it('keeps what it depends on when a form does not send it, and its history names it', async () => {
    const base = await server('SRV-A', '1', '1');
    const id = await server('SRV-B', '1', '1', [base]);
    const device = input('SRV-B', 'Server', { category: '1', values: { rto: '1', rpo: '1' } });
    expect((await edit(id, { ...device, place: 'Office 4' })).status).toBe(200);
    expect((await detail(id)).dependsOn).toHaveLength(1);
    const cut = await edit(id, { ...device, place: 'Office 4', dependsOn: [] });
    expect(cut.status).toBe(200);
    const after = await detail(id);
    expect(after.dependsOn).toEqual([]);
    expect(after.history[0]!.changes).toEqual([{ field: 'dependsOn', from: [base], to: [] }]);
    expect(after.near.map((other) => other.name)).toContain('SRV-A');
  });

  it('never depends on itself, nor on what is not there or is of another organization', async () => {
    const id = await server('SRV-C', '1', '1');
    const device = input('SRV-C', 'Server', { category: '1', values: { rto: '1', rpo: '1' } });
    expect(await edit(id, { ...device, dependsOn: [id] })).toMatchObject({ status: 400, body: { error: 'depends_itself' } });
    expect(await edit(id, { ...device, dependsOn: ['00000000-0000-4000-8000-000000000009'] })).toMatchObject({ status: 400, body: { error: 'depends_unknown' } });
    const database = connect(platform.config.DATABASE_URL);
    try {
      const [other] = await database.db.insert(organizations).values({ name: 'Other Co' }).returning();
      const [template] = await sql<{ id: string }>("insert into inventory_templates select (jsonb_populate_record(t, jsonb_build_object('id', gen_random_uuid(), 'org_id', $1::uuid))).* from inventory_templates t where name = 'Server' returning id", [other!.id]);
      const [theirs] = await sql<{ id: string }>("insert into inventory_devices select (jsonb_populate_record(d, jsonb_build_object('id', gen_random_uuid(), 'org_id', $1::uuid, 'template_id', $2::uuid, 'depends_on', jsonb_build_array($3::text)))).* from inventory_devices d where key = 'SRV-A' returning id", [other!.id, template!.id, id]);
      expect(await edit(id, { ...device, dependsOn: [theirs!.id] })).toMatchObject({ status: 400, body: { error: 'depends_unknown' } });
      expect((await detail(id)).affected).toEqual([]);
    } finally {
      await database.close();
    }
  });
});
