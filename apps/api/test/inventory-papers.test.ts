import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;
interface Paper { id: string; kind: string; name: string; url: string | null; size: number | null }
interface Near { id: string; name: string }
interface Detail { device: { version: number; state: string }; papers: Paper[]; hiddenCredentials: number; partOf: Near | null; parts: Near[]; near: Near[]; history: { action: string; changes: { field: string; from: unknown; to: unknown; hidden?: true }[] }[] }
interface Done { changed: number; undo: string; devices: { id: string; version: number }[] }

let platform: Platform;
let admin: Client;
let operator: Client;
const templates: Record<string, string> = {};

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
const PDF = Buffer.from('%PDF-1.7 signed');
const VAULT = 'https://vault.example.com/item/42';
const base = (name: string, template: string) => ({ name, template: templates[template], place: 'Office 1', category: 'none' });
const made = async (name: string, template = 'Laptop') => { const answer = await operator.call('POST', URL, { devices: [base(name, template)] }); expect(answer.status, JSON.stringify(answer.body)).toBe(201); return (answer.body as { ids: string[] }).ids[0]!; };
const detail = async (id: string, client: Client = operator) => (await client.call('GET', `${URL}/${id}`)).body as Detail;
const change = async (ids: string[], more: object) => operator.call('POST', `${URL}/change`, { devices: await Promise.all(ids.map(async (id) => ({ id, version: (await detail(id)).device.version }))), ...more });
const connect = (id: string, other: string) => operator.call('POST', `${URL}/${id}/links`, { other });
const undo = (done: Done) => operator.call('POST', `${URL}/undo`, { undo: done.undo, devices: done.devices });
const send = async (name: string, content = PDF, client: Client = operator) => client.upload('/api/inventory/files', name, content);
const attach = async (id: string, name = 'invoice.pdf', content = PDF) => { const { body } = await send(name, content); return (await operator.call('POST', `${URL}/${id}/papers`, { kind: 'document', name, fileId: body.fileId })).body.id as string; };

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

describe('devices connected to others', () => {
  it('are seen from both ends, and one that moves never stays on two', async () => {
    const [first, second, monitor] = [await made('LPT-1'), await made('LPT-2'), await made('MON-1', 'Monitor')];
    // From either end, the monitor is the one that goes with the laptop.
    expect((await connect(monitor, first)).status).toBe(200);
    expect(await detail(monitor)).toMatchObject({ partOf: { id: first, name: 'LPT-1' }, parts: [] });
    expect(await detail(first)).toMatchObject({ partOf: null, parts: [{ id: monitor, name: 'MON-1' }] });
    expect((await connect(second, monitor)).status).toBe(200);
    expect((await detail(first)).parts).toEqual([]);
    expect(await detail(monitor)).toMatchObject({ partOf: { id: second }, near: [{ name: 'LPT-1' }, { name: 'LPT-2' }] });
    expect((await detail(monitor)).history[0]!.changes).toEqual([{ field: 'partOf', from: first, to: second }]);
    expect((await operator.call('DELETE', `${URL}/${second}/links/${monitor}`)).status).toBe(200);
    expect((await detail(monitor)).partOf).toBeNull();
    expect((await operator.call('DELETE', `${URL}/${second}/links/${monitor}`)).status).toBe(404);
  });

  it('never go round in a circle, nor with one that is put away', async () => {
    const [laptop, dock, monitor] = [await made('LPT-3'), await made('DOCK-3', 'Docking station'), await made('MON-3', 'Monitor')];
    await connect(laptop, dock);
    await connect(dock, monitor);
    expect(await detail(dock)).toMatchObject({ partOf: { id: laptop }, parts: [{ id: monitor }] });
    expect((await connect(monitor, dock)).body.error).toBe('link_loop');
    expect((await connect(dock, dock)).body.error).toBe('link_loop');
    const spare = await made('LPT-4');
    await change([spare], { state: 'spare' });
    expect((await connect(spare, monitor)).body).toMatchObject({ error: 'link_not_in_use', devices: ['LPT-4'] });
  });

  it('are freed when it is put away, and come back with Undo', async () => {
    const [laptop, monitor, dock] = [await made('LPT-5'), await made('MON-5', 'Monitor'), await made('DOCK-5', 'Docking station')];
    await connect(laptop, monitor);
    await connect(laptop, dock);
    const done = (await change([laptop], { state: 'retired' })).body as Done;
    // It says one, the one that was asked for, though three were saved.
    expect([done.changed, done.devices.length]).toEqual([1, 3]);
    expect((await detail(laptop)).parts).toEqual([]);
    expect((await detail(monitor)).partOf).toBeNull();
    expect((await undo(done)).status).toBe(200);
    expect((await detail(laptop)).parts.map((part) => part.name)).toEqual(['DOCK-5', 'MON-5']);
    // Together with it, the same.
    const both = (await change([laptop, monitor], { state: 'spare' })).body as Done;
    expect((await detail(monitor)).partOf).toBeNull();
    await undo(both);
    expect((await detail(monitor)).partOf).toMatchObject({ id: laptop });
  });

  it('do not come back to one that was put away meanwhile', async () => {
    const [laptop, monitor] = [await made('LPT-6'), await made('MON-6', 'Monitor')];
    await connect(laptop, monitor);
    const done = (await change([monitor], { state: 'spare' })).body as Done;
    await change([laptop], { state: 'retired' });
    expect((await undo(done)).status).toBe(200);
    expect(await detail(monitor)).toMatchObject({ device: { state: 'active' }, partOf: null });
  });
});

