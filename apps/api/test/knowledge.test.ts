import { daily } from '@modules/knowledge-base/daily';
import { v7Import } from '@modules/knowledge-base/import';
import { connect, organizations } from '@platform/db';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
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
let operator: Client;
let viewer: Client;
let database: ReturnType<typeof connect>;
let orgId: string;
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('test image')]);

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  viewer = await platform.account(admin, 'viewer', 'viewer@example.com');
  database = connect(platform.config.DATABASE_URL);
  [{ id: orgId }] = (await database.db.select().from(organizations)) as [{ id: string }];
});
afterAll(async () => {
  await database?.close();
  await platform?.stop();
});

const article = (changes: object = {}) => ({
  title: 'Reset a printer', problem: 'The queue is stuck.', solution: 'Restart the **spooler** service.', notes: '', tags: ['print'],
  categoryId: null, systemId: null, severity: 'Medium', status: 'published', reviewMonths: null, files: [], ...changes,
});
const create = async (changes: object = {}) => (await admin.call('POST', '/api/knowledge/articles', article(changes))).body.id as string;
const found = async (who: Client, query: string) =>
  ((await who.call('GET', `/api/knowledge/articles?${query}`)).body.items as { title: string }[]).map((item) => item.title);

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

describe('drafts and publishing', () => {
  it('lets an operator draft and only a publisher put it in front of readers', async () => {
    expect((await operator.call('POST', '/api/knowledge/articles', article())).status).toBe(403);
    const draft = await operator.call('POST', '/api/knowledge/articles', article({ title: 'Draft about scanners', status: 'draft' }));
    expect(draft.status).toBe(201);
    expect(await found(viewer, 'q=scanners')).toEqual([]);
    expect((await viewer.call('GET', `/api/knowledge/articles/${draft.body.id}`)).status).toBe(404);
    expect((await viewer.call('POST', '/api/knowledge/articles', article({ status: 'draft' }))).status).toBe(403);

    await admin.call('PUT', `/api/knowledge/articles/${draft.body.id}`, article({ title: 'About scanners', version: 1 }));
    expect(await found(viewer, 'q=scanners')).toEqual(['About scanners']);
    // Once published, the operator can no longer change or remove it.
    expect((await operator.call('PUT', `/api/knowledge/articles/${draft.body.id}`, article({ status: 'draft', version: 2 }))).status).toBe(403);
    expect((await operator.call('DELETE', `/api/knowledge/articles/${draft.body.id}`)).status).toBe(403);
  });

  it('takes an article from its writer to who publishes, and says what is left', async () => {
    const pending = async (who: Client) => (await who.call('GET', '/api/knowledge/pending')).body as Record<string, number | boolean>;
    const state = (who: Client, id: string, to: string, version: number) => who.call('POST', `/api/knowledge/articles/${id}/state`, { to, version });
    const before = await pending(admin);
    const id = (await operator.call('POST', '/api/knowledge/articles', article({ title: 'Badge reader', status: 'draft' }))).body.id as string;
    expect(await pending(operator)).toMatchObject({ drafts: Number(before.drafts) + 1, ready: before.ready, publishes: false });
    expect(await found(operator, 'pending=drafts')).toContain('Badge reader');

    expect((await state(operator, id, 'published', 1)).status).toBe(403);
    expect((await state(operator, id, 'ready', 1)).status).toBe(201);
    expect(await found(admin, 'pending=ready')).toEqual(['Badge reader']);
    expect(await found(admin, 'pending=drafts')).not.toContain('Badge reader');
    expect((await pending(admin)).ready).toBe(Number(before.ready) + 1);
    expect((await viewer.call('GET', '/api/knowledge/pending')).status).toBe(403);
    // Who only reads cannot learn about drafts through the filter either.
    expect(await found(viewer, 'pending=ready')).not.toContain('Badge reader');

    // It is published as it was read, not as somebody saved it a moment ago.
    await operator.call('PUT', `/api/knowledge/articles/${id}`, article({ title: 'Badge reader', solution: 'Changed.', status: 'draft', ready: true, version: 2 }));
    expect((await state(admin, id, 'published', 2)).body.error).toBe('edit_conflict');
    expect((await state(admin, id, 'published', 3)).status).toBe(201);
    expect((await viewer.call('GET', `/api/knowledge/articles/${id}`)).body).toMatchObject({ status: 'published', ready: false, solution: 'Changed.', updatedBy: 'operator@example.com' });
    // Publishing changes no text, so it leaves no version; the operator can no longer touch it.
    expect((await admin.call('GET', `/api/knowledge/articles/${id}/versions`)).body).toHaveLength(1);
    expect((await state(operator, id, 'draft', 4)).status).toBe(403);

    expect((await state(admin, id, 'draft', 4)).status).toBe(201);
    expect((await viewer.call('GET', `/api/knowledge/articles/${id}`)).status).toBe(404);
    // An editor that was open while it was published does not undo it.
    expect((await admin.call('PUT', `/api/knowledge/articles/${id}`, article({ version: 4 }))).body.error).toBe('edit_conflict');
    const template = await create({ title: 'Outage template', status: 'template' });
    expect((await state(admin, template, 'published', 1)).body.error).toBe('is_template');
    const events = await sql<{ action: string }>('select action from audit_events where target = $1 order by id', [id]);
    expect(events.map((event) => event.action)).toEqual(['kb.article.created', 'kb.article.ready', 'kb.article.updated', 'kb.article.published', 'kb.article.unpublished']);
  });
});

