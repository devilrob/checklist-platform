import { useConnections } from '@modules/inventory/connections';
import { connect, organizations } from '@platform/db';
import ExcelJS from 'exceljs';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;
interface Row { line: number; cells: Record<string, string>; name: string; action: string; problems: { column: string; wrong: string }[]; changes: string[]; proposed?: true }

let platform: Platform;
let admin: Client;
let operator: Client;
let viewer: Client;
let database: ReturnType<typeof connect>;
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
const read = (text: string, client: Client = operator) => client.upload(`${URL_}/import/file`, 'devices.csv', Buffer.from(text, 'utf8'));
const rowsOf = async (text: string) => { const answer = await read(text); expect(answer.status, JSON.stringify(answer.body)).toBe(200); return answer.body.rows as Row[]; };
const bring = (rows: Row[], update = false, client: Client = operator) => client.call('POST', `${URL_}/import`, { rows: rows.map(({ line, cells }) => ({ line, cells })), update });
const list = async (query = '', client: Client = operator) => (await client.call('GET', `${URL_}?${query}`)).body as { total: number; registered: number; views: Record<string, number>; items: { id: string; name: string; version: number; missing: string[]; lacking: string[] }[] };
const names = async (query: string) => (await list(query)).items.map((item) => item.name);
const save = (body: object, client: Client = operator) => client.download(`${URL_}/export`, { filter: {}, format: 'csv', people: false, language: 'en', ...body });
const HEAD = 'Name,Kind,Tag Ref,Location,Compliance category,State,Employee,Disposal document';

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
});

afterAll(async () => {
  useConnections();
  await database.close();
  await platform.stop();
});

