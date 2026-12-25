import { v7Import } from '@modules/printer-pins/import';
import { checkTemplate, render, SAMPLE } from '@modules/printer-pins/pin';
import { createLogger, SecretStore } from '@platform/core';
import { connect, organizations } from '@platform/db';
import { extractZip } from '@platform/ops';
import { startWorker } from '@platform/worker';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;

let platform: Platform;
let admin: Client;
let temp: string;
let accounting: string;
let smtp: Server;
const received: string[] = [];

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  accounting = (await admin.call('POST', '/api/printers/departments', { name: 'Accounting' })).body.id;
  temp = await mkdtemp(join(tmpdir(), 'printers-'));

  smtp = createServer((socket) => {
    let data: string | null = null;
    socket.write('220 test\r\n');
    socket.on('data', (chunk) => {
      const text = chunk.toString();
      if (data !== null) {
        data += text;
        if (data.endsWith('\r\n.\r\n')) {
          received.push(data);
          data = null;
          socket.write('250 queued\r\n');
        }
      } else if (text.startsWith('DATA')) {
        data = '';
        socket.write('354 go\r\n');
      } else if (text.startsWith('QUIT')) socket.end('221 bye\r\n');
      else socket.write('250 ok\r\n');
    });
  });
  await new Promise<void>((resolve) => smtp.listen(0, '127.0.0.1', resolve));
});
afterAll(async () => {
  smtp?.close();
  await platform?.stop();
  await rm(temp, { recursive: true, force: true });
});

const person = (changes: object = {}) => ({
  firstName: 'Alex', lastName: 'Example', email: 'alex@example.com', departmentId: accounting, domain: 'example.com',
  status: 'active', notes: '', send: false, ...changes,
});
const add = async (changes: object = {}) => (await admin.call('POST', '/api/printers/users', person(changes))).body as { id: string; username: string };
const pinOf = async (id: string) => (await admin.call('POST', `/api/printers/users/${id}/pin`, { purpose: 'show' })).body.pin as string;

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

/** The CSV inside an exported ZIP. */
async function exported(selection: object) {
  const response = await admin.download('/api/printers/export', selection);
  expect(response.status).toBe(201);
  const folder = await mkdtemp(join(temp, 'zip-'));
  await writeFile(join(folder, 'export.zip'), response.content);
  await extractZip(join(folder, 'export.zip'), join(folder, 'out'));
  return { headers: response.headers, csv: await readFile(join(folder, 'out', 'PinUserImportExportSettings.csv'), 'utf8') };
}

