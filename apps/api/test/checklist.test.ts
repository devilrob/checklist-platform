import { deliver, job } from '@modules/checklist/job';
import { v7Import } from '@modules/checklist/import';
import { daily, frequent } from '@modules/checklist/tasks';
import { SecretStore, type TaskContext } from '@platform/core';
import { connect, organizations } from '@platform/db';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;
type Mail = Parameters<TaskContext['sendMail']>[0];

const TOKEN = 'test-librenms-token';
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('not really a picture')]);
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

/** What the fake LibreNMS answers; tests change it. */
const lnms = { devices: [] as object[] };

let platform: Platform;
let admin: Client;
let operator: Client;
let other: Client;
let viewer: Client;
let server: Server;
let address: string;
let context: TaskContext;
let database: ReturnType<typeof connect>;
let orgId: string;
const sent: Mail[] = [];
let mailWorks = true;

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
  server = createServer((request, response) => {
    const path = request.url!.split('?')[0]!;
    if (request.headers['x-auth-token'] !== TOKEN) return void response.writeHead(401).end();
    const body = path === '/api/v0/devices' ? { devices: lnms.devices } : path === '/api/v0/devicegroups' ? { groups: [] } : null;
    response.writeHead(body ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(body ?? {}));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  address = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  other = await platform.account(admin, 'operator', 'other@example.com');
  viewer = await platform.account(admin, 'viewer', 'viewer@example.com');

  database = connect(platform.config.DATABASE_URL);
  [{ id: orgId }] = (await database.db.select().from(organizations)) as [{ id: string }];
  context = {
    db: database.db, orgId, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY),
    sendMail: async (message) => {
      if (!mailWorks) throw new Error('The mail server refused the message');
      sent.push(message);
      return true;
    },
  };
});

afterAll(async () => {
  database.close();
  await platform.stop();
  server.close();
});

const rowOf = (label: string, changes: object = {}) => ({ label, minutes: 5, link: '', kind: 'manual', required: false, ...changes });
const template = (changes: object = {}) => ({
  name: 'Morning', days: [], dueTime: null, graceMinutes: 60, active: true,
  rows: [rowOf('Backups', { required: true }), rowOf('Printers'), rowOf('Switches', { kind: 'source', source: 'network' })], ...changes,
});
const create = async (changes: object = {}) => (await admin.call('POST', '/api/checklist/templates', template(changes))).body;
const send = (client: Client, made: { id: string; version: number; rows: { id: string }[] }, answers: object[], extra: object = {}) =>
  client.call('POST', '/api/checklist/submissions', {
    id: crypto.randomUUID(), templateId: made.id, version: made.version, fileIds: [],
    answers: answers.map((answer, index) => ({ rowId: made.rows[index]!.id, status: null, note: '', ...answer })), ...extra,
  });
const detail = async (id: string) => (await admin.call('GET', `/api/checklist/submissions/${id}`)).body;

describe('permissions', () => {
  it('lets everyone read, operators send and only administrators change templates', async () => {
    expect((await viewer.call('GET', '/api/checklist/templates')).status).toBe(200);
    expect((await viewer.call('GET', '/api/checklist/submissions')).status).toBe(200);
    expect((await viewer.call('POST', '/api/checklist/templates', template())).status).toBe(403);
    expect((await operator.call('POST', '/api/checklist/templates', template())).status).toBe(403);
    expect((await operator.call('GET', '/api/checklist/settings')).status).toBe(403);
    const made = await create();
    expect((await viewer.call('PUT', `/api/checklist/templates/${made.id}/draft`, { version: 1, answers: [], fileIds: [] })).status).toBe(403);
    expect((await send(viewer, made, [{}, {}, {}])).status).toBe(403);
    expect((await viewer.upload('/api/checklist/files', 'a.png', PNG)).status).toBe(403);
  });
});