describe('the documents of a device', () => {
  it('are files whose content is what their name says, kept once and always downloaded', async () => {
    const [one, two] = [await made('LPT-10'), await made('LPT-11')];
    expect((await send('invoice.pdf', Buffer.from('MZ program'))).body.error).toBe('file_content_mismatch');
    expect((await send('tool.exe', Buffer.from('MZ program'))).body.error).toBe('file_type_not_allowed');
    const paper = await attach(one);
    await attach(two, 'Same invoice.pdf');
    expect(await sql('SELECT id FROM inventory_files')).toHaveLength(1);
    const file = await operator.download(`${URL}/${one}/papers/${paper}/file`);
    expect([file.status, file.content.toString(), file.headers['content-type']]).toEqual([200, PDF.toString(), 'application/pdf']);
    expect(file.headers['content-disposition']).toMatch(/^attachment; /);
    // Through its own device, and not through another.
    expect((await operator.download(`${URL}/${two}/papers/${paper}/file`)).status).toBe(404);
    // The content goes with the last device that has it.
    await operator.call('DELETE', `${URL}/${one}/papers/${paper}`);
    expect(await sql('SELECT id FROM inventory_files')).toHaveLength(1);
    await operator.call('DELETE', `${URL}/${two}/papers/${(await detail(two)).papers[0]!.id}`);
    expect(await sql('SELECT id FROM inventory_files')).toHaveLength(0);
    expect((await detail(one)).history.slice(0, 2).map((event) => event.changes[0])).toEqual([{ field: 'document', from: 'invoice.pdf', to: null }, { field: 'document', from: null, to: 'invoice.pdf' }]);
  });

  it('do not get in the way of who is editing the device', async () => {
    const id = await made('LPT-12');
    const { version } = (await detail(id)).device;
    await attach(id);
    expect((await operator.call('PUT', `${URL}/${id}`, { version, device: base('LPT-12', 'Laptop') })).status).toBe(200);
  });

  it('have a limit for the company, which an administrator changes', async () => {
    const id = await made('LPT-13');
    await attach(id, 'big.txt', Buffer.alloc(900 * 1024, 'a'));
    expect((await operator.call('PUT', '/api/inventory/files/quota', { quotaMb: 1 })).status).toBe(403);
    expect((await admin.call('PUT', '/api/inventory/files/quota', { quotaMb: 0 })).status).toBe(400);
    expect((await admin.call('PUT', '/api/inventory/files/quota', { quotaMb: 1 })).body).toMatchObject({ quotaMb: 1 });
    expect(await send('more.txt', Buffer.alloc(200 * 1024, 'b'))).toMatchObject({ status: 413, body: { error: 'storage_quota_exceeded' } });
    // Two at once do not each take the room that is left for one.
    const both = await Promise.all(['c', 'd'].map((letter) => send(`${letter}.txt`, Buffer.alloc(100 * 1024, letter))));
    expect(both.map((answer) => answer.status).sort()).toEqual([201, 413]);
    await sql('DELETE FROM inventory_files WHERE id NOT IN (SELECT file_id FROM inventory_papers WHERE file_id IS NOT NULL)');
    // The same file again, for another device, takes no more room.
    expect((await send('again.txt', Buffer.alloc(900 * 1024, 'a'))).status).toBe(201);
    await admin.call('PUT', '/api/inventory/files/quota', { quotaMb: 2048 });
  });

  it('that nobody finished attaching are deleted the day after, and only those', async () => {
    const id = await made('LPT-14');
    await attach(id, 'kept.txt', Buffer.from('kept'));
    await send('left.txt', Buffer.from('left'));
    await sql("UPDATE inventory_files SET uploaded_at = now() - interval '2 days'");
    const before = await sql('SELECT id FROM inventory_files');
    await send('new.txt', Buffer.from('new'));
    // One went, one came.
    expect(await sql('SELECT id FROM inventory_files')).toHaveLength(before.length);
    expect(await sql("SELECT id FROM inventory_files WHERE content = 'left'")).toHaveLength(0);
    expect(await sql("SELECT id FROM inventory_files WHERE content = 'kept'")).toHaveLength(1);
  });

  it('of another company answer as if they did not exist', async () => {
    const [org] = await sql<{ id: string }>("INSERT INTO organizations (name) VALUES ('Other Co') RETURNING id");
    const [foreign] = await sql<{ id: string }>("INSERT INTO inventory_files (org_id, sha256, size, content, uploaded_by) VALUES ($1, 'x', 1, 'x', 'x') RETURNING id", [org!.id]);
    const id = await made('LPT-15');
    expect((await operator.call('POST', `${URL}/${id}/papers`, { kind: 'document', name: 'x.pdf', fileId: foreign!.id })).body.error).toBe('file_gone');
    const paper = await attach(id);
    await sql('UPDATE inventory_papers SET org_id = $1 WHERE id = $2', [org!.id, paper]);
    expect((await operator.download(`${URL}/${id}/papers/${paper}/file`)).status).toBe(404);
    expect((await operator.call('DELETE', `${URL}/${id}/papers/${paper}`)).status).toBe(404);
    expect((await detail(id)).papers).toEqual([]);
  });

  it('that prove a disposal can be a file, and stay', async () => {
    const id = await made('LPT-16');
    const { fileId } = (await send('act.pdf')).body;
    const done = (await change([id], { state: 'disposal', disposalFile: { fileId, name: 'act.pdf' } })).body as Done;
    expect(done.changed).toBe(1);
    const [proof] = (await detail(id)).papers;
    expect(proof).toMatchObject({ kind: 'disposal', name: 'act.pdf', url: null });
    expect((await operator.call('DELETE', `${URL}/${id}/papers/${proof!.id}`)).body.error).toBe('proof_stays');
    expect((await undo(done)).status).toBe(200);
    expect((await detail(id)).papers).toHaveLength(1);
  });
});