describe('people and their PINs', () => {
  it('is only for administrators', async () => {
    const operator = await platform.account(admin, 'operator', 'operator@example.com');
    expect((await operator.call('GET', '/api/printers/users')).status).toBe(403);
    expect((await operator.call('POST', '/api/printers/export', { all: true, filters: {} })).status).toBe(403);
  });

  it('generates the username and a PIN that no list or table shows', async () => {
    const first = await add();
    const second = await add({ email: 'alex2@example.com' });
    expect([first.username, second.username]).toEqual(['alexexample', 'alexexample2']);
    const pin = await pinOf(first.id);
    expect(pin).toMatch(/^\d{4}$/);

    const list = await admin.call('GET', '/api/printers/users');
    expect(Object.keys(list.body.items[0])).not.toContain('pin');
    const [row] = await sql<Record<string, unknown>>('select * from printer_users where id = $1', [first.id]);
    expect(Object.values(row!)).not.toContain(pin);
    const [secret] = await sql<{ ciphertext: string }>('select ciphertext from secrets where key = $1', [`printer-pin:${first.id}`]);
    expect(secret!.ciphertext.startsWith('v1:')).toBe(true);
    // The PIN is not a search term.
    expect((await admin.call('GET', `/api/printers/users?q=${pin}`)).body.total).toBe(0);
    expect((await admin.call('GET', '/api/printers/users?q=account')).body.total).toBe(2);

    expect((await admin.call('POST', `/api/printers/users/${first.id}/pin`, { purpose: 'curiosity' })).status).toBe(400);
    const history = (await admin.call('GET', `/api/printers/users/${first.id}`)).body.history as { action: string; detail: object }[];
    expect(history.map((event) => event.action)).toEqual(expect.arrayContaining(['printer.user.created', 'printer.pin.revealed']));
    expect(JSON.stringify(history)).not.toContain(`"${pin}"`);
  });

  it('refuses a repeated email, a formula and a stale edit', async () => {
    expect((await admin.call('POST', '/api/printers/users', person({ email: 'ALEX@example.com' }))).body.error).toBe('email_in_use');
    expect((await admin.call('POST', '/api/printers/users', person({ firstName: '=cmd', email: 'x@example.com' }))).status).toBe(400);
    const { id } = await add({ firstName: 'Robin', email: 'robin@example.com' });
    // `send` belongs to creating only and is ignored by an edit.
    const values = person({ firstName: 'Robin', email: 'robin@example.com', notes: 'moved' });
    expect((await admin.call('PUT', `/api/printers/users/${id}`, { ...values, version: 1 })).status).toBe(200);
    expect((await admin.call('PUT', `/api/printers/users/${id}`, { ...values, version: 1 })).body.error).toBe('edit_conflict');
  });

  it('replaces a PIN on request', async () => {
    const { id } = await add({ firstName: 'Sam', email: 'sam@example.com' });
    const before = await pinOf(id);
    expect((await admin.call('POST', `/api/printers/users/${id}/pin/regenerate`, { send: false })).status).toBe(201);
    expect(await pinOf(id)).not.toBe(before);
  });

  it('keeps deleted people in the trash and forgets the PIN only when purged', async () => {
    const { id } = await add({ firstName: 'Kim', email: 'kim@example.com' });
    await admin.call('DELETE', `/api/printers/users/${id}`);
    expect((await admin.call('GET', '/api/printers/users?q=kim')).body.total).toBe(0);
    await add({ firstName: 'Kim', email: 'kim@example.com' });
    // Someone else has the address now.
    expect((await admin.call('POST', `/api/printers/trash/${id}/restore`)).status).toBe(409);
    await admin.call('DELETE', `/api/printers/trash/${id}`);
    expect(await sql('select 1 from secrets where key = $1', [`printer-pin:${id}`])).toHaveLength(0);
  });

  it('keeps a department while someone belongs to it', async () => {
    expect((await admin.call('DELETE', `/api/printers/departments/${accounting}`)).body.error).toBe('in_use');
    expect((await admin.call('POST', '/api/printers/departments', { name: 'accounting' })).body.error).toBe('already_exists');
  });
});

describe('the HP file', () => {
  it('has the five columns V7 wrote, without inactive people', async () => {
    const { id } = await add({ firstName: 'Casey', lastName: 'Stone, Jr', email: 'casey@example.com' });
    const off = await add({ firstName: 'Off', email: 'off@example.com', status: 'inactive' });
    const file = await exported({ ids: [id, off.id] });
    expect(file.csv).toBe(
      `name,emailaddress,pin,permissionset,networkname\n"Casey Stone, Jr",casey@example.com,${await pinOf(id)},Color Users,example.com\\caseystonejr\n`,
    );
    expect(file.headers['x-skipped-inactive']).toBe('1');
    expect(file.headers['content-disposition']).toMatch(/Export_\d\d-\d\d-\d{4}-\d\d-\d\d-\d\d\.zip/);
    expect((await admin.call('POST', '/api/printers/export', { ids: [off.id] })).body.error).toBe('every_selected_inactive');
  });
});