describe('templates', () => {
  it('makes a new version only when the rows change', async () => {
    const made = await create({ name: 'Versions' });
    expect(made.version).toBe(1);
    const renamed = (await admin.call('PUT', `/api/checklist/templates/${made.id}`, { ...template({ name: 'Versions renamed', days: [1, 2, 3] }), rows: made.rows })).body;
    expect(renamed).toMatchObject({ version: 1, name: 'Versions renamed', days: [1, 2, 3] });
    const changed = (await admin.call('PUT', `/api/checklist/templates/${made.id}`, { ...template(), rows: [...made.rows.slice().reverse(), rowOf('New one')] })).body;
    expect(changed.version).toBe(2);
    // Rows keep their ids when they are moved or renamed.
    expect(changed.rows.map((row: { id: string }) => row.id).slice(0, 3)).toEqual(made.rows.map((row: { id: string }) => row.id).reverse());
    expect((await admin.call('GET', `/api/checklist/templates/${made.id}/versions`)).body).toHaveLength(2);
    expect((await admin.call('GET', `/api/checklist/templates/${made.id}/versions/1`)).body.rows).toEqual(made.rows);
  });

  it('deletes one for good, and keeps what was sent with it', async () => {
    const made = await create({ name: 'Old round', rows: [rowOf('Doors'), rowOf('Lights')] });
    const id = (await send(operator, made, [{ status: 'ok' }, { status: 'ok' }])).body.id;
    await operator.call('PUT', `/api/checklist/templates/${made.id}/draft`, { version: 1, answers: [], fileIds: [] });
    expect((await operator.call('DELETE', `/api/checklist/templates/${made.id}`)).status).toBe(403);
    expect((await admin.call('DELETE', `/api/checklist/templates/${made.id}`)).status).toBe(200);
    expect((await admin.call('DELETE', `/api/checklist/templates/${made.id}`)).status).toBe(404);
    expect((await admin.call('GET', '/api/checklist/templates')).body.some((entry: { id: string }) => entry.id === made.id)).toBe(false);
    expect((await admin.call('GET', '/api/checklist/today')).body.items.some((entry: { id: string }) => entry.id === made.id)).toBe(false);
    expect(await detail(id)).toMatchObject({ templateName: 'Old round', answers: [{ label: 'Doors', status: 'ok' }, { label: 'Lights' }] });
    expect((await admin.call('GET', '/api/checklist/submissions?q=old+round')).body.items.map((item: { id: string }) => item.id)).toEqual([id]);
  });

  it('refuses a source that does not exist and repeated row ids', async () => {
    expect((await admin.call('POST', '/api/checklist/templates', template({ rows: [rowOf('x', { kind: 'source', source: 'nope' })] }))).body.error).toBe('unknown_source');
    const id = crypto.randomUUID();
    expect((await admin.call('POST', '/api/checklist/templates', template({ rows: [rowOf('a', { id }), rowOf('b', { id })] }))).status).toBe(400);
    expect((await admin.call('POST', '/api/checklist/templates', template({ rows: [rowOf('a', { kind: 'source' })] }))).status).toBe(400);
    expect((await admin.call('POST', '/api/checklist/templates', template({ rows: [rowOf('a', { link: 'javascript:alert(1)' })] }))).status).toBe(400);
  });
});

describe('drafts and evidence files', () => {
  it('keeps a draft per person and forgets files that no longer exist', async () => {
    const made = await create({ name: 'Drafts' });
    const file = (await operator.upload('/api/checklist/files', 'photo.png', PNG)).body;
    const answers = [{ rowId: made.rows[0].id, status: 'ok', note: 'fine' }];
    await operator.call('PUT', `/api/checklist/templates/${made.id}/draft`, { version: 1, answers, fileIds: [file.id, crypto.randomUUID()] });
    const draft = (await operator.call('GET', `/api/checklist/templates/${made.id}/draft`)).body;
    expect(draft).toMatchObject({ version: 1, answers, files: [{ id: file.id, name: 'photo.png' }] });
    expect((await other.call('GET', `/api/checklist/templates/${made.id}/draft`)).body).toBeNull();
    await operator.call('DELETE', `/api/checklist/templates/${made.id}/draft`);
    expect((await operator.call('GET', `/api/checklist/templates/${made.id}/draft`)).body).toBeNull();
  });

  it('accepts files by their content, not their name, and belongs to who uploaded it', async () => {
    expect((await operator.upload('/api/checklist/files', 'tool.exe', PNG)).body.error).toBe('file_type_not_allowed');
    expect((await operator.upload('/api/checklist/files', 'fake.png', Buffer.from('plain text'))).body.error).toBe('file_content_mismatch');
    // Phone photos and saved web pages are accepted by what they are.
    const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(8)]);
    expect((await operator.upload('/api/checklist/files', 'photo.heic', heic)).status).toBe(201);
    expect((await operator.upload('/api/checklist/files', 'fake.heic', Buffer.from('plain text'))).body.error).toBe('file_content_mismatch');
    expect((await operator.upload('/api/checklist/files', 'page.mhtml', Buffer.from('MIME-Version: 1.0\r\n'))).status).toBe(201);
    const file = (await operator.upload('/api/checklist/files', 'mine.png', PNG)).body;
    expect((await operator.download(`/api/checklist/files/${file.id}`)).status).toBe(200);
    expect((await other.download(`/api/checklist/files/${file.id}`)).status).toBe(404);
    expect((await other.call('DELETE', `/api/checklist/files/${file.id}`)).status).toBe(404);
    expect((await operator.call('DELETE', `/api/checklist/files/${file.id}`)).status).toBe(200);
  });

  it('limits what one person can leave waiting', async () => {
    for (let index = 0; index < 30; index += 1) expect((await other.upload('/api/checklist/files', `f${index}.txt`, Buffer.from('x'))).status).toBe(201);
    expect((await other.upload('/api/checklist/files', 'one-more.txt', Buffer.from('x'))).body.error).toBe('quota_exceeded');
    await sql("delete from checklist_files where uploaded_by = 'other@example.com'");
  });
});

