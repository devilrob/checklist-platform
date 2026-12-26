import { v7Import } from '@modules/notifications/import';
import { cleanVisual, joinDocument, splitDocument } from '@modules/notifications/document';
import { deliver } from '@modules/notifications/job';
import { daily, frequent } from '@modules/notifications/tasks';
import { type MailMessage, SecretStore, type TaskContext, writeSetting } from '@platform/core';
import { connect, organizations } from '@platform/db';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;

const BASE = 'https://status.example.com';
const ZONE = 'America/New_York';

let platform: Platform;
let admin: Client;
let operator: Client;
let viewer: Client;
let context: TaskContext;
let database: ReturnType<typeof connect>;
let orgId: string;
const sent: MailMessage[] = [];
/** What the fake mail server does with the next message. */
let mail: 'ok' | 'off' | 'throw' | 'reject-all' | 'reject-some' = 'ok';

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
  database = connect(platform.config.DATABASE_URL);
  [{ id: orgId }] = (await database.db.select().from(organizations)) as [{ id: string }];
  await sql('update organizations set timezone = $1', [ZONE]);
  context = {
    db: database.db, orgId, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY),
    sendMail: async (message) => {
      if (mail === 'off') return false;
      if (mail === 'throw') throw new Error('The mail server refused the message');
      sent.push(message);
      if (mail === 'reject-all') return { accepted: [], rejected: message.to.split(', ') };
      if (mail === 'reject-some') return { accepted: ['team@example.com'], rejected: ['gone@example.com'] };
      return { accepted: message.to.split(', '), rejected: [] };
    },
  };
});

afterAll(async () => {
  database.close();
  await platform.stop();
});

const settings = (changes: object = {}) => admin.call('PUT', '/api/notifications/settings', {
  to: ['team@example.com'], cc: [], bcc: [], replyTo: '', publicBaseUrl: BASE, serviceDeskContact: 'Call the service desk', retentionMonths: 36, ...changes,
});
const outage = (changes: object = {}) => ({ services: 'R&D file share', users: 'Everyone', priority: 'P1', description: 'The share is down.\nWe are on it.', ...changes });
const send = (client: Client, type: string, fields: object, extra: object = {}) =>
  client.call('POST', '/api/notifications/incidents', { id: crypto.randomUUID(), type, fields, ...extra });
const detail = async (id: string) => (await admin.call('GET', `/api/notifications/incidents/${id}`)).body;
const publicOf = async (link: string) => platform.client().call('GET', `/api/notifications/public/${link.split('/').pop()}`);
const run = async (id: string) => {
  const emailIds = (await sql<{ id: string }>("select id from notifications_emails where incident_id = $1 and status = 'pending' order by created_at", [id])).map((row) => row.id);
  for (const emailId of emailIds) await deliver(context, emailId, 'test');
};
const clear = async () => {
  await sql('delete from notifications_incidents');
  await sql('delete from notifications_emails');
  sent.length = 0;
  mail = 'ok';
};

describe('permissions', () => {
  it('lets operators read, only administrators send and nobody else look', async () => {
    expect((await operator.call('GET', '/api/notifications/incidents')).status).toBe(200);
    expect((await operator.call('GET', '/api/notifications/templates')).status).toBe(200);
    expect((await viewer.call('GET', '/api/notifications/incidents')).status).toBe(403);
    expect((await operator.call('PUT', '/api/notifications/settings', {})).status).toBe(403);
    expect((await operator.call('GET', '/api/notifications/settings')).status).toBe(403);
    expect((await send(operator, 'general', { title: 'x', body: 'y' })).status).toBe(403);
    expect((await operator.call('POST', '/api/notifications/incidents/test', { type: 'general', fields: {} })).status).toBe(403);
    expect((await operator.call('POST', '/api/notifications/templates', {})).status).toBe(403);
  });
});

describe('templates', () => {
  it('starts with a plain template per kind of notice and keeps one default each', async () => {
    // Reading never writes: nothing exists until something is saved, sent or asked for.
    expect((await admin.call('GET', '/api/notifications/templates')).body).toEqual([]);
    expect(await sql('select 1 from notifications_templates')).toHaveLength(0);
    expect((await operator.call('POST', '/api/notifications/templates/defaults')).status).toBe(403);
    const list = (await admin.call('POST', '/api/notifications/templates/defaults')).body as { id: string; type: string; isDefault: boolean; html: string; name: string }[];
    expect(list.map((entry) => entry.type).sort()).toEqual(['dlp', 'general', 'maintenance', 'outage']);
    expect(list.every((entry) => entry.isDefault)).toBe(true);
    // Nothing of a company is written into what a new company starts with.
    expect(list.map((entry) => entry.html).join(' ')).not.toMatch(/east|sertifi|logo/i);
  });

  it('refuses a template with a variable nobody fills in or without what the notice is about', async () => {
    const body = { name: 'Mine', type: 'outage', subject: 'Down: {{services}}', html: '<p>{{description}} {{view_live_status}}</p>' };
    expect((await admin.call('POST', '/api/notifications/templates', { ...body, html: '<p>{{description}} {{logo_url}}</p>' })).body).toMatchObject({ error: 'template_invalid', unknown: ['logo_url'] });
    expect((await admin.call('POST', '/api/notifications/templates', { ...body, html: '<p>Nothing here</p>' })).body).toMatchObject({ error: 'template_invalid', missing: ['description'] });
    expect((await admin.call('POST', '/api/notifications/templates', { ...body, subject: '{{sender_email}}' })).body.unknown).toEqual(['sender_email']);
    const saved = (await admin.call('POST', '/api/notifications/templates', { ...body, html: '<p>{{description}}</p><script>alert(1)</script><b onclick="x()">hi</b>' })).body;
    expect(saved).toMatchObject({ isDefault: false, version: 1 });
    expect(saved.html).not.toMatch(/<script|onclick/);
  });

  it('counts versions, switches the default and keeps the one in use', async () => {
    const created = (await admin.call('POST', '/api/notifications/templates', { name: 'Second', type: 'general', subject: '{{title}}', html: '<p>{{body}}</p>' })).body;
    const edited = (await admin.call('PUT', `/api/notifications/templates/${created.id}`, { name: 'Second', type: 'general', subject: 'Hello {{title}}', html: '<p>{{body}}</p>' })).body;
    expect(edited.version).toBe(2);
    expect((await admin.call('PUT', `/api/notifications/templates/${created.id}`, { name: 'Second', type: 'outage', subject: '{{services}}', html: '{{description}}' })).status).toBe(400);
    expect((await admin.call('DELETE', `/api/notifications/templates/${created.id}`)).status).toBe(200);
    const other = (await admin.call('POST', '/api/notifications/templates', { name: 'Third', type: 'general', subject: '{{title}}', html: '<p>{{body}}</p>' })).body;
    await admin.call('POST', `/api/notifications/templates/${other.id}/default`);
    const list = (await admin.call('GET', '/api/notifications/templates')).body as { id: string; type: string; isDefault: boolean }[];
    expect(list.filter((entry) => entry.type === 'general' && entry.isDefault).map((entry) => entry.id)).toEqual([other.id]);
    const old = list.find((entry) => entry.type === 'general' && !entry.isDefault && entry.id !== other.id)!;
    expect((await admin.call('DELETE', `/api/notifications/templates/${other.id}`)).body.error).toBe('default_template');
    const copy = (await admin.call('POST', `/api/notifications/templates/${old.id}/duplicate`)).body;
    expect(copy.name).toMatch(/\(copy\)$/);
    expect((await admin.call('POST', `/api/notifications/templates/${crypto.randomUUID()}/default`)).status).toBe(404);
  });
});

