import { announceAlerts, evaluateAlerts, listAlerts, raiseAlert, resolveAlert, safeDetail, writeSystem, STATE_KEY } from '@platform/core';
import { alerts, auditEvents, connect, heartbeats, organizations } from '@platform/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

let platform: Awaited<ReturnType<typeof startPlatform>>;
let admin: ReturnType<typeof platform.client>;
let database: ReturnType<typeof connect>;
let orgId = '';

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await platform.setupCode() });
  await admin.signIn('admin@example.com');
  database = connect(platform.config.DATABASE_URL);
  orgId = (await database.db.select().from(organizations))[0]!.id;
});

afterAll(async () => {
  await database?.close();
  await platform?.stop();
});

const keys = async (status?: 'active' | 'acknowledged' | 'resolved') => (await listAlerts(database.db, orgId, status)).map((item) => item.key).sort();
const probes = (overrides: object = {}) => ({ now: new Date(), disk: { free: 50, total: 100 }, backupsEnabled: false, ...overrides });

describe('raising alerts', () => {
  it('keeps facts and drops secrets, and counts repeats of one key', async () => {
    expect(safeDetail({ host: 'dc1', password: 'x', apiToken: 'y', long: 'a'.repeat(400), nested: { a: 1 } })).toEqual({ host: 'dc1', long: 'a'.repeat(300), nested: '{"a":1}' });
    await raiseAlert(database.db, orgId, { key: 'test.one', severity: 'warning', title: 'One', detail: { secret: 'no', fact: 1 } });
    await raiseAlert(database.db, orgId, { key: 'test.one', severity: 'critical', title: 'One again' });
    const [item] = await database.db.select().from(alerts).where(eq(alerts.key, 'test.one'));
    expect([item!.count, item!.severity, item!.title, item!.detail]).toEqual([2, 'critical', 'One again', {}]);
  });

  it('reopens a closed one without the old acknowledgement, and leaves a closed one closed when closed twice', async () => {
    const [item] = await database.db.select().from(alerts).where(eq(alerts.key, 'test.one'));
    expect((await admin.call('POST', `/api/system/alerts/${item!.id}/ack`)).status).toBe(200);
    expect(await keys('acknowledged')).toContain('test.one');
    expect((await admin.call('POST', `/api/system/alerts/${item!.id}/resolve`)).status).toBe(200);
    expect(await resolveAlert(database.db, orgId, { key: 'test.one' }, 'x')).toBe(true);
    expect((await admin.call('POST', `/api/system/alerts/${item!.id}/ack`)).status).toBe(404);
    expect(await resolveAlert(database.db, orgId, { key: 'nothing' }, 'x')).toBe(false);
    await raiseAlert(database.db, orgId, { key: 'test.one', severity: 'warning', title: 'Back' });
    const [again] = await database.db.select().from(alerts).where(eq(alerts.key, 'test.one'));
    expect([again!.status, again!.count, again!.acknowledgedBy, again!.notifiedAt]).toEqual(['active', 1, null, null]);
    expect((await admin.call('POST', `/api/system/alerts/00000000-0000-4000-8000-000000000000/resolve`)).status).toBe(404);
  });
});