describe('sending', () => {
  it('takes who signs from the session and keeps the answers', async () => {
    const made = await create({ name: 'Sign', rows: [rowOf('Backups', { required: true }), rowOf('Printers')] });
    const result = await send(operator, made, [{ status: 'ok', note: 'all green' }, { status: 'fail', note: 'jam' }], { responsible: 'Someone else', subject: 'Other' });
    expect(result.body).toMatchObject({ replay: false });
    const saved = await detail(result.body.id);
    expect(saved).toMatchObject({
      responsible: 'operator', submittedBy: 'operator@example.com', templateName: 'Sign', templateVersion: 1, localDate: today(),
      counts: { ok: 1, fail: 1, na: 0, unanswered: 0 }, reportStatus: 'pending', emailStatus: 'pending', imported: false,
    });
    expect(saved.answers[1]).toMatchObject({ label: 'Printers', status: 'fail', note: 'jam' });
  });

  it('refuses what is missing and says which row', async () => {
    const made = await create({ name: 'Rules', rows: [rowOf('Backups', { required: true }), rowOf('Printers')] });
    const unanswered = await send(operator, made, [{}, { status: 'ok' }]);
    expect(unanswered.body).toMatchObject({ error: 'row_unanswered', rowId: made.rows[0].id });
    expect((await send(operator, made, [{ status: 'fail' }, {}])).body.error).toBe('note_required');
    const empty = await create({ name: 'Optional', rows: [rowOf('A'), rowOf('B')] });
    expect((await send(operator, empty, [{}, {}])).body.error).toBe('checklist_empty');
    expect((await send(operator, empty, [{ status: 'na' }, {}])).status).toBe(201);
    expect((await send(operator, { ...made, version: 9 }, [{}, {}])).body.error).toBe('template_changed');
    expect((await operator.call('POST', '/api/checklist/submissions', { id: crypto.randomUUID(), templateId: made.id, version: 1, fileIds: [], answers: [{ rowId: crypto.randomUUID(), status: 'ok', note: '' }] })).body.error).toBe('invalid_answers');
    const off = await create({ name: 'Off', active: false });
    expect((await send(operator, off, [{}, {}, {}])).body.error).toBe('template_inactive');
  });

  it('finds the first send again when the same one arrives twice, and refuses a different one with its id', async () => {
    const made = await create({ name: 'Twice', rows: [rowOf('A')] });
    const id = crypto.randomUUID();
    const once = await send(operator, made, [{ status: 'ok' }], { id });
    const again = await send(operator, made, [{ status: 'ok' }], { id });
    expect(again.body).toEqual({ id, replay: true });
    expect(once.status).toBe(201);
    expect((await send(operator, made, [{ status: 'na' }], { id })).body.error).toBe('submission_id_used');
    expect(await sql('select 1 from checklist_submissions where id = $1', [id])).toHaveLength(1);
    // Two at once leave one record too.
    const both = crypto.randomUUID();
    const results = await Promise.all([send(operator, made, [{ status: 'ok' }], { id: both }), send(operator, made, [{ status: 'ok' }], { id: both })]);
    expect(results.every((result) => result.body.id === both)).toBe(true);
    expect(await sql('select 1 from checklist_submissions where id = $1', [both])).toHaveLength(1);
  });

  it('still finds a send whose answer was lost after the template changed or was switched off', async () => {
    const made = await create({ name: 'Lost answer', rows: [rowOf('A')] });
    const id = crypto.randomUUID();
    await send(operator, made, [{ status: 'ok' }], { id });
    await admin.call('PUT', `/api/checklist/templates/${made.id}`, { ...template({ name: 'Lost answer' }), rows: [...made.rows, rowOf('B')] });
    expect((await send(operator, made, [{ status: 'ok' }], { id })).body).toEqual({ id, replay: true });
    await admin.call('PUT', `/api/checklist/templates/${made.id}`, { ...template({ name: 'Lost answer', active: false }), rows: made.rows });
    expect((await send(operator, made, [{ status: 'ok' }], { id })).body.replay).toBe(true);
    expect((await send(operator, made, [{ status: 'ok' }])).body.error).toBe('template_inactive');
    // Also when the checklist was deleted in between; a new send, or another content with that id, is not let through.
    await admin.call('DELETE', `/api/checklist/templates/${made.id}`);
    expect((await send(operator, made, [{ status: 'ok' }], { id })).body).toEqual({ id, replay: true });
    expect((await send(operator, made, [{ status: 'fail', note: 'Something else' }], { id })).body.error).toBe('submission_id_used');
    expect((await send(operator, made, [{ status: 'ok' }])).status).toBe(404);
  });

  it('gives one upload to one checklist when two are sent at once', async () => {
    const made = await create({ name: 'Race', rows: [rowOf('A')] });
    const file = (await operator.upload('/api/checklist/files', 'once.png', PNG)).body;
    const results = await Promise.all([send(operator, made, [{ status: 'ok' }], { fileIds: [file.id] }), send(operator, made, [{ status: 'ok' }], { fileIds: [file.id] })]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(await sql('select 1 from checklist_submissions where template_id = $1', [made.id])).toHaveLength(1);
  });

  it('attaches the evidence it was given, and refuses someone else\'s or a missing file', async () => {
    const made = await create({ name: 'Evidence', rows: [rowOf('A')] });
    const mine = (await operator.upload('/api/checklist/files', 'proof.png', PNG)).body;
    const theirs = (await other.upload('/api/checklist/files', 'theirs.png', PNG)).body;
    expect((await send(operator, made, [{ status: 'ok' }], { fileIds: [theirs.id] })).body.error).toBe('evidence_missing');
    expect((await send(operator, made, [{ status: 'ok' }], { fileIds: [crypto.randomUUID()] })).body.error).toBe('evidence_missing');
    const result = await send(operator, made, [{ status: 'ok' }], { fileIds: [mine.id] });
    expect((await detail(result.body.id)).files).toMatchObject([{ id: mine.id, name: 'proof.png' }]);
    // Once used, it cannot be used again or deleted.
    expect((await send(operator, made, [{ status: 'ok' }], { fileIds: [mine.id] })).body.error).toBe('evidence_missing');
    expect((await operator.call('DELETE', `/api/checklist/files/${mine.id}`)).status).toBe(404);
    await other.call('DELETE', `/api/checklist/files/${theirs.id}`);
  });

  it('keeps a draft until the checklist is sent, then drops it', async () => {
    const made = await create({ name: 'Draft gone', rows: [rowOf('A')] });
    await operator.call('PUT', `/api/checklist/templates/${made.id}/draft`, { version: 1, answers: [{ rowId: made.rows[0].id, status: 'ok', note: '' }], fileIds: [] });
    await send(operator, made, [{ status: 'ok' }]);
    expect((await operator.call('GET', `/api/checklist/templates/${made.id}/draft`)).body).toBeNull();
  });
});

describe('sources', () => {
  it('asks for a note when LibreNMS is not connected, and says so in the record', async () => {
    const made = await create({ name: 'Unverified', rows: [rowOf('A'), rowOf('Switches', { kind: 'source', source: 'network', required: true })] });
    expect((await send(operator, made, [{ status: 'ok' }, {}])).body).toMatchObject({ error: 'source_note_required', rowId: made.rows[1].id });
    // An optional source row is recorded as not verified without asking for a note.
    const optional = await create({ name: 'Unverified optional', rows: [rowOf('A'), rowOf('Switches', { kind: 'source', source: 'network' })] });
    expect((await send(operator, optional, [{ status: 'ok' }, {}])).status).toBe(201);
    const result = await send(operator, made, [{ status: 'ok' }, { note: 'Checked the console by hand' }]);
    const saved = await detail(result.body.id);
    expect(saved.evidence.network).toMatchObject({ status: 'unverified', lines: [] });
    expect(saved.evidence.network.summary).toContain('not verified');
  });

  it('shows what a source reads now, before anything is sent', async () => {
    expect((await operator.call('POST', '/api/checklist/evidence/nothing')).status).toBe(404);
    const reading = (await operator.call('POST', '/api/checklist/evidence/network')).body;
    expect(reading).toMatchObject({ status: expect.stringMatching(/ok|attention|unverified/), lines: expect.any(Array) });
    expect((await viewer.call('POST', '/api/checklist/evidence/network')).status).toBe(403);
  });

  it('records what LibreNMS said when it was sent, and keeps it', async () => {
    await admin.call('PUT', '/api/network/connection', { url: address, verifyTls: true, ca: '', token: TOKEN });
    const now = new Date().toISOString();
    const device = (id: number, up: boolean) => ({ device_id: id, hostname: `core-${id}.example.com`, sysName: `core-${id}`, os: 'ios', hardware: 'Cisco switch', status: up, last_polled: now });
    const made = await create({ name: 'Healthy', rows: [rowOf('A'), rowOf('Switches', { kind: 'source', source: 'network' })] });
    lnms.devices = [device(1, true)];
    const healthy = await send(operator, made, [{ status: 'ok' }, {}]);
    expect((await detail(healthy.body.id)).evidence.network).toMatchObject({ status: 'ok', lines: [] });
    // What the application read by itself is an answer: it is never counted as not answered.
    expect((await detail(healthy.body.id)).counts).toEqual({ ok: 2, fail: 0, attention: 0, na: 0, unanswered: 0 });
    await sql('delete from network_checks');
    lnms.devices = [device(1, true), device(2, false)];
    const down = await send(operator, made, [{ status: 'ok' }, {}]);
    const saved = await detail(down.body.id);
    expect(saved.evidence.network).toMatchObject({ status: 'attention', lines: ['core-2: down'] });
    expect(saved.counts).toMatchObject({ ok: 1, attention: 1, unanswered: 0 });
    lnms.devices = [device(1, true)];
    expect((await detail(down.body.id)).evidence.network.status).toBe('attention');
    expect((await admin.call('GET', '/api/checklist/submissions?problems=1')).body.items.map((item: { id: string }) => item.id)).toContain(down.body.id);
    expect((await admin.call('GET', '/api/checklist/submissions?problems=1')).body.items.map((item: { id: string }) => item.id)).not.toContain(healthy.body.id);
  });
});

describe('report and email', () => {
  const settings = (recipients: string[]) => admin.call('PUT', '/api/checklist/settings', { recipients, missedNotice: true, retentionMonths: 24, subjectPrefix: 'Daily report' });

  it('builds the PDF and ZIP and sends one email, once', async () => {
    await settings(['team@example.com']);
    sent.length = 0;
    const made = await create({ name: 'Report', rows: [rowOf('Backups'), rowOf('Printers')] });
    const proof = (await operator.upload('/api/checklist/files', 'proof.png', PNG)).body;
    const id = (await send(operator, made, [{ status: 'ok' }, { status: 'fail', note: 'out of toner' }], { fileIds: [proof.id] })).body.id;
    await job.run(context, { submissionId: id }, 'test');
    await deliver(context, id, 'test');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: 'team@example.com', subject: `Daily report ${today()}` });
    // Only its name: how many times the points were changed says nothing to who reads it.
    expect(sent[0]!.text).toMatch(/^Checklist: Report$/m);
    expect(sent[0]!.text).toContain('1 OK, 1 failed');
    expect(sent[0]!.text).toContain('Printers: FAILED. out of toner');
    const [pdf, zip] = sent[0]!.attachments!;
    expect(pdf!.content.subarray(0, 5).toString()).toBe('%PDF-');
    expect(zip!.content.subarray(0, 2).toString()).toBe('PK');
    expect(zip!.content.includes(Buffer.from('evidence/proof.png'))).toBe(true);
    const saved = await detail(id);
    expect(saved).toMatchObject({ reportStatus: 'ready', emailStatus: 'sent', pdf: true, zip: true });
    const download = await viewer.download(`/api/checklist/submissions/${id}/pdf`);
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toBe('application/pdf');
    expect((await viewer.download(`/api/checklist/submissions/${id}/zip`)).content.subarray(0, 2).toString()).toBe('PK');
    expect((await viewer.download(`/api/checklist/submissions/${id}/exe`)).status).toBe(404);
  });

  it('keeps a failed email visible, and sends it again only when asked', async () => {
    sent.length = 0;
    const made = await create({ name: 'Failing', rows: [rowOf('A')] });
    const id = (await send(operator, made, [{ status: 'ok' }])).body.id;
    mailWorks = false;
    await deliver(context, id, 'test');
    mailWorks = true;
    expect(await detail(id)).toMatchObject({ reportStatus: 'ready', emailStatus: 'failed', emailError: 'The mail server refused the message' });
    // Nothing sends it by itself.
    await deliver(context, id, 'test');
    expect(sent).toHaveLength(0);
    expect((await operator.call('POST', `/api/checklist/submissions/${id}/deliver`, {})).status).toBe(201);
    await deliver(context, id, 'test');
    expect(sent).toHaveLength(1);
    expect((await detail(id)).emailStatus).toBe('sent');
    // A sent one, or one that may have left, needs an explicit "again".
    expect((await operator.call('POST', `/api/checklist/submissions/${id}/deliver`, {})).body.error).toBe('may_have_been_sent');
    expect((await operator.call('POST', `/api/checklist/submissions/${id}/deliver`, { again: true })).status).toBe(201);
    await deliver(context, id, 'test');
    expect(sent).toHaveLength(2);
    expect((await viewer.call('POST', `/api/checklist/submissions/${id}/deliver`, {})).status).toBe(403);
  });

  it('never repeats an email whose sending was cut off', async () => {
    sent.length = 0;
    const made = await create({ name: 'Cut off', rows: [rowOf('A')] });
    const id = (await send(operator, made, [{ status: 'ok' }])).body.id;
    await deliver(context, id, 'test');
    await sql("update checklist_submissions set email_status = 'sending' where id = $1", [id]);
    sent.length = 0;
    await deliver(context, id, 'test');
    await frequent.run(context);
    expect(sent).toHaveLength(0);
    expect((await detail(id)).emailStatus).toBe('sending');
  });

  it('says when there is nobody to send it to, and leaves out a ZIP too big to attach', async () => {
    await settings([]);
    const made = await create({ name: 'Nobody', rows: [rowOf('A')] });
    const id = (await send(operator, made, [{ status: 'ok' }])).body.id;
    sent.length = 0;
    await deliver(context, id, 'test');
    expect(sent).toHaveLength(0);
    expect((await detail(id)).emailStatus).toBe('not_configured');

    await settings(['team@example.com']);
    const big = (await operator.upload('/api/checklist/files', 'big.log', randomBytes(16 * 1024 * 1024))).body;
    const heavy = (await send(operator, made, [{ status: 'ok' }], { fileIds: [big.id] })).body.id;
    await deliver(context, heavy, 'test');
    expect(sent[0]!.attachments).toHaveLength(1);
    expect(sent[0]!.text).toContain('too large to attach');
  });

  it('finishes what the queue left waiting', async () => {
    sent.length = 0;
    const made = await create({ name: 'Left', rows: [rowOf('A')] });
    const id = (await send(operator, made, [{ status: 'ok' }])).body.id;
    await frequent.run(context);
    expect(sent).toHaveLength(0);
    await sql("update checklist_submissions set at = now() - interval '10 minutes' where id = $1", [id]);
    await frequent.run(context);
    expect(sent).toHaveLength(1);
    expect(await detail(id)).toMatchObject({ reportStatus: 'ready', emailStatus: 'sent' });
  });
});