describe('search and filters', () => {
  it('finds words spread across fields, forgives a typo and ignores accents', async () => {
    await create();
    await create({ title: 'Impresión en recepción',problem: 'La cola no avanza', solution: 'Reiniciar el servicio', tags: ['cola'] });
    await create({ title: 'VPN fails at home', problem: 'Certificate expired', solution: 'Renew it', tags: ['vpn'], severity: 'Critical' });
    expect(await found(admin, 'q=printer+spooler')).toContain('Reset a printer');
    expect(await found(admin, 'q=impresion+servicio')).toEqual(['Impresión en recepción']);
    expect(await found(admin, 'q=certificte')).toEqual(['VPN fails at home']);
    expect(await found(admin, 'q=certificate+impresion')).toEqual([]);
    // The line that says what it is about has the words without their marks.
    await create({ title: 'Marks', problem: 'It is **stuck**.', solution: '| Code | Meaning |\n|---|:---:|\n| 1 | Paper |', tags: [] });
    expect((await admin.call('GET', '/api/knowledge/articles?q=marks')).body.items[0].snippet).toBe('It is stuck. Code Meaning 1 Paper');
    // Pattern characters are searched as typed.
    expect(await found(admin, 'q=%25')).toEqual([]);
    expect(await found(admin, 'severity=Critical')).toEqual(['VPN fails at home']);
    expect(await found(admin, 'tag=VPN')).toEqual(['VPN fails at home']);
  });

  it('filters by a category and its subcategories, from a managed list', async () => {
    expect((await operator.call('POST', '/api/knowledge/terms', { kind: 'category', name: 'Hardware', parentId: null })).status).toBe(403);
    const hardware = (await admin.call('POST', '/api/knowledge/terms', { kind: 'category', name: 'Hardware', parentId: null })).body.id;
    const printers = (await admin.call('POST', '/api/knowledge/terms', { kind: 'category', name: 'Printers', parentId: hardware })).body.id;
    expect((await admin.call('POST', '/api/knowledge/terms', { kind: 'category', name: 'hardware', parentId: null })).status).toBe(409);
    expect((await admin.call('POST', '/api/knowledge/terms', { kind: 'category', name: 'Deeper', parentId: printers })).status).toBe(400);
    await create({ title: 'Paper jam', categoryId: printers });
    expect(await found(admin, `category=${hardware}`)).toEqual(['Paper jam']);
    // The count is of what each person can see.
    await create({ title: 'Paper jam draft', categoryId: printers, status: 'draft' });
    const uses = async (who: Client) => ((await who.call('GET', '/api/knowledge/terms')).body as { id: string; articles: number }[]).find((term) => term.id === printers)!.articles;
    expect([await uses(admin), await uses(viewer)]).toEqual([2, 1]);
    expect((await admin.call('POST', '/api/knowledge/articles', article({ systemId: hardware }))).body.error).toBe('unknown_system');
  });
});