describe('settings', () => {
  it('validates the addresses and the public address, and drops a trailing slash', async () => {
    expect((await settings({ to: ['nope'] })).status).toBe(400);
    expect((await settings({ publicBaseUrl: 'ftp://x' })).status).toBe(400);
    expect((await settings({ retentionMonths: 1 })).status).toBe(400);
    expect((await settings({ publicBaseUrl: `${BASE}/` })).body.publicBaseUrl).toBe(BASE);
    expect((await operator.call('GET', '/api/notifications/config')).body).toMatchObject({ zone: ZONE, defaults: { to: ['team@example.com'] }, publicUrlSet: true });
  });
});

describe('sending', () => {
  it('asks for what is missing before anything is saved', async () => {
    await clear();
    expect((await send(admin, 'outage', outage({ services: '' }))).body).toMatchObject({ error: 'field_required', field: 'services' });
    expect((await send(admin, 'dlp', { sender_email: 'not an email', email_subject: 's' })).body).toMatchObject({ error: 'invalid_field', field: 'sender_email' });
    expect((await send(admin, 'maintenance', { services: 'VPN', description: 'x', starts_at: '2026-12-09T14:00', ends_at: '2026-12-09T13:00' })).body).toMatchObject({ error: 'window_invalid' });
    expect((await send(admin, 'maintenance', { services: 'VPN', description: 'x', starts_at: 'tomorrow', ends_at: '2026-12-09T13:00' })).body).toMatchObject({ error: 'invalid_field', field: 'starts_at' });
    expect((await send(admin, 'outage', outage(), { to: [] })).body.error).toBe('recipients_required');
    await settings({ publicBaseUrl: '' });
    expect((await send(admin, 'outage', outage())).body.error).toBe('public_url_required');
    expect((await send(admin, 'general', { title: 'x', body: 'y' })).status).toBe(201);
    await settings();
    expect(await sql('select 1 from notifications_incidents')).toHaveLength(1);
  });

  it('numbers after a hand-typed number of the same day instead of colliding with it', async () => {
    await clear();
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: ZONE }).replaceAll('-', '');
    expect((await send(admin, 'outage', outage(), { number: `INC-${day}-02` })).status).toBe(201);
    expect((await send(admin, 'outage', outage())).body.number).toBe(`INC-${day}-03`);
  });

  it('previews a template as it is being edited', async () => {
    const view = (await admin.call('POST', '/api/notifications/incidents/preview', { type: 'general', fields: { title: 'T', body: 'B' }, draft: { subject: 'Draft {{title}}', html: '<p>Edited {{body}}</p>' } })).body;
    expect(view.subject).toBe('Draft T');
    expect(view.html).toContain('Edited B');
  });

  it('gives each notice its number, and never reuses one', async () => {
    await clear();
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: ZONE }).replaceAll('-', '');
    const first = (await send(admin, 'outage', outage())).body;
    const second = (await send(admin, 'outage', outage())).body;
    const mine = (await send(admin, 'general', { title: 'x', body: 'y' }, { number: 'CHG-1234' })).body;
    expect([first.number, second.number, mine.number]).toEqual([`INC-${day}-01`, `INC-${day}-02`, 'CHG-1234']);
    expect((await send(admin, 'outage', outage(), { number: 'chg-1234' })).body.error).toBe('number_in_use');
    expect(await sql('select 1 from notifications_incidents')).toHaveLength(3);
  });

  it('finds the first send again when it arrives twice, even at once', async () => {
    await clear();
    const id = crypto.randomUUID();
    const body = { id, type: 'outage', fields: outage() };
    const results = await Promise.all([admin.call('POST', '/api/notifications/incidents', body), admin.call('POST', '/api/notifications/incidents', body)]);
    expect(results.every((result) => result.body.id === id)).toBe(true);
    expect(results.map((result) => result.status).sort()).toEqual([201, 201]);
    expect(await sql('select 1 from notifications_incidents where id = $1', [id])).toHaveLength(1);
    expect(await sql('select 1 from notifications_emails where incident_id = $1', [id])).toHaveLength(1);
    expect((await admin.call('POST', '/api/notifications/incidents', { ...body, fields: outage({ priority: 'P2' }) })).body.error).toBe('submission_id_used');
  });

  it('shows the notice as it will go, and the test goes to the sender only', async () => {
    await clear();
    const view = (await operator.call('POST', '/api/notifications/incidents/preview', { type: 'outage', fields: outage({ description: '' }) })).body;
    expect(view).toMatchObject({ missing: ['description'], to: ['team@example.com'], publicUrlMissing: false });
    expect(view.subject).toContain('R&D file share');
    expect(view.html).toContain('R&amp;D file share');
    const test = (await admin.call('POST', '/api/notifications/incidents/test', { type: 'outage', fields: outage() })).body;
    await deliver(context, test.id, 'test');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: 'admin@example.com' });
    expect(sent[0]!.subject).toMatch(/^\[Test\] /);
    expect((await admin.call('POST', '/api/notifications/incidents/test', { type: 'outage', fields: outage({ description: '' }) })).body.error).toBe('field_required');
  });
});

describe('the email', () => {
  it('escapes text once, keeps the subject plain and carries the live link', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage({ started_at: '2026-12-09T14:00' }))).body;
    await run(id);
    expect(sent).toHaveLength(1);
    const message = sent[0]!;
    expect(message.to).toBe('team@example.com');
    expect(message.subject).toContain('R&D file share');
    expect(message.subject).not.toContain('&amp;');
    expect(message.html).toContain('R&amp;D file share');
    expect(message.html).not.toContain('&amp;amp;');
    expect(message.html).toContain('The share is down.<br>We are on it.');
    // The start was typed on the company's clock (New York) and is shown on it.
    expect(message.html).toContain('Dec 9, 2026, 2:00 PM EST');
    const link = (await detail(id)).link as string;
    expect(link).toMatch(new RegExp(`^${BASE}/status/[0-9a-f]{48}$`));
    expect(message.html).toContain(link);
    expect(message.text).toContain('The share is down.');
    expect(message.text).toContain(`View live status (${link})`);
    expect(message.messageId).toMatch(/^<[0-9a-f-]+@status\.example\.com>$/);
    expect(message.inReplyTo).toBeUndefined();
    expect(await detail(id)).toMatchObject({ email: 'sent' });
  });

  it('stores times as instants of the company clock', async () => {
    await clear();
    const { id } = (await send(admin, 'maintenance', { services: 'VPN', description: 'Patching', starts_at: '2026-12-09T14:00', ends_at: '2026-12-09T16:30' })).body;
    expect((await detail(id)).fields).toMatchObject({ starts_at: '2026-12-09T19:00:00.000Z', ends_at: '2026-12-09T21:30:00.000Z' });
    await run(id);
    expect(sent[0]!.html).toContain('Dec 9, 2026, 2:00 - 4:30 PM EST');
  });

  it('sends once, and keeps a failure, a rejection and a missing mail setup visible', async () => {
    await clear();
    const { id } = (await send(admin, 'general', { title: 'Wi-Fi', body: 'Maintenance tonight' })).body;
    await run(id);
    await run(id);
    const [emailId] = (await sql<{ id: string }>('select id from notifications_emails where incident_id = $1', [id])).map((row) => row.id);
    await deliver(context, emailId!, 'again');
    expect(sent).toHaveLength(1);

    mail = 'throw';
    const failed = (await send(admin, 'general', { title: 'a', body: 'b' })).body.id;
    await run(failed);
    expect(await detail(failed)).toMatchObject({ email: 'failed' });
    expect((await detail(failed)).emails[0]).toMatchObject({ error: 'The mail server refused the message' });

    mail = 'reject-all';
    const nobody = (await send(admin, 'general', { title: 'a', body: 'b' })).body.id;
    await run(nobody);
    expect((await detail(nobody)).emails[0]).toMatchObject({ status: 'failed', rejected: ['team@example.com'] });

    mail = 'reject-some';
    const some = (await send(admin, 'general', { title: 'a', body: 'b' }, { to: ['team@example.com', 'gone@example.com'] })).body.id;
    await run(some);
    expect((await detail(some)).emails[0]).toMatchObject({ status: 'sent', rejected: ['gone@example.com'] });

    mail = 'off';
    const unset = (await send(admin, 'general', { title: 'a', body: 'b' })).body.id;
    await run(unset);
    expect(await detail(unset)).toMatchObject({ email: 'not_configured' });
    mail = 'ok';
  });

  it('never sends again by itself what may already have left', async () => {
    await clear();
    const { id } = (await send(admin, 'general', { title: 'a', body: 'b' }, { sendAt: '2000-01-01T00:00' })).body;
    await sql("update notifications_emails set status = 'sending' where incident_id = $1", [id]);
    await sql("update notifications_emails set created_at = now() - interval '1 hour', due_at = now() - interval '1 hour' where incident_id = $1", [id]);
    await frequent.run(context);
    expect(sent).toHaveLength(0);
    expect((await detail(id)).emails[0].status).toBe('sending');
  });
});