describe('history', () => {
  it('filters, searches and pages', async () => {
    const made = await create({ name: 'Findable', rows: [rowOf('Fire doors'), rowOf('Cooling')] });
    const first = (await send(operator, made, [{ status: 'ok', note: 'looked at the unusual smell' }, {}])).body.id;
    await send(operator, made, [{ status: 'fail', note: 'broken' }, {}]);
    const find = async (query: string) => (await viewer.call('GET', `/api/checklist/submissions?${query}`)).body;
    expect((await find('q=UNUSUAL+smell')).items.map((item: { id: string }) => item.id)).toEqual([first]);
    expect((await find(`template=${made.id}&problems=1`)).total).toBe(1);
    expect((await find(`template=${made.id}&from=${today()}&to=${today()}`)).total).toBe(2);
    expect((await find(`template=${made.id}&to=${daysAgo(1)}`)).total).toBe(0);
    expect((await find('page=999')).items).toEqual([]);
    expect((await viewer.call('GET', `/api/checklist/submissions/${crypto.randomUUID()}`)).status).toBe(404);
  });
});

describe('archiving the history', () => {
  it('hands over a ZIP of the sends up to a day and then deletes them', async () => {
    const made = await create({ name: 'Archivable', rows: [rowOf('Doors')] });
    await send(operator, made, [{ status: 'ok' }]);
    const before = (await admin.call('GET', `/api/checklist/submissions?template=${made.id}`)).body.total;
    expect(before).toBe(1);
    expect((await operator.call('POST', '/api/checklist/history/archive', { before: today(), confirm: true })).status).toBe(403);
    expect((await admin.call('POST', '/api/checklist/history/archive', { before: today() })).status).toBe(400);
    expect((await admin.call('POST', '/api/checklist/history/archive', { before: '2001-01-01', confirm: true })).body.error).toBe('nothing_to_archive');
    const archive = await admin.download('/api/checklist/history/archive', { before: today(), templateId: made.id, confirm: true });
    expect(archive.status).toBe(201);
    expect(archive.headers['x-archived']).toBe('1');
    expect(archive.content.subarray(0, 2).toString()).toBe('PK');
    expect((await admin.call('GET', `/api/checklist/submissions?template=${made.id}`)).body.total).toBe(0);
  });
});