describe('emailing PINs', () => {
  it('queues once per person, sends the published template from the worker and reports progress', async () => {
    const { id } = await add({ firstName: 'Mail', email: 'mail.me@example.com' });
    expect((await admin.call('POST', '/api/printers/bulk/send', { ids: [id] })).body.error).toBe('mail_not_configured');
    const profile = { host: '127.0.0.1', port: (smtp.address() as { port: number }).port, security: 'none', username: '', from: 'it@example.com', password: '' };
    await admin.call('PUT', '/api/settings/mail', profile);
    await admin.call('POST', '/api/printers/template/publish', { subject: 'Your code', body: 'PIN {{pin_code}} for {{networkname}}' });
    // A draft that is not published is never sent.
    await admin.call('PUT', '/api/printers/template/draft', { subject: 'Draft', body: 'not ready' });

    const first = (await admin.call('POST', '/api/printers/bulk/send', { ids: [id] })).body;
    const again = (await admin.call('POST', '/api/printers/bulk/send', { ids: [id] })).body;
    expect(first).toMatchObject({ queued: 1, inProgress: 0 });
    expect(again).toMatchObject({ queued: 0, inProgress: 1 });

    const worker = await startWorker(platform.config, createLogger('silent'));
    try {
      await expect.poll(async () => (await admin.call('GET', `/api/printers/batches/${first.batchId}`)).body, { timeout: 20_000 })
        .toMatchObject({ total: 1, sent: 1, pending: 0, failed: 0 });
    } finally {
      await worker.stop();
    }
    expect(received).toHaveLength(1);
    expect(received[0]).toContain('Subject: Your code');
    expect(received[0]).toContain(`PIN ${await pinOf(id)} for example.com\\mailexample`);
    expect((await admin.call('GET', `/api/printers/users/${id}`)).body.lastEmailedAt).not.toBeNull();
  });

  it('draws a template with an invented person and says what is wrong with it', () => {
    expect(render({ subject: '{{full_name}}', body: '{{pin_code}} {{unknown}}' }, SAMPLE)).toEqual({ subject: 'Alex Example', body: '•••• ' });
    expect(checkTemplate({ subject: '{{full_name}}', body: '{{ pin }} {{unknown}} {{unknown}}' })).toEqual({ unknown: ['unknown'], withoutPin: false });
    // A PIN in the subject only is not enough, and it would be seen in every list of messages.
    expect(checkTemplate({ subject: '{{pin}}', body: 'Hello' })).toEqual({ unknown: [], withoutPin: true });
  });
});

describe('activity, preview and file import', () => {
  it('lists everything that was done, newest first, and finds it by person', async () => {
    const { id } = await add({ firstName: 'Zoe', email: 'zoe.activity@example.com' });
    await pinOf(id);
    await admin.download('/api/printers/export', { ids: [id] });
    const read = async (query = '') => (await admin.call('GET', `/api/printers/activity${query}`)).body as { total: number; items: { action: string; people: string[]; count: number; detail: object }[] };
    expect((await read()).items[0]).toMatchObject({ action: 'printer.users.exported', count: 1, people: ['Zoe Example'], detail: { skippedInactive: 0 } });
    expect(JSON.stringify(await read())).not.toContain('userIds');
    expect((await read('?q=zoe')).items.map((row) => row.action)).toEqual(['printer.users.exported', 'printer.pin.revealed', 'printer.user.created']);
    expect((await read('?q=zoe&kind=pin')).total).toBe(1);
    expect((await read('?kind=email')).items.every((row) => row.action === 'printer.pin.emailed')).toBe(true);
    expect((await read('?q=nobody-like-this')).total).toBe(0);
    // However many people share a name, nobody's history is left out.
    await sql(`with people as (insert into printer_users (org_id, first_name, last_name, email, department_id, domain, username, pin_hash, status, created_by, updated_by, deleted_at)
        select org_id, 'Many', 'Namesake', 'namesake' || n || '@example.com', department_id, domain, 'namesake' || n, 'namesake' || n, 'active', 'test', 'test', now() from printer_users, generate_series(1, 600) n where id = $1 returning org_id, id)
      insert into audit_events (org_id, actor, action, target, request_id) select org_id, 'test', 'printer.pin.revealed', id, 'test' from people`, [id]);
    expect((await read('?q=namesake')).total).toBe(600);
    expect((await read('?q=admin@example.com&page=999')).items).toEqual([]);
  });

  it('previews the chosen people with their own data and the PIN hidden', async () => {
    const { id } = await add({ firstName: 'Preview', email: 'preview.me@example.com' });
    await admin.call('POST', '/api/printers/template/publish', { subject: 'Hi {{first_name}}', body: 'PIN {{pin_code}} user {{networkname}}' });
    const items = (await admin.call('POST', '/api/printers/bulk/preview', { ids: [id] })).body as { name: string; email: string; subject: string; body: string }[];
    expect(items).toEqual([{ id, name: 'Preview Example', email: 'preview.me@example.com', subject: 'Hi Preview', body: 'PIN •••• user example.com\\previewexample' }]);
    expect((await admin.call('POST', '/api/printers/bulk/preview', { ids: [] })).status).toBeGreaterThanOrEqual(400);
  });

  it('imports a CSV, a JSON and a ZIP, keeping the PIN and saying why a row was left out', async () => {
    const csv = [
      'name,emailaddress,pin,networkname,department',
      'Cara Csv,cara@example.com,47119,example.com\\cara,Accounting',
      'No Pin,nopin@example.com,,example.com\\nopin,Accounting',
      'Bad Pin,badpin@example.com,12,example.com\\badpin,Accounting',
      'Cara Again,cara@example.com,47120,example.com\\cara2,Accounting',
      'Same Pin,samepin@example.com,47119,example.com\\samepin,Accounting',
      'No Dept,nodept@example.com,47131,example.com\\nodept,',
    ].join('\n');
    const result = (await admin.upload('/api/printers/import?domain=example.com', 'people.csv', Buffer.from(csv))).body;
    expect(result).toMatchObject({ kind: 'csv', rows: 6, created: 1 });
    expect(result.refused.map((row: { row: number; reason: string }) => [row.row, row.reason])).toEqual([
      [2, 'missing_pin'], [3, 'invalid_pin'], [4, 'email_in_use'], [5, 'pin_in_use'], [6, 'missing_department'],
    ]);
    const cara = ((await admin.call('GET', '/api/printers/users?q=cara')).body.items as { id: string; username: string; domain: string }[])[0]!;
    expect(cara).toMatchObject({ username: 'cara', domain: 'example.com' });
    expect(await pinOf(cara.id)).toBe('47119');

    const json = JSON.stringify({ 'example.com': { jane: { name: 'Jane Json', pin: '5521', department: 'Accounting', email: 'jane@example.com' } } });
    expect((await admin.upload('/api/printers/import', 'people.json', Buffer.from(json))).body).toMatchObject({ kind: 'json', created: 1 });

    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    zip.file('notes.txt', 'ignore me');
    zip.file('PinUserImportExportSettings.csv', 'name,emailaddress,pin,networkname,department\nZed Zip,zed@example.com,6631,example.com\\zed,Accounting\n');
    const archive = await zip.generateAsync({ type: 'nodebuffer' });
    expect((await admin.upload('/api/printers/import', 'legacy.zip', archive)).body).toMatchObject({ created: 1 });
  });

  it('refuses a file it cannot use', async () => {
    expect((await admin.upload('/api/printers/import', 'people.xlsx', Buffer.from('x'))).body.error).toBe('unsupported_file');
    expect((await admin.upload('/api/printers/import', 'people.json', Buffer.from('{oops'))).body.error).toBe('invalid_json');
    expect((await admin.upload('/api/printers/import', 'empty.csv', Buffer.from('name,pin\n'))).body.error).toBe('no_rows');
    expect((await admin.upload('/api/printers/import', 'bad.zip', Buffer.from('not a zip'))).body.error).toBe('invalid_zip');
  });
});