describe('bringing devices from a sheet', () => {
  it('shows what each row would do and keeps nothing until confirmed', async () => {
    const rows = await rowsOf(`${HEAD}\nLPT-1,Laptop,0001,Office 1,Category 2,In use,Ana Lopez <ana@example.com>,\nMON-1,Monitor,0002,Office 1,2,Spare,,\nOLD-1,Laptop,,Office 1,1,Sent for disposal,,\n,Toaster,,,,,,\n`);
    expect(rows.map((row) => row.action)).toEqual(['create', 'create', 'fix', 'fix']);
    expect(rows[2]!.problems).toEqual([{ column: 'disposal', wrong: 'missing' }]);
    expect(rows[3]!.problems.map((problem) => problem.column).sort()).toEqual(['category', 'name', 'place', 'template']);
    expect(await list()).toMatchObject({ registered: 0 });
    expect(await sql('select 1 from inventory_people')).toEqual([]);

    // One wrong row holds back the request it is in.
    expect(await bring(rows)).toMatchObject({ status: 400, body: { error: 'import_rows_wrong' } });
    expect((await list()).registered).toBe(0);

    const [fixed] = (await operator.call('POST', `${URL_}/import/check`, { rows: [{ line: 4, cells: { ...rows[2]!.cells, disposal: 'https://files.example.com/act' } }] })).body as Row[];
    expect(fixed!.action).toBe('create');
    expect((await bring([rows[0]!, rows[1]!, fixed!])).body).toMatchObject({ created: 3, updated: 0, same: 0 });
    expect(await list()).toMatchObject({ registered: 3, views: { in: 2, out: 1 } });
    expect(await sql('select name, email from inventory_people')).toEqual([{ name: 'Ana Lopez', email: 'ana@example.com' }]);
  });

  it('changes nothing the second time, and updates only when asked', async () => {
    const text = `${HEAD}\nLPT-1,Laptop,0001,Office 2,2,,,\nMON-1,Monitor,0002,office 1,,,,\n`;
    const rows = await rowsOf(text);
    expect(rows.map((row) => [row.action, row.changes])).toEqual([['update', ['place']], ['same', []]]);
    expect((await bring(rows)).body).toMatchObject({ created: 0, updated: 0, devices: [] });
    expect(await names('place=Office 2')).toEqual([]);
    expect((await bring(rows, true)).body).toMatchObject({ created: 0, updated: 1, same: 1 });
    expect(await names('place=Office 2')).toEqual(['LPT-1']);
    expect((await rowsOf(text)).map((row) => row.action)).toEqual(['same', 'same']);
    // What the sheet left empty is still there.
    const [device] = (await list('q=LPT-1')).items;
    expect((await operator.call('GET', `${URL_}/${device!.id}`)).body.device).toMatchObject({ person: { email: 'ana@example.com' }, state: 'active', tag: '0001' });
  });

  it('is taken back whole, and not once someone has touched one of its devices', async () => {
    const rows = await rowsOf(`${HEAD}\nNEW-1,Laptop,,Office 1,2,,,\nNEW-2,Laptop,,Office 1,2,,,\nLPT-1,,,Office 9,,,,\n`);
    const done = (await bring(rows, true)).body;
    expect(done).toMatchObject({ created: 2, updated: 1 });
    expect((await viewer.call('POST', `${URL_}/undo`, { undo: done.undo, devices: done.devices })).status).toBe(403);
    expect((await admin.call('POST', `${URL_}/undo`, { undo: done.undo, devices: done.devices })).status).toBe(404);
    expect((await operator.call('POST', `${URL_}/undo`, { undo: done.undo, devices: done.devices })).body).toMatchObject({ changed: 3 });
    expect(await list('q=NEW-')).toMatchObject({ total: 0 });
    expect(await names('place=Office 2')).toEqual(['LPT-1']);

    const again = (await bring((await rowsOf(`${HEAD}\nNEW-1,Laptop,,Office 1,2,,,\n`)))).body;
    await operator.call('POST', `${URL_}/change`, { devices: again.devices, place: 'Office 3' });
    expect(await operator.call('POST', `${URL_}/undo`, { undo: again.undo, devices: again.devices })).toMatchObject({ status: 409, body: { error: 'changed_since' } });
    expect(await names('q=NEW-1')).toEqual(['NEW-1']);
  });

  it('refuses the same name or Tag Ref twice in one request', async () => {
    const rows = await rowsOf(`${HEAD}\nTWO-1,Laptop,T-9,Office 1,2,,,\nTWO-2,Laptop,t-9,Office 1,2,,,\n`);
    expect((await bring(rows)).body).toMatchObject({ error: 'import_rows_wrong', devices: ['TWO-1', 'TWO-2'] });
  });

  it('refuses a file that is not a list of devices', async () => {
    expect((await read('Colour,Shape\nred,round\n')).body.error).toBe('import_columns');
    expect((await read(HEAD)).body.error).toBe('no_devices');
  });

  it('gives an example that can be filled in and brought back', async () => {
    const book = new ExcelJS.Workbook();
    const example = await operator.download(`${URL_}/import/example?language=es`);
    expect(example.headers['content-disposition']).toContain('devices-example.xlsx');
    await book.xlsx.load(example.content as unknown as ArrayBuffer);
    const page = book.worksheets[0]!;
    const heads = (page.getRow(1).values as string[]).slice(1);
    const lists = Object.fromEntries((book.worksheets[1]!.getRow(1).values as string[]).slice(1).map((head, index) => [head, String(book.worksheets[1]!.getCell(2, index + 1).value)]));
    page.getRow(2).values = heads.map((head) => (head === 'Nombre' ? 'EJ-1' : ['Tipo', 'Ubicación', 'Estado'].includes(head) ? lists[head]! : head.startsWith('Categoría') ? 'Categoría 3' : null));
    const answer = await operator.upload(`${URL_}/import/file`, 'ejemplo.xlsx', Buffer.from(await book.xlsx.writeBuffer()));
    expect(answer.body).toMatchObject({ ignored: [], rows: [{ name: 'EJ-1', action: 'create', problems: [] }] });
  });
});

describe('the export', () => {
  it('comes back with nothing to change, gives what the list shows, and nothing that runs as a formula', async () => {
    await operator.call('POST', URL_, { devices: [{ name: 'FORM-1', template: (await sql<{ id: string }>("select id from inventory_templates where name = 'Laptop'"))[0]!.id, place: '=HYPERLINK("x")', category: '2', note: '@SUM(1)' }] });
    const file = await save({ people: true });
    expect(file.content.toString()).toContain(`"'=HYPERLINK(""x"")"`);
    const answer = await operator.upload(`${URL_}/import/file`, 'devices.csv', file.content);
    expect(answer.body.ignored).toEqual([]);
    expect((answer.body.rows as Row[]).filter((row) => row.action !== 'same')).toEqual([]);
    expect(answer.body.rows).toHaveLength((await list()).registered);
    const some = (await save({ filter: { q: 'mon-' } })).content.toString();
    expect(some).toContain('MON-1');
    expect(some).not.toContain('LPT-1');
  });

  it('leaves the people out unless asked for by who may see them, and writes it in the audit', async () => {
    expect((await save({})).content.toString()).not.toMatch(/Ana Lopez|Person/);
    expect((await save({ people: true })).content.toString()).toContain('ana@example.com');
    const events = await sql<{ detail: { people: boolean } }>("select detail from audit_events where action = 'inventory.devices.exported' order by id");
    expect(events.at(-1)!.detail).toMatchObject({ people: true, format: 'csv' });
    expect(events.at(-2)!.detail).toMatchObject({ people: false });
    expect(JSON.stringify(await sql("select detail from audit_events where action like 'inventory.device%'"))).not.toMatch(/ana@example|LPT-1/);
  });

  it('is for who may read the inventory, and importing for who may write it', async () => {
    expect((await save({}, viewer)).status).toBe(403);
    expect((await read(HEAD, viewer)).status).toBe(403);
    expect((await viewer.call('POST', `${URL_}/import`, { rows: [{ line: 2, cells: { name: 'X' } }], update: false })).status).toBe(403);
    expect((await operator.call('POST', `${URL_}/import/location-logic`, {})).status).toBe(403);
  });
});