describe('templates', () => {
  it('are all offered to start an article, and page by page in the library', async () => {
    await sql(`insert into kb_articles (org_id, title, status, author, updated_by, search_title, search_text)
      select $1, 'Many ' || n, 'template', 'admin@example.com', 'admin@example.com', 'many ' || n, 'many ' || n from generate_series(1, 25) n`, [orgId]);
    const read = async (query: string) => { const { items, total } = (await admin.call('GET', `/api/knowledge/articles?status=template&q=many${query}`)).body as { items: unknown[]; total: number }; return [items.length, total]; };
    expect([await read('&all=1'), await read(''), await read('&page=1')]).toEqual([[25, 25], [20, 25], [5, 25]]);
    await sql("delete from kb_articles where title like 'Many %'");
  });
});

describe('versions and trash', () => {
  it('refuses to save over a newer change and can go back', async () => {
    const id = await create({ title: 'First title' });
    expect((await admin.call('PUT', `/api/knowledge/articles/${id}`, article({ title: 'Second title', version: 1 }))).body.version).toBe(2);
    const stale = await admin.call('PUT', `/api/knowledge/articles/${id}`, article({ title: 'Stale', version: 1 }));
    expect(stale.body).toMatchObject({ error: 'edit_conflict', version: 2 });
    await admin.call('PUT', `/api/knowledge/articles/${id}`, article({ title: 'Third title', version: 1, overwrite: true }));

    const history = (await admin.call('GET', `/api/knowledge/articles/${id}/versions`)).body as { version: number; title: string }[];
    expect(history.map((row) => row.title)).toEqual(['Second title', 'First title']);
    // It can be read before going back to it.
    expect((await admin.call('GET', `/api/knowledge/articles/${id}/versions/1`)).body).toMatchObject({ title: 'First title', problem: 'The queue is stuck.', savedBy: 'admin@example.com' });
    expect((await viewer.call('GET', `/api/knowledge/articles/${id}/versions/1`)).status).toBe(403);
    expect((await admin.call('GET', `/api/knowledge/articles/${id}/versions/9`)).status).toBe(404);
    await admin.call('POST', `/api/knowledge/articles/${id}/versions/1/restore`);
    expect((await admin.call('GET', `/api/knowledge/articles/${id}`)).body).toMatchObject({ title: 'First title', version: 4 });
  });

  it('keeps a deleted article until someone removes it for good', async () => {
    const id = await create({ title: 'Short lived' });
    await admin.call('DELETE', `/api/knowledge/articles/${id}`);
    expect((await admin.call('GET', `/api/knowledge/articles/${id}`)).status).toBe(404);
    expect((await admin.call('GET', '/api/knowledge/trash')).body[0]).toMatchObject({ id, deletedBy: 'admin@example.com' });
    await admin.call('POST', `/api/knowledge/trash/${id}/restore`);
    expect((await admin.call('GET', `/api/knowledge/articles/${id}`)).status).toBe(200);
    expect((await admin.call('DELETE', `/api/knowledge/trash/${id}`)).status).toBe(404);
    await admin.call('DELETE', `/api/knowledge/articles/${id}`);
    expect((await admin.call('DELETE', `/api/knowledge/trash/${id}`)).status).toBe(200);
  });
});