describe('what there is to do today', () => {
  const read = async (client: Client, id: string) => (await client.call('GET', '/api/checklist/today')).body.items.find((item: { id: string }) => item.id === id);

  it('says how each checklist stands, and shows a draft only to whoever wrote it', async () => {
    const weekday = new Date(`${today()}T12:00:00Z`).getUTCDay();
    const due = await create({ name: 'Due today', days: [weekday] });
    const idle = await create({ name: 'Other day', days: [(weekday + 2) % 7] });
    const free = await create({ name: 'When needed' });
    const off = await create({ name: 'Switched off', days: [weekday], active: false });
    expect(await read(operator, due.id)).toMatchObject({ state: 'pending', points: 3, sent: null, draft: null, next: daysAgo(-7) });
    expect(await read(operator, idle.id)).toMatchObject({ state: 'none', next: daysAgo(-2) });
    expect(await read(operator, free.id)).toMatchObject({ state: 'none', next: null });
    expect(await read(operator, off.id)).toBeUndefined();

    // Opening it and answering nothing is not a draft; one answer is. The point the system reads is not counted.
    const save = (answers: object[]) => operator.call('PUT', `/api/checklist/templates/${due.id}/draft`, { version: 1, answers, fileIds: [] });
    await save([{ rowId: due.rows[0].id, status: null, note: '' }]);
    expect((await read(operator, due.id)).draft).toBeNull();
    await save([{ rowId: due.rows[0].id, status: 'ok', note: '' }]);
    expect((await read(operator, due.id)).draft).toEqual({ answered: 1, total: 2 });
    expect((await read(other, due.id)).draft).toBeNull();

    const id = (await send(operator, due, [{ status: 'ok' }, {}, { note: 'Looked at it' }])).body.id;
    expect(await read(viewer, due.id)).toMatchObject({ state: 'submitted', sent: { id }, draft: null });
    // One that was not due counts as sent too, without pretending it was due.
    const extra = (await send(operator, free, [{ status: 'ok' }, {}, { note: 'Looked at it' }])).body.id;
    expect(await read(operator, free.id)).toMatchObject({ state: 'none', sent: { id: extra } });
  });

  it('is late once the time and its margin have passed', async () => {
    const made = await create({ name: 'Early', days: [0, 1, 2, 3, 4, 5, 6], dueTime: '00:00', graceMinutes: 0 });
    // At midnight itself it is not late yet.
    if (new Date().toISOString().slice(11, 16) !== '00:00') expect((await read(operator, made.id)).state).toBe('missed');
  });
});