describe('the list', () => {
  it('counts what each view holds, and says what a device needs', async () => {
    await admin.upload('/api/inventory/snapshots?source=intune', 'intune.csv', Buffer.from('Device name,OS\nMON-9,Windows\n'));
    // Intune is asked only of a computer known to run Windows 10 or 11.
    await admin.upload('/api/inventory/snapshots?source=ad', 'ad.csv', Buffer.from('Name,Operating System\nLPT-1,Windows 11 Enterprise\n'));
    const page = await list('view=needs');
    expect(page.views.needs).toBe(page.total);
    expect(page.items.find((item) => item.name === 'LPT-1')!.missing).toContain('intune');
    expect(await names('missing=intune')).toContain('LPT-1');
    expect((await list('view=out')).items.map((item) => item.name)).toEqual(['OLD-1']);
    // A state no device is in, or that no longer exists, shows nothing.
    expect((await list('state=broken')).total).toBe(0);
  });
});

describe('bringing the devices of Location Logic', () => {
  const asked: string[] = [];
  let answer: { status: number; body: string };
  const SECRET = 'not-a-real-key';
  const from = async () => admin.call('POST', `${URL_}/import/location-logic`, {});

  beforeAll(async () => {
    useConnections({ greenbone: async () => { throw new Error('not used'); }, activeDirectory: () => ({ computers: async () => [] }), http: async (call) => { asked.push(call.url); return answer; } });
    const base = '/api/inventory/connectors/locationLogic';
    const { settings } = (await admin.call('GET', base)).body;
    expect((await admin.call('PUT', base, { ...settings, enabled: false, baseUrl: 'https://assets.example.com', accountId: 'example', typeFilters: ['Laptop'], statusFilters: ['Active'] })).status).toBe(200);
    expect((await admin.call('PUT', `${base}/secrets/password`, { value: SECRET })).status).toBe(200);
  });

  it('reads all of them, not only the kinds of the daily read, and proposes a name where many share it', async () => {
    answer = { status: 200, body: JSON.stringify({ records: [
      ...Array.from({ length: 300 }, (_, index) => ({ Name: 'MONITOR', Type: 'Monitor', 'Asset Tag': `LL-${index}`, 'Serial Number': `SN-${index}`, Location: 'Office 1', 'Purchase Date': '2025-03-04' })),
      { Name: '', Type: 'Television', 'Asset Tag': 'LL-900', Location: 'Office 1' }, { Name: 'LL-PC', Type: 'Desktop', 'Asset Tag': 'SN-X', 'Serial Number': 'SN-X', Location: 'Office 1', Owner: 'Luis Perez' },
    ] }) };
    const { status, body } = await from();
    expect(status, JSON.stringify(body)).toBe(200);
    expect(asked[0]).not.toContain('filter=');
    const rows = body.rows as Row[];
    expect(rows).toHaveLength(302);
    expect(rows.filter((row) => row.proposed)).toHaveLength(301);
    expect(new Set(rows.map((row) => row.name)).size).toBe(302);
    expect(rows.at(-1)!.cells).toMatchObject({ serial: 'SN-X', person: 'Luis Perez' });
    expect(rows.at(-1)!.cells.tag).toBeUndefined();
    // It does not know the category: that is asked once on the screen, and here in each.
    expect(rows.every((row) => row.problems.length === 1 && row.problems[0]!.column === 'category')).toBe(true);

    const whole = rows.map((row) => ({ ...row, cells: { ...row.cells, category: '2' } }));
    expect((await bring(whole.slice(0, 250), false, admin)).body).toMatchObject({ created: 250 });
    expect((await bring(whole.slice(250), false, admin)).body).toMatchObject({ created: 52 });
    const second = (await from()).body.rows as Row[];
    expect(second.map((row) => row.action).filter((action) => action !== 'same')).toEqual([]);
  }, 60_000);

  it('says why it could not, without the key', async () => {
    answer = { status: 401, body: '' };
    const refused = await from();
    expect(refused).toMatchObject({ status: 400, body: { error: 'location_logic_failed', reason: 'Location Logic did not accept the account ID and API key.' } });
    expect(JSON.stringify([refused.body, await sql('select * from audit_events')])).not.toContain(SECRET);
  });
});