describe('files', () => {
  it('accepts only known types whose content matches, and stores a content once', async () => {
    expect((await admin.upload('/api/knowledge/files', 'tool.exe', Buffer.from('MZ'))).body.error).toBe('file_type_not_allowed');
    expect((await admin.upload('/api/knowledge/files', 'page.html', Buffer.from('<script>'))).body.error).toBe('file_type_not_allowed');
    expect((await admin.upload('/api/knowledge/files', 'photo.png', Buffer.from('not a png'))).body.error).toBe('file_content_mismatch');
    const first = await admin.upload('/api/knowledge/files', 'photo.png', PNG);
    const again = await admin.upload('/api/knowledge/files', 'copy.png', PNG);
    expect(first.status).toBe(201);
    expect(again.body.fileId).toBe(first.body.fileId);
    expect((await viewer.upload('/api/knowledge/files', 'photo.png', PNG)).status).toBe(403);
    expect((await admin.upload('/api/knowledge/files', 'big.log', Buffer.alloc(26 * 1024 * 1024))).status).toBe(413);
  });

  it('stops uploads past the company quota, which only an administrator changes', async () => {
    expect((await admin.call('GET', '/api/knowledge/files/quota')).body).toMatchObject({ quotaMb: 2048 });
    expect((await operator.call('PUT', '/api/knowledge/files/quota', { quotaMb: 1 })).status).toBe(403);
    expect((await admin.call('PUT', '/api/knowledge/files/quota', { quotaMb: 0 })).body.error).toBe('invalid_quota');
    expect((await admin.call('PUT', '/api/knowledge/files/quota', { quotaMb: 1 })).body.quotaMb).toBe(1);
    expect((await admin.upload('/api/knowledge/files', 'quota.log', Buffer.alloc(2 * 1024 * 1024, 'a'))).body.error).toBe('storage_quota_exceeded');
    await admin.call('PUT', '/api/knowledge/files/quota', { quotaMb: 2048 });
    expect((await admin.upload('/api/knowledge/files', 'quota.log', Buffer.alloc(2 * 1024 * 1024, 'a'))).status).toBe(201);
  });

  it('shows a reader only the files of articles they can read', async () => {
    const log = (await admin.upload('/api/knowledge/files', 'trace.log', Buffer.from('line 1'))).body.fileId as string;
    const url = `/api/knowledge/files/${log}`;
    expect((await viewer.download(url)).status).toBe(404);
    const id = await create({ title: 'With a log', files: [{ fileId: log, name: 'Server trace.log' }] });
    const download = await viewer.download(url);
    expect(download.content.toString()).toBe('line 1');
    expect(download.headers['content-disposition']).toContain('attachment');
    expect(download.headers['x-content-type-options']).toBe('nosniff');
    expect((await admin.call('DELETE', url)).body.error).toBe('in_use');
    expect((await admin.call('GET', '/api/knowledge/files?q=trace')).body.items[0].usedBy).toEqual([{ id, title: 'With a log' }]);
  });

  it('counts a file shown inside the text, and cleans up only what nothing uses', async () => {
    const image = (await admin.upload('/api/knowledge/files', 'inline.png', Buffer.concat([PNG, Buffer.from('2')]))).body.fileId as string;
    const unused = (await admin.upload('/api/knowledge/files', 'forgotten.txt', Buffer.from('draft'))).body.fileId as string;
    const id = await create({ title: 'With a picture', solution: `![step](/api/knowledge/files/${image})` });
    const read = (await viewer.call('GET', `/api/knowledge/articles/${id}`)).body;
    expect(read.files).toMatchObject([{ fileId: image, attached: false }]);
    expect((await viewer.download(`/api/knowledge/files/${image}`)).headers['content-disposition']).toContain('inline');

    // The picture is removed from the text: the earlier version still needs it.
    await admin.call('PUT', `/api/knowledge/articles/${id}`, article({ title: 'With a picture', version: 1 }));
    await sql("update kb_files set uploaded_at = now() - interval '8 days'");
    await daily.run({ db: database.db, orgId, sendMail: async () => true });
    const left = (await sql<{ id: string }>('select id from kb_files')).map((row) => row.id);
    expect(left).toContain(image);
    expect(left).not.toContain(unused);

    // Nobody can delete it by hand either, or restoring that version would break.
    expect((await admin.call('GET', '/api/knowledge/files?q=inline')).body.items[0]).toMatchObject({ usedBy: [], inHistory: true });
    expect((await admin.call('DELETE', `/api/knowledge/files/${image}`)).body.error).toBe('in_use');
  });

  it('says how many files there are and gives them page by page', async () => {
    await sql(`insert into kb_files (org_id, sha256, name, mime, size, content, uploaded_by)
      select $1, 'paged' || n, 'paged ' || n || '.txt', 'text/plain', 1, 'x', 'admin@example.com' from generate_series(1, 60) n`, [orgId]);
    const read = async (page: number) => (await admin.call('GET', `/api/knowledge/files?q=paged&page=${page}`)).body as { total: number; items: { id: string }[] };
    const pages = [await read(0), await read(1), await read(2)];
    expect(pages.map((page) => [page.total, page.items.length])).toEqual([[60, 50], [60, 10], [60, 0]]);
    expect(new Set(pages.flatMap((page) => page.items.map((item) => item.id))).size).toBe(60);
    await sql("delete from kb_files where sha256 like 'paged%'");
  });

  it('cleans up only the files of the company it runs for', async () => {
    const [other] = await sql<{ id: string }>("insert into organizations (name) values ('Other Co') returning id");
    const [file] = await sql<{ id: string }>(
      `insert into kb_files (org_id, sha256, name, mime, size, content, uploaded_by, uploaded_at)
       values ($1, 'x', 'theirs.txt', 'text/plain', 1, 'x', 'them@example.com', now() - interval '8 days') returning id`,
      [other!.id],
    );
    await daily.run({ db: database.db, orgId, sendMail: async () => true });
    expect(await sql('select 1 from kb_files where id = $1', [file!.id])).toHaveLength(1);
    await sql('delete from organizations where id = $1', [other!.id]);
  });
});