describe('what is left to do', () => {
  const now = async () => (await admin.call('GET', '/api/printers/now')).body as { printers: { items: { id: string }[]; total: number }; person: { items: { id: string; mail: string | null; mailError: string }[]; total: number }; people: number };
  const left = async (id: string) => { const { printers, person } = await now(); return [printers.items.some((user) => user.id === id) && 'printers', person.items.some((user) => user.id === id) && 'person'].filter(Boolean); };
  const mark = (id: string, what: string) => admin.call('POST', '/api/printers/bulk/mark', { selection: { ids: [id] }, what });

  it('asks for the printers and the person until each is done, and again when it changes', async () => {
    const { id } = await add({ firstName: 'Left', email: 'left@example.com' });
    expect(await left(id)).toEqual(['printers', 'person']);
    await admin.download('/api/printers/export', { ids: [id] });
    expect(await left(id)).toEqual(['person']);
    expect((await mark(id, 'person')).body).toEqual({ marked: 1 });
    expect((await mark(id, 'person')).body).toEqual({ marked: 0 });
    expect(await left(id)).toEqual([]);
    // Notes are not in the file; the name is.
    const save = async (changes: object) => admin.call('PUT', `/api/printers/users/${id}`, { ...person({ firstName: 'Left', email: 'left@example.com' }), send: undefined, version: (await admin.call('GET', `/api/printers/users/${id}`)).body.version, ...changes });
    expect((await save({ notes: 'Second floor' })).status).toBe(200);
    expect(await left(id)).toEqual([]);
    expect((await save({ lastName: 'Renamed' })).status).toBe(200);
    expect(await left(id)).toEqual(['printers']);
    await mark(id, 'printers');
    await admin.call('POST', `/api/printers/users/${id}/pin/regenerate`, { send: false });
    expect(await left(id)).toEqual(['printers', 'person']);
    expect((await admin.call('GET', '/api/printers/users?q=left&pending=printers')).body.total).toBe(1);
    await save({ status: 'inactive', lastName: 'Renamed' });
    expect(await left(id)).toEqual([]);
  });

  it('asks for the printers again when what is in every row changes', async () => {
    const { id } = await add({ firstName: 'Permission', email: 'permission@example.com' });
    await mark(id, 'printers');
    const settings = (await admin.call('GET', '/api/printers/settings')).body as { permissionSet: string };
    expect((await admin.call('PUT', '/api/printers/settings', settings)).status).toBe(200);
    expect(await left(id)).toEqual(['person']);
    await admin.call('PUT', '/api/printers/settings', { ...settings, permissionSet: 'Colour allowed' });
    expect(await left(id)).toEqual(['printers', 'person']);
    await admin.call('PUT', '/api/printers/settings', settings);
  });

  it('counts once who is in both lists', async () => {
    const read = async () => (await admin.call('GET', '/api/printers/now')).body as { left: number };
    const before = (await read()).left;
    const { id } = await add({ firstName: 'Both', email: 'both@example.com' });
    expect((await read()).left).toBe(before + 1);
    await mark(id, 'printers');
    expect((await read()).left).toBe(before + 1);
    await mark(id, 'person');
    expect((await read()).left).toBe(before);
  });

  it('makes the same file again when its people no longer match what they were chosen by', async () => {
    const { id } = await add({ firstName: 'Repeat', email: 'repeat@example.com' });
    const wanted = { all: true, filters: { q: 'repeat@', pending: 'printers' } };
    const first = await exported(wanted);
    expect((await admin.call('POST', '/api/printers/export', wanted)).body.error).toBe('nothing_selected');
    // Somebody new who matches is not part of it.
    await add({ firstName: 'Later', email: 'later.repeat@example.com' });
    const again = await exported({ again: first.headers['x-request-id'] });
    expect(again.csv).toBe(first.csv);
    // And the second file can be asked for again too.
    expect((await exported({ again: again.headers['x-request-id'] })).csv).toContain('repeat@example.com');
    expect((await admin.call('POST', '/api/printers/export', { again: id })).body.error).toBe('nothing_selected');
  });

  it('says why an email failed until the person has the PIN', async () => {
    const { id } = await add({ firstName: 'Bounce', email: 'bounce@example.com' });
    const queued = (await admin.call('POST', '/api/printers/bulk/send', { ids: [id] })).body as { batchId: string };
    const row = async () => (await now()).person.items.find((user) => user.id === id);
    expect(await row()).toMatchObject({ mail: 'sending' });
    // The service stopped in the middle of it.
    await sql("update printer_sends set status = 'sending', started_at = now() - interval '11 minutes' where batch_id = $1", [queued.batchId]);
    expect(await row()).toMatchObject({ mail: 'failed', mailError: 'interrupted' });
    await sql("update printer_sends set status = 'failed', error = '550 no such mailbox' where batch_id = $1", [queued.batchId]);
    expect(await row()).toMatchObject({ mail: 'failed', mailError: '550 no such mailbox' });
    // It was about the earlier PIN.
    await admin.call('POST', `/api/printers/users/${id}/pin/regenerate`, { send: false });
    expect(await row()).toMatchObject({ mail: null, mailError: '' });
  });

  it('creates without an email when there is no mail server, and the person stays to be told', async () => {
    const [kept] = await sql<{ value: object }>("select value from settings where key = 'smtp'");
    await sql("delete from settings where key = 'smtp'");
    expect((await admin.call('GET', '/api/printers/config')).body).toMatchObject({ mail: false });
    const made = (await admin.call('POST', '/api/printers/users', person({ firstName: 'Quiet', email: 'quiet@example.com', send: true }))).body;
    expect(made.email).toBeNull();
    expect(await left(made.id)).toEqual(['printers', 'person']);
    expect(kept).toBeDefined();
  });

  it('asks nothing for people of a file who already use their PIN', async () => {
    const csv = (name: string, pin: string) => Buffer.from(`name,emailaddress,pin,networkname,department\n${name} File,${name}@example.com,${pin},example.com\\${name},Accounting\n`);
    await admin.upload('/api/printers/import?known=1', 'a.csv', csv('knows', '90871'));
    await admin.upload('/api/printers/import', 'b.csv', csv('learns', '90872'));
    const id = async (q: string) => (await admin.call('GET', `/api/printers/users?q=${q}`)).body.items[0].id as string;
    expect(await left(await id('knows'))).toEqual([]);
    expect(await left(await id('learns'))).toEqual(['printers', 'person']);
  });
});