describe('where the credentials of a device are kept', () => {
  it('is seen, written, exported and recorded only as far as the role allows', async () => {
    const id = await made('SRV-1', 'Server');
    const credential = { kind: 'credential', name: 'Root account', url: VAULT };
    expect((await operator.call('POST', `${URL}/${id}/papers`, credential)).body.error).toBe('credentials_hidden');
    expect((await admin.call('POST', `${URL}/${id}/papers`, { ...credential, url: `${VAULT}?password=abc` })).status).toBe(400);
    const paper = (await admin.call('POST', `${URL}/${id}/papers`, credential)).body.id as string;
    expect((await detail(id, admin)).papers).toMatchObject([{ kind: 'credential', name: 'Root account', url: VAULT }]);

    const seen = await detail(id);
    expect(seen).toMatchObject({ papers: [], hiddenCredentials: 1 });
    expect(seen.history[0]!.changes).toEqual([{ field: 'credential', from: null, to: null, hidden: true }]);
    await admin.call('PUT', '/api/inventory/origin', { origin: 'register' });
    const answers = await Promise.all([`${URL}/${id}`, URL, '/api/inventory/assets', '/api/inventory/assets/SRV-1', '/api/inventory/assets/export.csv'].map((path) => operator.download(path)));
    await admin.call('PUT', '/api/inventory/origin', { origin: 'systems' });
    for (const answer of answers) { expect(answer.status).toBe(200); expect(answer.content.toString()).not.toMatch(/vault\.example|Root account/); }
    // Trying does not say that it exists.
    expect((await operator.call('DELETE', `${URL}/${id}/papers/${paper}`)).status).toBe(404);
    expect(JSON.stringify([await sql('SELECT * FROM audit_events'), await sql('SELECT * FROM inventory_device_events')])).not.toContain('vault.example');
    expect(JSON.stringify(await sql('SELECT * FROM audit_events'))).not.toContain('Root account');
    expect((await admin.call('DELETE', `${URL}/${id}/papers/${paper}`)).status).toBe(200);
    expect((await detail(id)).hiddenCredentials).toBe(0);
  });
});