describe('once the list is the one registered here', () => {
  it('asks for no note about Location Logic for a device it does not have, and does when Intune lacks it', async () => {
    await admin.upload('/api/inventory/snapshots?source=locationLogic', 'll.csv', Buffer.from('Asset / Device Name,Type\nELSEWHERE-1,Laptop\n'));
    const settings = (await admin.call('GET', '/api/inventory/settings')).body;
    await admin.call('PUT', '/api/inventory/settings', { ...settings, notes: { ...settings.notes, required: ['Missing Location Logic', 'Missing Intune'] } });
    expect((await admin.call('PUT', '/api/inventory/origin', { origin: 'register' })).status).toBe(200);
    const read = async () => (await admin.call('GET', '/api/inventory/notes')).body as { items: { key: string; device: string; problem: string; required: boolean; note: string }[]; blocksReport: boolean };
    const before = await read();
    expect(before.blocksReport).toBe(true);
    const pending = before.items.filter((item) => item.required && !item.note);
    expect(pending.map((item) => item.device)).toContain('LPT-1');
    expect(pending.filter((item) => /LL|Location/.test(item.problem))).toEqual([]);
    await admin.call('POST', '/api/inventory/notes', { entries: pending.map((item) => ({ key: item.key, status: 'Needs Review', note: 'The agent is to be installed in January.' })) });
    expect((await read()).blocksReport).toBe(false);
    // Going back and forth, the notes are still where they were.
    await admin.call('PUT', '/api/inventory/origin', { origin: 'systems' });
    await admin.call('PUT', '/api/inventory/origin', { origin: 'register' });
    expect((await read()).items.find((item) => item.device === 'LPT-1' && item.note)?.note).toBe('The agent is to be installed in January.');
  });
});

it('keeps what someone else saved while the sheet was being brought in', async () => {
  const [created] = await rowsOf(`${HEAD}\nRACE-1,Laptop,,Office 1,2,,,\n`);
  expect((await bring([created!])).status).toBe(200);
  const [row] = await rowsOf('Name,Location\nRACE-1,Office 9\n');
  const other = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await other.connect();
  try {
    await other.query('begin');
    await other.query("update inventory_devices set serial = 'NEW-SERIAL', state = 'loaned', version = version + 1 where key = 'RACE-1'");
    const importing = bring([row!], true);
    await vi.waitFor(async () => expect(await sql("select 1 from pg_stat_activity where wait_event_type = 'Lock' and query like '%inventory_devices%for update%'")).not.toEqual([]), { timeout: 10_000 });
    await other.query('commit');
    expect(await importing).toMatchObject({ status: 200, body: { updated: 1 } });
  } finally {
    await other.end();
  }
  expect(await sql("select serial, state, place from inventory_devices where key = 'RACE-1'")).toEqual([{ serial: 'NEW-SERIAL', state: 'loaned', place: 'Office 9' }]);
});

it('never matches, changes or shows the devices of another organization', async () => {
  const [other] = await database.db.insert(organizations).values({ name: 'Other Co' }).returning();
  const [template] = await sql<{ id: string }>(`insert into inventory_templates (org_id, name, icon, kind, in_report, systems, mdr_either, when_known, fields, tools, norms, updated_by)
    values ($1, 'Their kind', 'laptop', 'laptop', true, '[]', false, false, '[]', '[]', '[]', 'x') returning id`, [other!.id]);
  await sql(`insert into inventory_devices (org_id, key, name, template_id, tag, serial, maker, model, state, place, owner, category, ips, note, created_by, updated_by)
    values ($1, 'THEIRS-1', 'THEIRS-1', $2, 'THEIR-TAG', '', '', '', 'active', 'Elsewhere', '', '1', '[]', '', 'x', 'x')`, [other!.id, template!.id]);
  const [mine, unknown] = await rowsOf(`${HEAD}\nTHEIRS-1,Laptop,THEIR-TAG,Office 1,2,,,\nX-1,Their kind,,Office 1,2,,,\n`);
  expect(mine).toMatchObject({ action: 'create', problems: [] });
  expect(unknown!.problems).toEqual([{ column: 'template', wrong: 'unknown' }]);
  expect((await save({})).content.toString()).not.toContain('THEIRS-1');
  expect((await operator.download(`${URL_}/import/example`)).content.toString('latin1')).not.toContain('Elsewhere');
});