describe('compliance and notices', () => {
  const stateOf = async (id: string, day: string) => {
    const result = (await viewer.call('GET', `/api/checklist/compliance?month=${day.slice(0, 7)}`)).body;
    return result.templates.find((entry: { id: string }) => entry.id === id).days[day];
  };

  it('marks each due day as sent, missed or not yet, and counts the last 30 days', async () => {
    const made = await create({ name: 'Scheduled', days: [0, 1, 2, 3, 4, 5, 6], dueTime: '23:59', graceMinutes: 0, rows: [rowOf('A')] });
    await sql("update checklist_templates set created_at = now() - interval '40 days' where id = $1", [made.id]);
    for (const age of [1, 2, 4]) {
      await sql(
        `insert into checklist_submissions (id, org_id, template_id, template_name, template_version, submitted_by, responsible, at, local_date, answers, evidence, request_hash, search_text)
         values ($1, $2, $3, 'Scheduled', 1, 'a', 'a', now() - make_interval(days => $4), $5, '[]', '{}', 'h', '')`,
        [crypto.randomUUID(), orgId, made.id, age, daysAgo(age)],
      );
    }
    expect(await stateOf(made.id, daysAgo(1))).toBe('submitted');
    expect(await stateOf(made.id, daysAgo(3))).toBe('missed');
    expect(await stateOf(made.id, today())).toBe('pending');
    expect(await stateOf(made.id, daysAgo(-3))).toBe('none');
    const month = (await viewer.call('GET', '/api/checklist/compliance')).body;
    expect(month.today).toBe(today());
    expect(month.templates.find((entry: { id: string }) => entry.id === made.id)).toMatchObject({ expected: 29, submitted: 3 });
    // A template without days has no schedule to meet.
    expect(month.templates.some((entry: { name: string }) => entry.name === 'Findable')).toBe(false);
  });

  it('tells the recipients once when a due checklist was not sent', async () => {
    await admin.call('PUT', '/api/checklist/settings', { recipients: ['team@example.com'], missedNotice: true, retentionMonths: 24, subjectPrefix: 'Daily report' });
    await sql('update checklist_templates set active = false');
    await create({ name: 'Never sent', days: [0, 1, 2, 3, 4, 5, 6], dueTime: '00:00', graceMinutes: 0, rows: [rowOf('A')] });
    await create({ name: 'Not due yet', days: [0, 1, 2, 3, 4, 5, 6], dueTime: '23:59', graceMinutes: 0, rows: [rowOf('A')] });
    const timely = await create({ name: 'Sent', days: [0, 1, 2, 3, 4, 5, 6], dueTime: '00:00', graceMinutes: 0, rows: [rowOf('A')] });
    await send(operator, timely, [{ status: 'ok' }]);
    sent.length = 0;
    await frequent.run(context);
    await frequent.run(context);
    const notices = sent.filter((mail) => mail.subject.includes('not sent'));
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ to: 'team@example.com', subject: `Daily report: not sent ${today()}` });
    expect(notices[0]!.text).toContain('Never sent');
    expect((await sql('select 1 from audit_events where action = $1', ['checklist.missed'])).length).toBe(1);
    await sql('update checklist_templates set active = false');
  });

  it('forgets old checklists, unused uploads and stale drafts, and keeps the rest', async () => {
    const made = await create({ name: 'Retention', rows: [rowOf('A')] });
    const fresh = (await send(operator, made, [{ status: 'ok' }])).body.id;
    const old = (await send(operator, made, [{ status: 'ok' }])).body.id;
    await sql("update checklist_submissions set at = now() - interval '30 months' where id = $1", [old]);
    await operator.call('PUT', `/api/checklist/templates/${made.id}/draft`, { version: 1, answers: [], fileIds: [] });
    await sql("update checklist_drafts set updated_at = now() - interval '40 days' where template_id = $1", [made.id]);
    const unused = (await operator.upload('/api/checklist/files', 'forgotten.png', PNG)).body.id;
    const recent = (await operator.upload('/api/checklist/files', 'recent.png', PNG)).body.id;
    await sql("update checklist_files set uploaded_at = now() - interval '3 days' where id = $1", [unused]);
    await daily.run(context);
    expect(await sql('select 1 from checklist_submissions where id = $1', [old])).toHaveLength(0);
    expect(await sql('select 1 from checklist_submissions where id = $1', [fresh])).toHaveLength(1);
    expect(await sql('select 1 from checklist_files where id = $1', [unused])).toHaveLength(0);
    expect(await sql('select 1 from checklist_files where id = $1', [recent])).toHaveLength(1);
    expect(await sql('select 1 from checklist_drafts where template_id = $1', [made.id])).toHaveLength(0);
    expect(await sql('select 1 from audit_events where action = $1', ['checklist.retention'])).toHaveLength(1);
  });
});