describe('review and feedback', () => {
  it('marks an article for review when due, mails whoever can publish once, and clears it', async () => {
    const id = await create({ title: 'Yearly check', reviewMonths: 12 });
    expect((await admin.call('GET', `/api/knowledge/articles/${id}`)).body.needsReview).toBe(false);
    await sql('update kb_articles set review_due = current_date - 1 where id = $1', [id]);
    expect(await found(admin, 'review=due')).toEqual(['Yearly check']);

    const sent: { to: string; text: string }[] = [];
    const run = (works: boolean) => daily.run({ db: database.db, orgId, sendMail: async (message) => works && sent.push(message) > 0 });
    await run(false);
    await run(true);
    await run(true);
    expect(sent).toEqual([expect.objectContaining({ to: 'admin@example.com', text: expect.stringContaining('Yearly check') })]);

    expect((await operator.call('POST', `/api/knowledge/articles/${id}/reviewed`)).status).toBe(403);
    await admin.call('POST', `/api/knowledge/articles/${id}/reviewed`);
    expect((await admin.call('GET', `/api/knowledge/articles/${id}`)).body.needsReview).toBe(false);
  });

  it('takes to who publishes what did not help, until it is corrected or reviewed', async () => {
    const id = await create({ title: 'Old steps' });
    const waiting = () => found(admin, 'pending=unhelpful');
    const vote = (useful: boolean) => viewer.call('PUT', `/api/knowledge/articles/${id}/feedback`, { useful });
    await vote(true);
    expect(await waiting()).toEqual([]);
    await vote(false);
    expect(await waiting()).toEqual(['Old steps']);
    expect((await admin.call('GET', '/api/knowledge/pending')).body.unhelpful).toBe(1);
    // It is not for an operator to solve, because they cannot change what is published.
    expect((await operator.call('GET', '/api/knowledge/pending')).body.unhelpful).toBe(0);

    await admin.call('PUT', `/api/knowledge/articles/${id}`, article({ title: 'Old steps', solution: 'New steps.', version: 1 }));
    expect(await waiting()).toEqual([]);
    await vote(false);
    expect((await admin.call('GET', `/api/knowledge/articles/${id}`)).body.useful).toMatchObject({ no: 1, complaints: 1 });
    await admin.call('POST', `/api/knowledge/articles/${id}/reviewed`);
    expect((await admin.call('GET', `/api/knowledge/articles/${id}`)).body.useful).toMatchObject({ no: 1, complaints: 0 });
    expect(await waiting()).toEqual([]);
  });

  it("follows the company's day and language, and who publishes through a group gets the email", async () => {
    const lead = await platform.account(admin, 'operator', 'lead@example.com');
    expect((await lead.call('GET', '/api/knowledge/config')).body).toEqual({ zone: 'UTC' });
    const [group] = await sql<{ id: string }>("insert into groups (org_id, name) values ($1, 'Publishers') returning id", [orgId]);
    await sql("insert into group_permissions (group_id, permission) values ($1, 'kb.publish')", [group!.id]);
    await sql("insert into group_members (group_id, user_id) select $1, id from users where email = 'lead@example.com'", [group!.id]);
    const id = await create({ title: 'Of the lead' });
    // The furthest zones are never on the same day.
    const dayIn = (timeZone: string) => new Date().toLocaleDateString('sv-SE', { timeZone });
    await sql("update kb_articles set review_due = $2, updated_by = 'lead@example.com' where id = $1", [id, dayIn('Pacific/Kiritimati')]);
    const sent: { to: string; subject: string }[] = [];
    const run = async (zone: string) => {
      await sql("update organizations set timezone = $2, locale = 'es' where id = $1", [orgId, zone]);
      await daily.run({ db: database.db, orgId, sendMail: async (message) => sent.push(message) > 0 });
    };
    await run('Pacific/Pago_Pago');
    expect(sent).toEqual([]);
    await run('Pacific/Kiritimati');
    expect(sent).toEqual([expect.objectContaining({ to: 'lead@example.com', subject: 'Artículos de la base de conocimiento por revisar' })]);
    await sql("update organizations set timezone = 'UTC', locale = 'en' where id = $1", [orgId]);
    await admin.call('DELETE', `/api/knowledge/articles/${id}`);
  });

  it('counts views and one opinion per reader', async () => {
    const id = await create({ title: 'Popular' });
    await viewer.call('GET', `/api/knowledge/articles/${id}`);
    expect((await viewer.call('GET', `/api/knowledge/articles/${id}`)).body.views).toBe(0);
    await viewer.call('POST', `/api/knowledge/articles/${id}/view`);
    await viewer.call('PUT', `/api/knowledge/articles/${id}/feedback`, { useful: false });
    await viewer.call('PUT', `/api/knowledge/articles/${id}/feedback`, { useful: true });
    expect((await viewer.call('GET', `/api/knowledge/articles/${id}`)).body).toMatchObject({ views: 1, useful: { yes: 1, no: 0, mine: true } });
    expect((await found(admin, 'sort=views'))[0]).toBe('Popular');
  });
});