describe('updates', () => {
  it('answers in the same thread, with the latest update and the timeline', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    await run(id);
    const initial = sent[0]!;
    expect((await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'Cause found: a full disk.', visibility: 'public', status: 'identified' })).status).toBe(201);
    await run(id);
    const second = sent[1]!;
    expect(second.subject).toBe(`Re: ${initial.subject}`);
    expect(second.inReplyTo).toBe(initial.messageId);
    expect(second.references).toEqual([initial.messageId]);
    expect(second.html).toContain('Cause found: a full disk.');
    expect(second.html).toContain('Identified');
    expect(await detail(id)).toMatchObject({ status: 'identified' });
    await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'Restarted.', visibility: 'public', status: 'monitoring' });
    await run(id);
    expect(sent[2]!.references).toEqual([initial.messageId, second.messageId]);
    expect(sent[2]!.html).toContain('Cause found: a full disk.');
  });

  it('renders a queued update with the status it recorded, not the later one', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    await run(id);
    const post = (status: string) => admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: `now ${status}`, visibility: 'public', status });
    await post('identified');
    await post('resolved');
    await run(id);
    const first = sent[1]!;
    expect(first.html).toContain('Identified');
    expect(first.html).not.toContain('Resolved');
  });

  it('follows the states: nothing closes before it is resolved, nothing finished changes without saying so', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    const post = (body: object) => admin.call('POST', `/api/notifications/incidents/${id}/updates`, { visibility: 'public', text: 'x', email: false, ...body });
    expect((await post({ status: 'closed' })).body.error).toBe('must_resolve_first');
    expect((await post({ status: 'banana' })).body.error).toBe('invalid_status');
    expect((await post({ status: 'resolved' })).status).toBe(201);
    expect((await post({ status: 'investigating' })).body.error).toBe('reopen_required');
    expect((await post({})).body.error).toBe('reopen_required');
    expect((await post({ status: 'investigating', reopen: true })).status).toBe(201);
    expect((await detail(id)).status).toBe('investigating');
    await post({ status: 'resolved' });
    expect((await post({ status: 'closed' })).status).toBe(201);
  });

  it('keeps internal notes out of the public page and out of the states', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    expect((await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'Vendor says it is the controller', visibility: 'internal', status: 'resolved' })).body.error).toBe('internal_cannot_change_status');
    await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'Vendor says it is the controller', visibility: 'internal' });
    await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'We are still working on it.', visibility: 'public', email: false });
    await run(id);
    const link = (await detail(id)).link as string;
    const page = (await publicOf(link)).body;
    expect(JSON.stringify(page)).not.toContain('Vendor says');
    expect(page.updates.map((entry: { text: string }) => entry.text)).toEqual(['We are still working on it.']);
    expect(sent).toHaveLength(1);
    const one = (await send(admin, 'general', { title: 'x', body: 'y' })).body.id;
    expect((await admin.call('POST', `/api/notifications/incidents/${one}/updates`, { text: 'z', visibility: 'public' })).body.error).toBe('not_live');
    expect((await admin.call('POST', `/api/notifications/incidents/${one}/updates`, { text: 'z', visibility: 'internal' })).status).toBe(201);
  });
});

describe('the public page', () => {
  it('shows what is public, hides who and to whom, and closes with the link', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    const link = (await detail(id)).link as string;
    const client = platform.client();
    const page = await client.call('GET', `/api/notifications/public/${link.split('/').pop()}`);
    expect(page.status).toBe(200);
    expect(page.headers['cache-control']).toBe('no-store');
    expect(page.headers['x-robots-tag']).toBe('noindex');
    expect(page.body).toMatchObject({ organization: 'Example Co', type: 'outage', status: 'investigating', fields: { services: 'R&D file share', description: 'The share is down.\nWe are on it.' } });
    expect(JSON.stringify(page.body)).not.toMatch(/admin@example|team@example|author|createdBy/);
    expect((await client.call('GET', `/api/notifications/public/${'0'.repeat(48)}`)).status).toBe(404);
    expect((await client.call('GET', '/api/notifications/public/short')).status).toBe(404);

    expect((await operator.call('DELETE', `/api/notifications/incidents/${id}/link`)).status).toBe(403);
    expect((await admin.call('DELETE', `/api/notifications/incidents/${id}/link`)).status).toBe(200);
    expect((await publicOf(link)).status).toBe(404);
    expect(await detail(id)).toMatchObject({ link: null, linkRevoked: true });
    const renewed = (await admin.call('POST', `/api/notifications/incidents/${id}/link`)).body.link as string;
    expect(renewed).not.toBe(link);
    expect((await publicOf(renewed)).status).toBe(200);
    expect((await publicOf(link)).status).toBe(404);
  });

  it('gives nothing for a single message, an archived notice or a module that is off', async () => {
    await clear();
    const one = (await send(admin, 'general', { title: 'x', body: 'y' })).body.id;
    expect((await sql<{ public_token: string | null }>('select public_token from notifications_incidents where id = $1', [one]))[0]!.public_token).toBeNull();
    expect((await admin.call('POST', `/api/notifications/incidents/${one}/link`)).body.error).toBe('not_live');
    const { id } = (await send(admin, 'outage', outage())).body;
    const link = (await detail(id)).link as string;
    await admin.call('POST', '/api/notifications/incidents/archive', { ids: [id], reason: 'Duplicate' });
    expect((await publicOf(link)).status).toBe(404);
    await admin.call('POST', '/api/notifications/incidents/restore', { ids: [id] });
    expect((await publicOf(link)).status).toBe(200);
    await writeSetting(database.db, orgId, 'module.notifications.enabled', false);
    expect((await publicOf(link)).status).toBe(404);
    await writeSetting(database.db, orgId, 'module.notifications.enabled', true);
  });
});