describe('settings', () => {
  it('validates recipients and keeps them for administrators only', async () => {
    expect((await admin.call('PUT', '/api/checklist/settings', { recipients: ['not an email'], missedNotice: true, retentionMonths: 24, subjectPrefix: 'x' })).status).toBe(400);
    expect((await admin.call('PUT', '/api/checklist/settings', { recipients: [], missedNotice: true, retentionMonths: 1, subjectPrefix: 'x' })).status).toBe(400);
    expect((await operator.call('PUT', '/api/checklist/settings', { recipients: [], missedNotice: true, retentionMonths: 24, subjectPrefix: 'x' })).status).toBe(403);
  });
});

describe('import from V7', () => {
  it('brings the form and the history with their files, once, without sending anything', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'v7-checklist-'));
    await mkdir(join(folder, 'uploads', 'pdfs'), { recursive: true });
    await mkdir(join(folder, 'uploads', 'zips'), { recursive: true });
    await writeFile(join(folder, 'uploads', 'pdfs', 'one.pdf'), '%PDF-1.4 imported');
    await writeFile(join(folder, 'uploads', 'zips', 'one.zip'), 'PK imported');
    await writeFile(join(folder, 'form.json'), JSON.stringify([
      { label: 'Check backups', estimado: 10, link: 'https://example.com/backups', inputType: 'manual' },
      // V7 read this row as the network reading even without a type.
      { label: 'Check all switches and firewall are online', estimado: 10, link: '' },
    ]));
    const stamp = new Date(Date.now() - 5 * 86_400_000).toISOString();
    const v7 = new DatabaseSync(join(folder, 'main-app.sqlite'));
    v7.exec('create table kv_json (k text primary key, v text not null, updated_at integer not null)');
    v7.prepare('insert into kv_json values (?, ?, 0)').run('history', JSON.stringify([
      {
        submissionId: 'exec-1234-abcd', historyType: 'checklist_daily', source: 'checklist', timestamp: stamp, responsible: 'A. Person', submittedBy: 'a.person',
        fieldsSummary: [{ label: 'Check backups', value: 'Done, all green' }, { label: 'Check all switches and firewall are online', value: 'Network OK' }],
        pdfFile: 'pdfs/one.pdf', zipFile: 'zips/one.zip', networkWatchSummary: { overallStatus: 'HEALTHY', capturedAt: stamp, findings: [] },
      },
      { timestamp: stamp, responsible: 'B. Person', fieldsSummary: [{ label: 'Check backups', value: 'Done' }], pdfFile: 'pdfs/missing.pdf' },
      { historyType: 'idf_inspection', source: 'inspect-idf', timestamp: stamp, responsible: 'C. Person', fieldsSummary: [] },
      { historyType: 'checklist_daily', timestamp: '2001-01-01T00:00:00.000Z', responsible: 'D. Person', fieldsSummary: [{ label: 'x', value: 'y' }] },
    ]));
    v7.close();

    const run = (apply: boolean) => v7Import.run({ db: database.db, orgId, secrets: context.secrets, folder, apply });
    const before = sent.length;
    const trial = await run(false);
    expect(trial.counts).toMatchObject({
      'form rows': 2, 'checklists found': 3, 'history entries of other modules left out': 1, 'checklists to import': 2,
      'older than the retention period, left out': 1, 'PDF files found': 1, 'PDF files missing': 1, 'ZIP files found': 1,
    });
    expect(await sql("select 1 from checklist_submissions where imported = true")).toHaveLength(0);

    await run(true);
    const again = await run(true);
    expect(again.counts).toMatchObject({ 'checklists to import': 0, 'checklists already here': 2 });
    const imported = (await admin.call('GET', '/api/checklist/submissions?q=person')).body.items.filter((item: { imported: boolean }) => item.imported);
    expect(imported).toHaveLength(2);
    const full = await detail(imported.find((item: { responsible: string }) => item.responsible === 'A. Person').id);
    expect(full).toMatchObject({ imported: true, pdf: true, zip: true, reportStatus: 'ready', submittedBy: 'a.person' });
    expect(full.answers.map((answer: { kind: string; note: string }) => [answer.kind, answer.note])).toEqual([['manual', 'Done, all green'], ['source', 'Network OK']]);
    expect(full.evidence.network).toMatchObject({ status: 'ok', summary: 'Network OK' });
    expect((await viewer.download(`/api/checklist/submissions/${full.id}/pdf`)).content.toString()).toBe('%PDF-1.4 imported');
    const template = (await admin.call('GET', '/api/checklist/templates')).body.find((entry: { name: string }) => entry.name === 'Daily checklist');
    expect(template).toMatchObject({ days: [], version: 1, rows: [{ label: 'Check backups', kind: 'manual', minutes: 10 }, { kind: 'source', source: 'network' }] });
    // Nothing is emailed and the waiting-work task leaves imported checklists alone.
    await frequent.run(context);
    expect(sent.length).toBe(before);
    await rm(folder, { recursive: true, force: true });
  });
});