describe('mail errors shown to people', () => {
  it('shows one short line and hides what names a credential', async () => {
    const { safeError } = await import('@modules/printer-pins/job');
    expect(safeError(new Error('550 mailbox\nunavailable'))).toBe('550 mailbox unavailable');
    expect(safeError(new Error('535 bad password for user'))).toBe('The mail server refused the message (details hidden)');
    expect(safeError(new Error('x'.repeat(500)))).toHaveLength(240);
  });
});

describe('import from V7', () => {
  let folder: string;
  let database: ReturnType<typeof connect>;
  let secrets: SecretStore;
  let orgId: string;

  const columns = 'id, first_name, last_name, email, department, domain, username, pin_code, status';
  function v7(statement: string) {
    const db = new DatabaseSync(join(folder, 'printer-hp-pin-code', 'database.db'));
    try {
      db.exec(statement);
    } finally {
      db.close();
    }
  }

  beforeAll(async () => {
    database = connect(platform.config.DATABASE_URL);
    secrets = new SecretStore(database.db, platform.config.APP_MASTER_KEY);
    [{ id: orgId }] = (await database.db.select().from(organizations)) as [{ id: string }];
    folder = await mkdtemp(join(temp, 'v7-'));
    await mkdir(join(folder, 'printer-hp-pin-code'));
    v7(`create table module_settings (id integer primary key, default_domain text, permission_set text, pin_length integer);
      create table email_templates (id integer primary key, subject_template text, body_template text);
      create table printer_hp_users (id integer primary key, first_name text, last_name text, email text, department text, domain text,
        username text, pin_code text, status text, notes text, created_at text default current_timestamp,
        updated_at text default current_timestamp, last_emailed_at text, last_exported_at text, created_by text, updated_by text);
      insert into module_settings values (1, 'example.org', 'Mono Users', 5);
      insert into email_templates values (1, 'V7 subject', 'Line one\\nPIN {{pin}}');
      insert into printer_hp_users (${columns}, created_at) values
        (1, 'Old', 'Timer', 'old.timer@example.org', 'Sales', 'example.org', 'oldtimer', '00042', 'active', '2024-03-01 10:00:00'),
        (2, 'Solo', '', 'solo@example.org', 'Sales', 'example.org', 'solo', 'AB12', 'inactive', '2024-03-02 10:00:00');`);
  });
  afterAll(() => database?.close());

  const run = (apply: boolean) => v7Import.run({ db: database.db, orgId, secrets, folder, apply });
  const find = async (q: string) => (await admin.call('GET', `/api/printers/users?q=${q}`)).body.items[0];

  it('reports without writing, then keeps PIN, username and domain exactly', async () => {
    expect((await run(false)).counts).toMatchObject({
      'users in V7': 2, 'to import (new)': 2, inactive: 1, 'PIN with other characters than digits': 1,
      'PIN of another length than configured': 1, 'without last name': 1, 'repeated email addresses': 0,
    });
    expect(await find('oldtimer')).toBeUndefined();
    const before = received.length;

    expect((await run(true)).counts['PIN, username and domain verified identical']).toBe(2);
    const old = await find('oldtimer');
    expect(old).toMatchObject({ username: 'oldtimer', domain: 'example.org', department: 'Sales', createdAt: '2024-03-01T10:00:00.000Z' });
    expect(await pinOf(old.id)).toBe('00042');
    expect((await exported({ ids: [old.id] })).csv.split('\n')[1]).toBe('Old Timer,old.timer@example.org,00042,Mono Users,example.org\\oldtimer');
    expect((await admin.call('GET', '/api/printers/template')).body.published).toEqual({ subject: 'V7 subject', body: 'Line one\nPIN {{pin}}' });
    expect(received).toHaveLength(before);
  });

  it('follows V7 on a second run, except for what was changed here', async () => {
    const solo = await find('solo');
    await admin.call('POST', `/api/printers/users/${solo.id}/pin/regenerate`, { send: false });
    v7(`delete from printer_hp_users where id = 1;
      insert into printer_hp_users (${columns}) values (3, 'New', 'Hire', 'new.hire@example.org', 'Sales', 'example.org', 'newhire', '12345', 'active');`);
    expect((await run(true)).counts).toMatchObject({
      'to import (new)': 1, 'kept because edited here': 1, 'no longer in V7, moved to the trash': 1,
    });
    expect(await find('oldtimer')).toBeUndefined();
    expect(await pinOf(solo.id)).not.toBe('AB12');
  });

  it('asks for the printers again when V7 changed what is in the file, and for the person only with another PIN', async () => {
    const id = (await find('newhire')).id as string;
    const done = async () => { const { loadedAt, toldAt } = (await admin.call('GET', `/api/printers/users/${id}`)).body; return [loadedAt !== null, toldAt !== null]; };
    const again = async (changes: string) => { v7(`update printer_hp_users set ${changes} where id = 3`); await run(true); return done(); };
    await admin.download('/api/printers/export', { ids: [id] });
    await admin.call('POST', '/api/printers/bulk/mark', { selection: { ids: [id] }, what: 'person' });
    expect(await again("notes = 'First floor'")).toEqual([true, true]);
    expect(await again("last_name = 'Hired'")).toEqual([false, true]);
    expect(await again("last_exported_at = '2026-01-02 10:00:00', last_emailed_at = '2026-01-02 10:00:00'")).toEqual([true, true]);
    // The dates of V7 are the ones already known, so they are about the earlier data.
    expect(await again("last_name = 'Hire'")).toEqual([false, true]);
    expect(await again("notes = 'Second floor'")).toEqual([false, true]);
    expect(await again("pin_code = '54321'")).toEqual([false, false]);
    expect(await again("last_exported_at = '2026-01-03 10:00:00', last_emailed_at = '2026-01-03 10:00:00'")).toEqual([true, true]);
  });

  it('filters by domain whatever case V7 wrote it in', async () => {
    const hire = await find('newhire');
    await sql("update printer_users set domain = 'Example.ORG' where id = $1", [hire.id]);
    const list = await admin.call('GET', '/api/printers/users?domain=Example.ORG&q=newhire');
    expect(list.body.total).toBe(1);
    await sql("update printer_users set domain = 'example.org' where id = $1", [hire.id]);
  });

  it('gives concurrent first uses of a company secret the same value', async () => {
    let made = 0;
    const values = await Promise.all([1, 2, 3].map(() => secrets.getOrCreate(orgId, 'test:once', () => String((made += 1)))));
    expect(new Set(values).size).toBe(1);
  });

  it('reads an extracted V7 backup', async () => {
    const backup = await mkdtemp(join(temp, 'backup-'));
    await copyFile(join(folder, 'printer-hp-pin-code', 'database.db'), join(backup, 'printer-hp-pin-code.db'));
    const report = await v7Import.run({ db: database.db, orgId, secrets, folder: backup, apply: false });
    expect(report.counts['users in V7']).toBeGreaterThan(0);
  });

  it('reads a copy of a database whose last changes are still in its write-ahead log', async () => {
    const copy = await mkdtemp(join(temp, 'wal-'));
    await mkdir(join(copy, 'printer-hp-pin-code'));
    const source = join(folder, 'printer-hp-pin-code', 'database.db');
    const target = join(copy, 'printer-hp-pin-code', 'database.db');
    // V7 runs in WAL mode; while it is open, new rows are only in the -wal file.
    const writer = new DatabaseSync(source);
    try {
      writer.exec(`pragma journal_mode = wal; pragma wal_autocheckpoint = 0;
        insert into printer_hp_users (${columns}) values (9, 'Late', 'Row', 'late.row@example.org', 'Sales', 'example.org', 'laterow', '90909', 'active');`);
      await copyFile(source, target);
      await copyFile(`${source}-wal`, `${target}-wal`);
      const report = await v7Import.run({ db: database.db, orgId, secrets, folder: copy, apply: false });
      expect(report.counts['users in V7']).toBe(3);
    } finally {
      writer.exec('delete from printer_hp_users where id = 9; pragma journal_mode = delete;');
      writer.close();
    }
  });

  it('stops on repeated email addresses instead of dropping someone', async () => {
    v7(`insert into printer_hp_users (${columns}) values (4, 'Twin', 'Hire', 'NEW.HIRE@example.org', 'Sales', 'example.org', 'twinhire', '55555', 'active');`);
    expect((await run(false)).counts['repeated email addresses']).toBe(1);
    await expect(run(true)).rejects.toThrow('new.hire@example.org');
  });
});