describe('history of one notification', () => {
  it('shows who sent, archived and restored it and why, newest first', async () => {
    await clear();
    const first = (await send(admin, 'outage', outage())).body.id;
    const second = (await send(admin, 'outage', outage())).body.id;
    await admin.call('POST', '/api/notifications/incidents/archive', { ids: [first, second], reason: 'Cleaning up' });
    await admin.call('POST', '/api/notifications/incidents/restore', { ids: [first] });
    const one = (await detail(first)).audit;
    expect(one.map((entry: { action: string }) => entry.action)).toEqual(['notifications.restored', 'notifications.archived', 'notifications.sent']);
    expect(one[1]).toMatchObject({ detail: { reason: 'Cleaning up' } });
    expect((await detail(second)).audit.map((entry: { action: string }) => entry.action)).toEqual(['notifications.archived', 'notifications.sent']);
  });
});

describe('the visual editor keeps the page and the variables', () => {
  it('edits only the body and never encodes a variable', () => {
    const page = '<!doctype html><html><head><style>p{color:red}</style></head><body class="x"><p>Hello {{description}}</p></body></html>';
    const parts = splitDocument(page);
    expect(parts.inside).toBe('<p>Hello {{description}}</p>');
    expect(joinDocument(parts, '<p>New</p>')).toBe('<!doctype html><html><head><style>p{color:red}</style></head><body class="x"><p>New</p></body></html>');
    expect(splitDocument('<p>just a fragment</p>')).toEqual({ before: '', inside: '<p>just a fragment</p>', after: '' });
    expect(cleanVisual('<a href="%7B%7Blink%7D%7D">x</a> &#123;&#123;title&#125;&#125;')).toBe('<a href="{{link}}">x</a> {{title}}');
  });
});

describe('resend, schedule and archive', () => {
  it('sends again only on purpose, never twice at once', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    expect((await admin.call('POST', `/api/notifications/incidents/${id}/resend`, {})).body.error).toBe('already_waiting');
    await run(id);
    expect((await operator.call('POST', `/api/notifications/incidents/${id}/resend`, {})).status).toBe(403);
    expect((await admin.call('POST', `/api/notifications/incidents/${id}/resend`, { to: ['one@example.com'] })).status).toBe(201);
    await run(id);
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatchObject({ to: 'one@example.com' });
    expect(sent[1]!.inReplyTo).toBe(sent[0]!.messageId);
  });

  it('holds a scheduled notice until its time, then sends it', async () => {
    await clear();
    const ahead = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    const { id } = (await send(admin, 'general', { title: 'Later', body: 'b' }, { sendAt: `${ahead}T09:00` })).body;
    // Typed as nine in the morning in New York.
    expect((await detail(id)).scheduledFor).toMatch(/T1[34]:00:00.000Z$/);
    expect(await detail(id)).toMatchObject({ email: 'pending' });
    await run(id);
    await frequent.run(context);
    expect(sent).toHaveLength(0);
    await sql("update notifications_emails set due_at = now() - interval '1 minute' where incident_id = $1", [id]);
    await frequent.run(context);
    expect(sent).toHaveLength(1);
    expect(await detail(id)).toMatchObject({ email: 'sent', scheduledFor: null });
    expect((await send(admin, 'general', { title: 'x', body: 'y' }, { sendAt: '2200-01-01T09:00' })).body.error).toBe('invalid_field');
    // A minute or so ahead is still a scheduled send, not an immediate one.
    const soon = new Date(Date.now() + 90_000).toLocaleString('sv-SE', { timeZone: ZONE }).slice(0, 16).replace(' ', 'T');
    const near = (await send(admin, 'general', { title: 'Soon', body: 'b' }, { sendAt: soon })).body;
    expect(near.scheduled).toBe(true);
    expect((await send(admin, 'general', { title: 'x', body: 'y' }, { sendAt: 'someday' })).body.error).toBe('invalid_field');
  });

  it('archives with a reason instead of deleting, and lists open notices first', async () => {
    await clear();
    const done = (await send(admin, 'outage', outage({ services: 'Printing' }))).body.id;
    await admin.call('POST', `/api/notifications/incidents/${done}/updates`, { text: 'Fixed', visibility: 'public', status: 'resolved', email: false });
    const open = (await send(admin, 'outage', outage({ services: 'Wi-Fi' }))).body.id;
    const note = (await send(admin, 'general', { title: 'Reminder', body: 'b' })).body.id;
    const find = async (query: string) => ((await operator.call('GET', `/api/notifications/incidents?${query}`)).body.items as { id: string }[]).map((item) => item.id);
    expect((await find('')).slice(0, 1)).toEqual([open]);
    expect(await find('state=open')).toEqual([open]);
    expect((await find('state=finished')).sort()).toEqual([done, note].sort());
    expect(await find('type=general')).toEqual([note]);
    expect(await find('q=PRINTING')).toEqual([done]);
    expect(await find(`from=2000-01-01&to=2000-01-02`)).toEqual([]);
    expect((await admin.call('POST', '/api/notifications/incidents/archive', { ids: [done] })).status).toBe(400);
    expect((await admin.call('POST', '/api/notifications/incidents/archive', { ids: [done], reason: 'Test notice' })).body).toEqual({ archived: 1 });
    expect(await find('state=archived')).toEqual([done]);
    expect(await find('')).not.toContain(done);
    expect(await detail(done)).toMatchObject({ archived: true, archiveReason: 'Test notice' });
    expect((await admin.call('POST', `/api/notifications/incidents/${done}/updates`, { text: 'x', visibility: 'internal' })).body.error).toBe('archived');
    expect((await operator.call('POST', '/api/notifications/incidents/archive', { ids: [done], reason: 'x' })).status).toBe(403);
  });

  it('forgets old finished notices and keeps the open ones', async () => {
    await clear();
    const old = (await send(admin, 'general', { title: 'Old', body: 'b' })).body.id;
    await run(old);
    const openOld = (await send(admin, 'outage', outage())).body.id;
    await sql("update notifications_incidents set created_at = now() - interval '60 months'");
    await daily.run(context);
    expect(await sql('select 1 from notifications_incidents where id = $1', [old])).toHaveLength(0);
    expect(await sql('select 1 from notifications_incidents where id = $1', [openOld])).toHaveLength(1);
    expect(await sql('select 1 from audit_events where action = $1', ['notifications.retention'])).toHaveLength(1);
  });
});