describe('import from V7', () => {
  const V7_ID = '0b8f6a52-1c1e-4a0e-9d7a-2f4a7f6f1a11';
  let folder: string;

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'v7-'));
    await mkdir(join(folder, 'data'), { recursive: true });
    await mkdir(join(folder, 'uploads', 'kb'), { recursive: true });
    await writeFile(join(folder, 'uploads', 'kb', '1700000000000-abc.txt'), 'attached notes');
    await writeFile(join(folder, 'uploads', 'kb', 'orphan.txt'), 'nobody uses this');
    // What an installation started from; V7 stopped reading it.
    await writeFile(join(folder, 'data', 'kb.json'), JSON.stringify([{ id: 'stale', title: 'Stale seed' }]));
    writeV7(join(folder, 'data', 'app.sqlite3'), [
      {
        id: V7_ID, title: 'R&amp;D &lt;server&gt; restart', tags: ['server', 'server'], problem: 'Down', solution: 'Restart', content: 'Notes',
        category: 'Servers', subcategory: 'Linux', system: 'Intranet', severity: 'high', priority: 'Urgent', owner: 'Pat Example',
        reviewStatus: 'Expired', lastReviewedAt: Date.UTC(2025, 0, 15), createdAt: Date.UTC(2024, 4, 1), updatedAt: Date.UTC(2024, 5, 1),
        attachments: [{ name: '1700000000000-abc.txt', originalName: 'notes.txt' }, { name: 'gone.pdf', originalName: 'gone.pdf' }],
      },
      { id: 'legacy-2', title: 'Literal &amp; stays', titleFormat: 'text', problem: 'p', createdAt: Date.UTC(2024, 1, 1) },
    ]);
  });
  /** V7's database as V7 leaves it: in WAL mode, with the articles in its key-value table. */
  function writeV7(path: string, list: object[]) {
    const v7 = new DatabaseSync(path);
    v7.exec('pragma journal_mode = wal; create table kv_json (k text primary key, v text not null, updated_at integer not null)');
    v7.prepare('insert into kv_json values (?, ?, 0)').run('kb', JSON.stringify(list));
    v7.close();
  }
  afterAll(() => rm(folder, { recursive: true, force: true }));

  const run = (apply: boolean) => v7Import.run({ db: database.db, orgId, folder, apply });

  it('reports without writing, then imports keeping ids, dates and authors', async () => {
    const before = await sql('select id from kb_articles');
    const trial = await run(false);
    expect(trial.counts).toMatchObject({
      'articles in V7': 2, 'to import (new)': 2, 'titles decoded': 1, 'files referenced': 2, 'files referenced but missing': 1,
      'files on disk that no article uses (not imported)': 1, 'article files expected': 1, 'articles with a priority (not imported)': 1,
    });
    expect(trial.notes).toEqual(expect.arrayContaining(['Missing file: gone.pdf', 'Priority "Urgent": 1']));
    expect(await sql('select id from kb_articles')).toHaveLength(before.length);

    const applied = await run(true);
    expect(applied.counts).toMatchObject({ 'articles written, counted here': 2, 'article files, counted here': 1 });
    const imported = (await admin.call('GET', `/api/knowledge/articles/${V7_ID}`)).body;
    expect(imported).toMatchObject({
      title: 'R&D <server> restart', notes: 'Notes', tags: ['server'], severity: 'High', status: 'published', author: 'Pat Example',
      createdAt: '2024-05-01T00:00:00.000Z', updatedAt: '2024-06-01T00:00:00.000Z', reviewedOn: '2025-01-15', needsReview: true,
      files: [{ name: 'notes.txt', attached: true }],
    });
    expect(await found(admin, 'q=literal')).toEqual(['Literal &amp; stays']);
    const terms = (await admin.call('GET', '/api/knowledge/terms')).body as { id: string; name: string; parentId: string | null }[];
    const linux = terms.find((term) => term.id === imported.categoryId)!;
    expect(linux.name).toBe('Linux');
    expect(terms.find((term) => term.id === linux.parentId)!.name).toBe('Servers');
  });

  it('refreshes on a second run but never overwrites an article edited here', async () => {
    await admin.call('PUT', `/api/knowledge/articles/${V7_ID}`, article({ title: 'Edited in the new platform', version: 1 }));
    const again = await run(true);
    expect(again.counts).toMatchObject({ 'to import (new)': 0, 'to import (refresh)': 1, 'kept because edited here': 1 });
    expect((await admin.call('GET', `/api/knowledge/articles/${V7_ID}`)).body.title).toBe('Edited in the new platform');
  });

  it('keeps a review made here', async () => {
    await run(true);
    const [row] = await sql<{ id: string }>("select id from kb_articles where title = 'Literal &amp; stays'");
    await admin.call('POST', `/api/knowledge/articles/${row!.id}/reviewed`);
    expect((await run(true)).counts).toMatchObject({ 'kept because edited here': 2 });
    expect((await admin.call('GET', `/api/knowledge/articles/${row!.id}`)).body.reviewedOn).toBe(new Date().toLocaleDateString('sv-SE'));
  });

  it('reads an extracted V7 backup', async () => {
    const backup = await mkdtemp(join(tmpdir(), 'v7-backup-'));
    writeV7(join(backup, 'main-app.sqlite'), [{ id: 'from-backup', title: 'In the backup' }]);
    const report = await v7Import.run({ db: database.db, orgId, folder: backup, apply: false });
    expect(report.counts['articles in V7']).toBe(1);
    await rm(backup, { recursive: true, force: true });
  });

  it('refuses a folder that is not a V7 installation', async () => {
    await expect(v7Import.run({ db: database.db, orgId, folder: join(folder, 'uploads'), apply: true })).rejects.toThrow('extracted V7 backup');
  });
});