describe('looking at the system', () => {
  it('raises what is wrong and closes it when it is fixed, and leaves other keys alone', async () => {
    await evaluateAlerts(database.db, orgId, probes());
    expect(await keys('active')).toEqual(['system.worker', 'test.one']);
    await database.db.insert(heartbeats).values({ name: 'worker' }).onConflictDoUpdate({ target: heartbeats.name, set: { at: new Date() } });
    await evaluateAlerts(database.db, orgId, probes());
    expect(await keys('active')).toEqual(['test.one']);

    await evaluateAlerts(database.db, orgId, probes({ disk: { free: 4, total: 100 } }));
    expect((await listAlerts(database.db, orgId, 'active')).find((item) => item.key === 'system.disk')?.severity).toBe('critical');
    await evaluateAlerts(database.db, orgId, probes({ disk: { free: 8, total: 100 } }));
    expect((await listAlerts(database.db, orgId, 'active')).find((item) => item.key === 'system.disk')?.severity).toBe('warning');
    await evaluateAlerts(database.db, orgId, probes());
    expect(await keys('active')).toEqual(['test.one']);

    await writeSystem(database.db, STATE_KEY, { lastAttemptAt: new Date().toISOString(), lastSuccessAt: null, lastError: 'pg_dump failed' });
    await evaluateAlerts(database.db, orgId, probes({ backupsEnabled: true }));
    expect(await keys('active')).toEqual(['system.backup-failed', 'test.one']);
    await writeSystem(database.db, STATE_KEY, { lastAttemptAt: null, lastSuccessAt: new Date().toISOString(), lastError: null });
    await evaluateAlerts(database.db, orgId, probes({ backupsEnabled: true }));
    expect(await keys('active')).toEqual(['test.one']);
  });

  it('notices many failed sign-ins in a short time', async () => {
    await database.db.insert(auditEvents).values(Array.from({ length: 10 }, () => ({ orgId, actor: 'x@example.com', action: 'auth.login.failed', requestId: 'r' })));
    await evaluateAlerts(database.db, orgId, probes());
    expect(await keys('active')).toContain('security.failed-logins');
    await database.db.delete(auditEvents).where(eq(auditEvents.action, 'auth.login.failed'));
    await evaluateAlerts(database.db, orgId, probes());
    expect(await keys('active')).not.toContain('security.failed-logins');
  });
});

describe('telling people', () => {
  it('sends one mail with what is new, only when asked, and tries again after a failure', async () => {
    const sent: { to: string; subject: string; text: string }[] = [];
    const ok = async (mail: { to: string; subject: string; text: string }) => { sent.push(mail); return true; };
    expect(await announceAlerts(database.db, orgId, ok)).toBe(0);
    expect((await admin.call('PUT', '/api/system/alerts/settings', { emailEnabled: true, recipients: [] })).status).toBe(400);
    expect((await admin.call('PUT', '/api/system/alerts/settings', { emailEnabled: true, recipients: ['ops@example.com', 'it@example.com'] })).status).toBe(200);
    expect(await announceAlerts(database.db, orgId, async () => false)).toBe(0);
    expect(await announceAlerts(database.db, orgId, async () => { throw new Error('smtp down'); })).toBe(0);
    expect(await announceAlerts(database.db, orgId, ok)).toBe(1);
    expect(sent[0]).toMatchObject({ to: 'ops@example.com, it@example.com', subject: '1 alert needs attention' });
    expect(sent[0]!.text).toContain('[WARNING] Back');
    expect(await announceAlerts(database.db, orgId, ok)).toBe(0);
    await raiseAlert(database.db, orgId, { key: 'test.two', severity: 'info', title: 'Only info' });
    expect(await announceAlerts(database.db, orgId, ok)).toBe(0);
  });
});

describe('the screens behind it', () => {
  it('lists with a summary, shows the overview, and says when it is ready', async () => {
    const listed = (await admin.call('GET', '/api/system/alerts?status=active')).body;
    expect(listed.summary.active).toBeGreaterThan(0);
    expect(listed.items.every((item: { status: string }) => item.status === 'active')).toBe(true);
    const overview = (await admin.call('GET', '/api/system/overview')).body;
    expect(overview.worker.running).toBe(true);
    expect(overview.recentActivity.length).toBeGreaterThan(0);
    expect(overview.alerts.total).toBeGreaterThan(0);
    expect(Array.isArray(overview.recentErrors) && Array.isArray(overview.slowRequests)).toBe(true);
    expect((await platform.client().call('GET', '/api/health/ready')).status).toBe(200);
    await database.db.delete(heartbeats);
    const down = await platform.client().call('GET', '/api/health/ready');
    expect([down.status, down.body.checks]).toEqual([503, { database: true, worker: false }]);
  });

  it('is only for people who manage settings', async () => {
    await admin.call('POST', '/api/users', { email: 'viewer@example.com', displayName: 'Viewer', role: 'viewer', password: PASSWORD });
    const viewer = platform.client();
    await viewer.signIn('viewer@example.com');
    await viewer.call('POST', '/api/auth/password', { currentPassword: PASSWORD, newPassword: `${PASSWORD}-2` });
    await viewer.signIn('viewer@example.com', `${PASSWORD}-2`);
    for (const path of ['alerts', 'overview', 'alerts/settings']) expect((await viewer.call('GET', `/api/system/${path}`)).status).toBe(403);
  });
});