describe('what a template does with the data', () => {
  const preview = async (body: object) => (await admin.call('POST', '/api/notifications/incidents/preview', body)).body as { html: string; to: string[] };

  it('draws the logo of the company, as the email carries it', async () => {
    const picture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    expect((await preview({ type: 'general', fields: { title: 'x', body: 'y' } })).html).not.toContain('<img');
    expect((await admin.upload('/api/branding/images/logo', 'logo.png', picture, 'PUT')).status).toBe(200);
    // With none chosen, the starting designs are used, whatever the tests before wrote in the others.
    const chosen = await sql('select id from notifications_templates where is_default');
    await sql('update notifications_templates set is_default = false');
    for (const type of ['outage', 'maintenance', 'general', 'dlp']) {
      const { html } = await preview({ type, fields: {} });
      expect(html.match(/<img/g), type).toHaveLength(1);
      expect(html).toContain(`src="data:image/png;base64,${picture.toString('base64')}"`);
    }
    await sql('update notifications_templates set is_default = true where id = any($1)', [chosen.map((row) => row.id)]);
  });

  it('puts the logo and the name where the template names the company: once, never inside a tag, and not in the subject', async () => {
    const html = '<html><head><title>{{organization}}</title></head><body><a title="IT > {{organization}}">x</a><h1>{{organization}}</h1><p>{{body}}</p><p>{{organization}}</p></body></html>';
    const seen = (await admin.call('POST', '/api/notifications/incidents/preview', { type: 'general', fields: { title: 'x', body: 'y' }, draft: { subject: '{{organization}}: {{title}}', html } })).body;
    expect(seen.subject).toBe('Example Co: x');
    expect(seen.html.replace(/data:[^"]+/, '')).toMatch(/<title>Example Co<\/title>.*<a title="IT > Example Co">x<\/a><h1><img [^>]+><span[^>]*>&nbsp;&nbsp;Example Co<\/span><\/h1><p>y<\/p><p>Example Co<\/p>/);
    // Taken out of the template, it is nowhere.
    const without = (await admin.call('POST', '/api/notifications/incidents/preview', { type: 'general', fields: { title: 'x', body: 'y' }, draft: { subject: '{{title}}', html: '<body><p>{{body}}</p></body>' } })).body;
    expect(without.html).toBe('<body><p>y</p></body>');
  });

  it('writes the name of the company as it is in the plain words too', async () => {
    await clear();
    await sql('update organizations set name = $1', ['A & B "Co" <x>']);
    const { id } = (await send(admin, 'outage', outage())).body;
    await run(id);
    await sql('update organizations set name = $1', ['Example Co']);
    expect(sent[0]!.text).toContain('A & B "Co" <x>');
  });

  it('leaves out the titles of what was not typed, and marks it where its place stays', async () => {
    const bare = (await preview({ type: 'outage', fields: { services: 'Email', description: 'Down' } })).html;
    expect(bare).not.toContain('What to do meanwhile');
    expect(bare).not.toContain('Priority');
    expect((await preview({ type: 'outage', fields: { services: 'Email', description: 'Down', workaround: 'Phone' } })).html).toContain('What to do meanwhile');
    const html = '<table><tr><td>Priority <b>{{priority}}</b></td><td>{{number}}</td></tr><tr><td>Workaround</td><td>{{workaround}}</td></tr><tr><td>Please read this whole paragraph, because it says things nobody typed. {{users}}</td></tr></table>{{description}}';
    const own = (await preview({ type: 'outage', fields: { services: 'Email', description: 'Down' }, draft: { subject: 'x', html } })).html;
    expect(own).toContain('Priority <b>&mdash;</b>');
    expect(own).not.toContain('Workaround');
    expect(own).toContain('Please read this whole paragraph');
    const picture = '<table><tr><td><img src="https://example.com/x.png" alt="Banner">{{workaround}}</td></tr></table>{{description}}';
    expect((await preview({ type: 'outage', fields: { services: 'Email', description: 'Down' }, draft: { subject: 'x', html: picture } })).html).toContain('alt="Banner"');
  });

  it('writes both ends whole when the clocks change during a maintenance', async () => {
    const window = async (starts_at: string, ends_at: string) => (await preview({ type: 'maintenance', fields: { services: 'VPN', description: 'Patching', starts_at, ends_at } })).html;
    expect(await window('2026-11-01T05:30:00.000Z', '2026-11-01T06:30:00.000Z')).toContain('Nov 1, 2026, 1:30 AM EDT - Nov 1, 2026, 1:30 AM EST');
    expect(await window('2026-03-08T06:00:00.000Z', '2026-03-08T08:00:00.000Z')).toContain('Mar 8, 2026, 1:00 AM EST - Mar 8, 2026, 4:00 AM EDT');
    expect(await window('2026-12-28T03:00:00.000Z', '2026-12-28T05:00:00.000Z')).toContain('Dec 27, 2026, 10:00 PM - Dec 28, 2026, 12:00 AM EST');
  });

  it('says what is new before anything else, also in a template with no place for it', async () => {
    const fields = { services: 'Email', description: 'It does not arrive', workaround: 'Use the phone' };
    for (const draft of [undefined, { subject: 'x', html: '<html><body><p>{{description}}</p><p>The foot</p></body></html>' }]) {
      const { html } = await preview({ type: 'outage', fields, draft, news: 'It is back', status: 'resolved' });
      expect(html.indexOf('It is back')).toBeGreaterThan(0);
      expect(html.indexOf('It is back')).toBeLessThan(html.indexOf('It does not arrive'));
      expect(html).toContain('Latest update: Resolved');
      // Nobody has to get round something that already works.
      expect(html).not.toContain('Use the phone');
    }
  });

  it('takes out pictures no mail program could show, in a new template and in one already saved', async () => {
    const html = '<p>{{body}}</p><img src="" alt="A"><img src="/old.svg" alt="B"><img alt="C"><img src="https://example.com/x.png" alt="D">';
    const saved = (await admin.call('POST', '/api/notifications/templates', { name: 'Pictures', type: 'general', subject: '{{title}}', html })).body;
    // The one that was a logo leaves its place to the logo of the company.
    expect(saved.html).toMatch(/^<p>\{\{body\}\}<\/p>\{\{organization\}\}<img src="https:[^>]*alt="D">$/);
    await sql('update notifications_templates set html = $1 where id = $2', [html, saved.id]);
    expect((await preview({ type: 'general', fields: { title: 'x', body: 'y' }, templateId: saved.id })).html).not.toMatch(/alt="[ABC]"/);
    await admin.call('DELETE', `/api/notifications/templates/${saved.id}`);
  });

  it('never sends an alert that names a person to the usual list', async () => {
    await clear();
    const fields = { sender_email: 'person@example.com', email_subject: 'Payroll' };
    expect((await preview({ type: 'dlp', fields })).to).toEqual([]);
    expect((await send(admin, 'dlp', fields)).body.error).toBe('recipients_required');
    const { id } = (await send(admin, 'dlp', fields, { to: ['person@example.com'] })).body;
    expect(await detail(id)).toMatchObject({ to: ['person@example.com'], cc: [], bcc: [] });
    await run(id);
    expect(sent[0]!.html).toContain('What the sender has to do');
  });
});

describe('import from V7', () => {
  it('brings templates, notices, updates, the email log and the public links, once, without sending anything', async () => {
    await clear();
    await sql('delete from notifications_templates');
    await settings({ to: [], publicBaseUrl: '' });
    const folder = await mkdtemp(join(tmpdir(), 'v7-notifications-'));
    await mkdir(join(folder, 'it-service-notifications'), { recursive: true });
    const v7 = new DatabaseSync(join(folder, 'it-service-notifications', 'database.db'));
    v7.exec(`
      create table templates (id integer primary key, name text, type text, subject text, html text, is_default integer);
      create table smtp_settings (id integer primary key, to_emails text, cc_emails text, bcc_emails text, reply_to text, public_base_url text, host text, password_enc text);
      create table notifications (id integer primary key, incident_number text, template_id integer, status text, payload_json text, sent_at text, created_at text, updated_at text,
        public_token text, archived_at text, archived_by text, public_link_revoked_at text);
      create table notification_updates (id integer primary key, notification_id integer, note text, created_at text, update_type text, visibility text, author_name text, author_email text, status_snapshot text);
      create table notification_email_log (id integer primary key, notification_id integer, email_kind text, email_type text, recipients_to text, recipients_cc text, recipients_bcc text,
        subject text, message_id text, success integer, error_message text, sent_at text, created_at text);
      create table notification_audit_logs (id integer primary key, notification_id integer);
    `);
    v7.prepare("insert into templates values (1, 'Outage', 'OUTAGE', 'IT Service Notification - {{incident_number}} - {{services_impacted}}', '<p>{{incident_description_html}}</p><img src=\"{{logo_url}}\"><p>{{status_label}}</p>', 1)").run();
    v7.prepare("insert into templates values (2, 'Mine', 'GENERAL', 'IT - {{notification_title}}', '<p>{{message_body}}</p>', 1)").run();
    v7.prepare("insert into smtp_settings values (1, 'ops@example.com; it@example.com', '', '', 'help@example.com', 'https://old.example.com/', 'smtp.example.com', 'secret')").run();
    const token = 'ab'.repeat(24);
    const payload = JSON.stringify({
      template_type: 'OUTAGE', recipients: { to: 'ops@example.com, it@example.com', cc: '', bcc: '' }, placeholders_format: 'text',
      placeholders: { services_impacted: 'Mail & calendar', message_body: 'Mail is slow', priority: 'P2', outage_start: '2026-11-05 14:00 EST', users_impacted: 'All' },
      template_snapshot: { name: 'Outage', subject: 'IT - {{incident_number}}', html: '<p>{{message_body}}</p>' },
    });
    v7.prepare("insert into notifications values (1, 'INC-1001', 1, 'Monitoring', ?, '2026-11-05 19:05:00', '2026-11-05 19:00:00', '2026-11-06 10:00:00', ?, null, null, null)").run(payload, token);
    v7.prepare("insert into notifications values (2, 'GEN-7', 2, 'Draft', ?, '2026-11-07 12:00:00', '2026-11-07 12:00:00', '2026-11-07 12:00:00', null, '2026-11-20 08:00:00', 'someone', null)")
      .run(JSON.stringify({ template_type: 'GENERAL', placeholders: { message_body: 'R&amp;D &lt;maintenance&gt;', notification_title: 'R&amp;D notice' } }));
    v7.prepare("insert into notification_updates values (1, 1, 'Initial notification sent.', '2026-11-05 19:05:00', 'initial', 'public', 'A. Person', 'a@example.com', 'Investigating')").run();
    v7.prepare("insert into notification_updates values (2, 1, 'Cause found', '2026-11-05 20:00:00', 'status_change', 'public', 'A. Person', 'a@example.com', 'Identified')").run();
    v7.prepare("insert into notification_updates values (3, 1, 'Internal remark', '2026-11-05 20:10:00', 'internal_note', 'internal', 'A. Person', 'a@example.com', 'Identified')").run();
    v7.prepare("insert into notification_email_log values (1, 1, 'initial', 'initial', 'ops@example.com', '', '', 'IT - INC-1001', '<abc@old.example.com>', 1, null, '2026-11-05 19:05:10', '2026-11-05 19:05:10')").run();
    v7.prepare("insert into notification_email_log values (2, 1, 'update', 'update', 'ops@example.com', '', '', 'Re: IT - INC-1001', '<def@old.example.com>', 0, 'Timed out', '2026-11-05 20:01:00', '2026-11-05 20:01:00')").run();
    v7.prepare('insert into notification_audit_logs values (1, 1)').run();
    v7.close();

    const importRun = (apply: boolean) => v7Import.run({ db: database.db, orgId, secrets: context.secrets, folder, apply });
    const trial = await importRun(false);
    expect(trial.counts).toMatchObject({ 'templates found': 2, 'templates to import': 2, 'notices found': 2, 'notices to import': 2, 'updates to import': 3, 'emails to import': 2, 'public links kept': 1, 'template variables dropped': 1 });
    expect(await sql('select 1 from notifications_incidents')).toHaveLength(0);
    await importRun(true);
    expect((await importRun(true)).counts).toMatchObject({ 'notices to import': 0, 'notices already here': 2, 'templates to import': 0 });

    const config = (await admin.call('GET', '/api/notifications/settings')).body;
    expect(config).toMatchObject({ to: ['ops@example.com', 'it@example.com'], replyTo: 'help@example.com', publicBaseUrl: 'https://old.example.com' });
    const templatesNow = (await admin.call('GET', '/api/notifications/templates')).body as { name: string; type: string; isDefault: boolean; subject: string; html: string }[];
    const mine = templatesNow.find((entry) => entry.name === 'Outage')!;
    expect(mine).toMatchObject({ type: 'outage', isDefault: true, subject: 'IT Service Notification - {{number}} - {{services}}' });
    expect(mine.html).toContain('{{description}}');
    expect(mine.html).not.toMatch(/logo_url|<img/);
    expect(mine.html).toContain('{{organization}}');

    const list = (await admin.call('GET', '/api/notifications/incidents?state=all')).body.items as { id: string; number: string; imported: boolean }[];
    const incident = await detail(list.find((entry) => entry.number === 'INC-1001')!.id);
    expect(incident).toMatchObject({ type: 'outage', status: 'monitoring', imported: true, to: ['ops@example.com', 'it@example.com'], fields: { services: 'Mail & calendar', description: 'Mail is slow', priority: 'P2' } });
    // The start was free text in V7: it stays as it was written.
    expect(incident.fields.started_at).toBe('2026-11-05 14:00 EST');
    expect(incident.updates.map((entry: { visibility: string; kind: string }) => [entry.kind, entry.visibility])).toEqual([['initial', 'public'], ['status', 'public'], ['internal', 'internal']]);
    expect(incident.emails.map((entry: { status: string }) => entry.status).sort()).toEqual(['failed', 'sent']);
    expect(incident.link).toBe(`https://old.example.com/status/${token}`);
    const page = await platform.client().call('GET', `/api/notifications/public/${token}`);
    expect(page.body).toMatchObject({ number: 'INC-1001', status: 'monitoring' });

    const archived = await detail(list.find((entry) => entry.number === 'GEN-7')!.id);
    expect(archived).toMatchObject({ archived: true, status: 'sent', fields: { title: 'R&D notice', body: 'R&D <maintenance>' } });

    await frequent.run(context);
    expect(sent).toHaveLength(0);
    await rm(folder, { recursive: true, force: true });
    await settings();
  });
});

describe('the public page under load', () => {
  it('slows down whoever keeps asking', async () => {
    const client = platform.client();
    const statuses: number[] = [];
    for (let index = 0; index < 70; index += 1) statuses.push((await client.call('GET', `/api/notifications/public/${'1'.repeat(48)}`)).status);
    expect(statuses.filter((status) => status === 429).length).toBeGreaterThan(0);
    expect(statuses[0]).toBe(404);
  });
});

describe('review round two', () => {
  it('numbers after a hand-typed number in another case, and finds a repeated send under the lock', async () => {
    await clear();
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: ZONE }).replaceAll('-', '');
    expect((await send(admin, 'outage', outage(), { number: `inc-${day}-01` })).status).toBe(201);
    expect((await send(admin, 'outage', outage())).body.number).toBe(`INC-${day}-02`);
    const id = crypto.randomUUID();
    const body = { id, type: 'general', fields: { title: 'x', body: 'y' }, number: 'CHG-77' };
    const both = await Promise.all([admin.call('POST', '/api/notifications/incidents', body), admin.call('POST', '/api/notifications/incidents', body)]);
    expect(both.map((result) => result.status)).toEqual([201, 201]);
    expect(both.every((result) => result.body.id === id)).toBe(true);
  });

  it('lets one of two simultaneous status changes win and refuses the other without a reopening', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    const post = (status: string) => admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: status, visibility: 'public', status, email: false });
    const results = await Promise.all([post('resolved'), post('identified')]);
    const final = (await detail(id)).status as string;
    // Either order ends resolved: resolved first refuses the reopening, identified first allows resolving after it.
    expect(final).toBe('resolved');
    const codes = results.map((result) => result.status).sort();
    expect([[201, 201], [201, 409]]).toContainEqual(codes);
  });

  it('records the creation of the starting templates and sends them again with the update', async () => {
    await clear();
    await sql('delete from notifications_templates');
    const seeded = async () => (await sql('select 1 from audit_events where action = $1', ['notifications.template.seeded'])).length;
    const before = await seeded();
    await admin.call('POST', '/api/notifications/templates/defaults');
    expect(await seeded()).toBe(before + 1);
    await admin.call('POST', '/api/notifications/templates/defaults');
    expect(await seeded()).toBe(before + 1);
    const { id } = (await send(admin, 'outage', outage())).body;
    await run(id);
    await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'Cause found', visibility: 'public', status: 'identified' });
    await run(id);
    await sql("update notifications_emails set status = 'failed' where kind = 'update' and incident_id = $1", [id]);
    await admin.call('POST', `/api/notifications/incidents/${id}/resend`, {});
    await run(id);
    expect(sent.at(-1)!.html).toContain('Cause found');
  });
});

describe('review round three', () => {
  it('holds an update until the scheduled first notice has gone', async () => {
    await clear();
    const ahead = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    const { id } = (await send(admin, 'outage', outage(), { sendAt: `${ahead}T09:00` })).body;
    await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'More news', visibility: 'public' });
    await run(id);
    await frequent.run(context);
    expect(sent).toHaveLength(0);
    const rows = await sql<{ kind: string; scheduled: boolean; due_at: Date }>('select kind, scheduled, due_at from notifications_emails where incident_id = $1 order by due_at', [id]);
    expect(rows.map((row) => [row.kind, row.scheduled])).toEqual([['initial', true], ['update', true]]);
    expect(rows[1]!.due_at.getTime()).toBeGreaterThan(rows[0]!.due_at.getTime());
  });

  it('audits a duplicated template', async () => {
    const [one] = (await admin.call('GET', '/api/notifications/templates')).body as { id: string }[];
    const before = (await sql('select 1 from audit_events where action = $1', ['notifications.template.saved'])).length;
    await admin.call('POST', `/api/notifications/templates/${one!.id}/duplicate`);
    expect((await sql('select 1 from audit_events where action = $1', ['notifications.template.saved'])).length).toBe(before + 1);
  });
});

describe('review round four', () => {
  it('makes one email out of two simultaneous resends', async () => {
    await clear();
    const { id } = (await send(admin, 'general', { title: 'x', body: 'y' })).body;
    await run(id);
    const both = await Promise.all([admin.call('POST', `/api/notifications/incidents/${id}/resend`, {}), admin.call('POST', `/api/notifications/incidents/${id}/resend`, {})]);
    expect(both.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(await sql("select 1 from notifications_emails where incident_id = $1 and kind = 'resend'", [id])).toHaveLength(1);
  });
});

describe('review round five', () => {
  it('previews without writing, keeps typed placeholders as typed, and keeps the text of a test', async () => {
    await clear();
    await sql('delete from notifications_templates');
    const view = (await operator.call('POST', '/api/notifications/incidents/preview', { type: 'general', fields: { title: 'T', body: 'B' } })).body;
    expect(view.subject).toContain('T');
    expect(await sql('select 1 from notifications_templates')).toHaveLength(0);
    const { id } = (await send(admin, 'outage', outage())).body;
    await run(id);
    await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'Use {{number}} literally', visibility: 'public' });
    await run(id);
    expect(sent.at(-1)!.html).toContain('Use {{number}} literally');
    const test = (await admin.call('POST', '/api/notifications/incidents/test', { type: 'general', fields: { title: 'Hello', body: 'World' } })).body;
    await deliver(context, test.id, 'test');
    expect(sent.at(-1)!.text).toContain('World');
  });
});

describe('review round six', () => {
  it('keeps a notice whose email is still waiting, however old', async () => {
    await clear();
    const { id } = (await send(admin, 'general', { title: 'Later', body: 'b' }, { sendAt: `${new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)}T09:00` })).body;
    await sql("update notifications_incidents set created_at = now() - interval '60 months'");
    await daily.run(context);
    expect(await sql('select 1 from notifications_incidents where id = $1', [id])).toHaveLength(1);
  });
});

describe('review round seven', () => {
  it('lets a resend replace an email abandoned in sending, but not one in progress', async () => {
    await clear();
    const { id } = (await send(admin, 'general', { title: 'x', body: 'y' })).body;
    await sql("update notifications_emails set status = 'sending', attempted_at = now() where incident_id = $1", [id]);
    expect((await admin.call('POST', `/api/notifications/incidents/${id}/resend`, {})).body.error).toBe('already_waiting');
    await sql("update notifications_emails set attempted_at = now() - interval '30 minutes' where incident_id = $1", [id]);
    expect((await admin.call('POST', `/api/notifications/incidents/${id}/resend`, {})).status).toBe(201);
  });
});

describe('review round eight', () => {
  it('refuses a time that does not exist when the clocks go forward', async () => {
    await clear();
    const gap = await send(admin, 'maintenance', { services: 'VPN', description: 'x', starts_at: '2027-03-14T02:30', ends_at: '2027-03-14T05:00' });
    expect(gap.body).toMatchObject({ error: 'invalid_field', field: 'starts_at' });
    expect((await send(admin, 'maintenance', { services: 'VPN', description: 'x', starts_at: '2027-03-14T03:30', ends_at: '2027-03-14T05:00' })).status).toBe(201);
  });

  it('writes the first notice with its own status even if updates came before it left', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'Fixed it', visibility: 'public', status: 'resolved', email: false });
    await run(id);
    expect(sent[0]!.html).toContain('Investigating');
    expect(sent[0]!.html).not.toContain('Fixed it');
  });
});

describe('review round nine', () => {
  it('holds an update behind a first notice that is queued but not yet sent', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'Quick fix', visibility: 'public' });
    const rows = await sql<{ kind: string; scheduled: boolean }>('select kind, scheduled from notifications_emails where incident_id = $1 order by due_at', [id]);
    expect(rows.map((row) => [row.kind, row.scheduled])).toEqual([['initial', false], ['update', true]]);
    // The hold lasts a second, which a slow machine can spend before the run: push it out so only the first notice is due.
    await sql("update notifications_emails set due_at = now() + interval '1 hour' where incident_id = $1 and kind = 'update'", [id]);
    await run(id);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.subject).not.toMatch(/^Re:/);
  });
});

describe('review round ten', () => {
  it('never lets an update overtake the first notice, even when both are due', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'Quick fix', visibility: 'public' });
    await sql("update notifications_emails set due_at = now() - interval '1 minute' where incident_id = $1 and kind = 'update'", [id]);
    const [update] = await sql<{ id: string }>("select id from notifications_emails where incident_id = $1 and kind = 'update'", [id]);
    await deliver(context, update!.id, 'test');
    expect(sent).toHaveLength(0);
    await run(id);
    await deliver(context, update!.id, 'test');
    expect(sent.map((message) => message.subject.startsWith('Re:'))).toEqual([false, true]);
  });
});

describe('review round eleven', () => {
  it('delivers updates in the order they were posted', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    await run(id);
    const post = (status: string) => admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: status, visibility: 'public', status });
    await post('identified');
    await post('monitoring');
    await sql("update notifications_emails set due_at = now() - interval '1 minute' where incident_id = $1 and kind = 'update'", [id]);
    const [older, newer] = (await sql<{ id: string }>("select id from notifications_emails where incident_id = $1 and kind = 'update' order by created_at", [id])).map((row) => row.id);
    await deliver(context, newer!, 'test');
    expect(sent).toHaveLength(1);
    await deliver(context, older!, 'test');
    await deliver(context, newer!, 'test');
    expect(sent).toHaveLength(3);
  });

  it('refuses to remove the template that was just made the default', async () => {
    const [made] = (await admin.call('GET', '/api/notifications/templates')).body as { id: string; isDefault: boolean }[];
    const copy = (await admin.call('POST', `/api/notifications/templates/${made!.id}/duplicate`)).body;
    await admin.call('POST', `/api/notifications/templates/${copy.id}/default`);
    expect((await admin.call('DELETE', `/api/notifications/templates/${copy.id}`)).body.error).toBe('default_template');
  });
});

describe('what somebody is waiting on', () => {
  const now = async () => (await operator.call('GET', '/api/notifications/now')).body as { open: number; items: { id: string; open: boolean; attention: string[]; scheduledFor: string | null }[] };
  const ahead = (days: number) => `${new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)}T09:00`;

  it('lists what is open, not gone out or failed, and says what asks for a look', async () => {
    await clear();
    expect((await viewer.call('GET', '/api/notifications/now')).status).toBe(403);
    const good = (await send(admin, 'general', { title: 'Fine', body: 'b' })).body.id;
    await run(good);
    const open = (await send(admin, 'outage', outage())).body.id;
    await run(open);
    const later = (await send(admin, 'general', { title: 'Later', body: 'b' }, { sendAt: ahead(5) })).body.id;
    mail = 'throw';
    const failed = (await send(admin, 'general', { title: 'Failed', body: 'b' })).body.id;
    await run(failed);
    mail = 'ok';
    const first = await now();
    expect(first.open).toBe(1);
    // The one that asks for a look comes first; a message that went out well is not here.
    expect(first.items[0]).toMatchObject({ id: failed, attention: ['mail_failed'], open: false });
    expect(first.items.map((item) => item.id).sort()).toEqual([failed, open, later].sort());
    expect(first.items.find((item) => item.id === later)!.scheduledFor).not.toBeNull();
    expect(first.items.find((item) => item.id === open)!.attention).toEqual([]);

    // A day without a word about an outage; saying something to IT only does not count.
    await sql("update notifications_updates set created_at = now() - interval '30 hours' where incident_id = $1", [open]);
    await admin.call('POST', `/api/notifications/incidents/${open}/updates`, { text: 'note', visibility: 'internal' });
    expect((await detail(open)).attention).toEqual(['quiet']);
    await admin.call('POST', `/api/notifications/incidents/${open}/updates`, { text: 'Still on it', visibility: 'public', email: false });
    expect((await detail(open)).attention).toEqual([]);

    // Sending it again to who can receive it ends the problem.
    expect((await admin.call('POST', `/api/notifications/incidents/${failed}/resend`, {})).status).toBe(201);
    await run(failed);
    expect((await now()).items.map((item) => item.id)).not.toContain(failed);
    // Nobody received the first one, so this is not an answer to it.
    expect(sent.at(-1)!.subject).not.toMatch(/^Re:/);
    expect(sent.at(-1)!.inReplyTo).toBeUndefined();
  });

  it('does not let messages that went out well push out what did not', async () => {
    await clear();
    const later = (await send(admin, 'general', { title: 'Later', body: 'b' }, { sendAt: ahead(5) })).body.id;
    mail = 'throw';
    const failed = (await send(admin, 'general', { title: 'Failed', body: 'b' })).body.id;
    await run(failed);
    mail = 'ok';
    const good = (await send(admin, 'general', { title: 'Good', body: 'b' })).body.id;
    await run(good);
    await sql("update notifications_incidents set created_at = now() - interval '1 day' where id in ($1, $2)", [later, failed]);
    const columns = async (table: string) => (await sql<{ column_name: string }>('select column_name from information_schema.columns where table_name = $1', [table])).map((row) => row.column_name);
    const copy = async (table: string, change: Record<string, string>) => {
      const names = await columns(table);
      return `insert into ${table} (${names.join(', ')}) select ${names.map((name) => change[name] ?? `t.${name}`).join(', ')} from ${table} t, generate_series(1, 120) n`;
    };
    const twin = "md5(n::text)::uuid";
    await sql(`${await copy('notifications_incidents', { id: twin, number: "'GEN-X-' || n", request_hash: 'md5(n::text)' })} where t.id = $1`, [good]);
    await sql(`${await copy('notifications_emails', { id: 'gen_random_uuid()', incident_id: twin, message_id: "'<' || n || '@example.com>'" })} where t.incident_id = $1`, [good]);
    expect((await now()).items.map((item) => item.id).sort()).toEqual([later, failed].sort());
  });

  it('asks about a maintenance that should have started or ended, unless it is known to be late', async () => {
    await clear();
    const { id } = (await send(admin, 'maintenance', { services: 'VPN', description: 'x', starts_at: '2026-01-10T09:00', ends_at: '2200-01-10T11:00' })).body;
    const post = (status: string) => admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: status, visibility: 'public', status });
    expect((await detail(id)).attention).toEqual(['should_start']);
    await post('in_progress');
    expect((await detail(id)).attention).toEqual([]);
    await sql(`update notifications_incidents set fields = jsonb_set(fields, '{ends_at}', '"2026-01-10T16:00:00.000Z"') where id = $1`, [id]);
    expect((await detail(id)).attention).toEqual(['should_end']);
    await post('delayed');
    expect((await detail(id)).attention).toEqual([]);
  });

  it('stops a scheduled notice when it is archived, and what follows it', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage(), { sendAt: ahead(5) })).body;
    await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'More', visibility: 'public' });
    await admin.call('POST', '/api/notifications/incidents/archive', { ids: [id], reason: 'Not needed' });
    await sql("update notifications_emails set due_at = now() - interval '1 minute' where incident_id = $1", [id]);
    await frequent.run(context);
    await run(id);
    expect(sent).toHaveLength(0);
    expect((await detail(id)).emails.map((entry: { status: string }) => entry.status)).toEqual(['cancelled', 'cancelled']);
    // One that is leaving right now still leaves: people expect it.
    const other = (await send(admin, 'general', { title: 'Now', body: 'b' })).body.id;
    await admin.call('POST', '/api/notifications/incidents/archive', { ids: [other], reason: 'Done' });
    await run(other);
    expect(sent).toHaveLength(1);
  });

  it('sends the update right behind the first notice, without waiting for the next round', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    await admin.call('POST', `/api/notifications/incidents/${id}/updates`, { text: 'Quick fix', visibility: 'public', status: 'resolved' });
    const [first] = await sql<{ id: string }>("select id from notifications_emails where incident_id = $1 and kind = 'initial'", [id]);
    await deliver(context, first!.id, 'test');
    expect(sent.map((message) => message.subject.startsWith('Re:'))).toEqual([false, true]);
  });

  it('keeps the line breaks of plain details', async () => {
    await clear();
    const fields = { sender_email: 'person@example.com', email_subject: 'Payroll' };
    const { id } = (await send(admin, 'dlp', { ...fields, details: 'One\nTwo < three' }, { to: ['person@example.com'] })).body;
    await run(id);
    expect(sent[0]!.html).toContain('One<br>Two &lt; three');
  });
});

describe('the public page of a busy office', () => {
  it('lets many people behind one address read a good link', async () => {
    await clear();
    const { id } = (await send(admin, 'outage', outage())).body;
    const link = (await detail(id)).link as string;
    const statuses = new Set<number>();
    for (let index = 0; index < 80; index += 1) statuses.add((await publicOf(link)).status);
    expect([...statuses]).toEqual([200]);
    expect((await publicOf(link)).body.zone).toBe(ZONE);
  });
});
