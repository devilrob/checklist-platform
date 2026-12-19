import { aggregate, cachedCheck, raiseAlert, withTimeout, writeSetting } from '@platform/core';
import { connect, organizations } from '@platform/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

describe('health checks', () => {
  it('runs a check once per window, shares a run in progress, and turns a failure or a hang into unhealthy', async () => {
    let clock = 0;
    let runs = 0;
    const check = cachedCheck('thing', async () => { runs += 1; return { state: 'healthy' }; }, { ttlMs: 100, now: () => clock });
    await Promise.all([check(), check(), check()]);
    expect(runs).toBe(1);
    clock = 99;
    await check();
    expect(runs).toBe(1);
    clock = 101;
    await check();
    expect(runs).toBe(2);
    const broken = cachedCheck('broken', async () => { throw new Error('no route'); });
    expect(await broken()).toMatchObject({ id: 'broken', state: 'unhealthy', detail: 'no route' });
    const hung = cachedCheck('hung', () => new Promise(() => undefined), { timeoutMs: 20 });
    expect(await hung()).toMatchObject({ state: 'unhealthy', detail: 'hung did not answer in 20 ms' });
    await expect(withTimeout(new Promise(() => undefined), 10, 'x')).rejects.toThrow('x did not answer');
  });

  it('is unhealthy if any is, degraded if any is degraded or unknown, and unknown with nothing to look at', () => {
    expect(aggregate(['healthy', 'unhealthy', 'degraded'])).toBe('unhealthy');
    expect(aggregate(['healthy', 'unknown'])).toBe('degraded');
    expect(aggregate(['healthy', 'healthy'])).toBe('healthy');
    expect(aggregate([])).toBe('unknown');
  });
});

describe('the health tree and the mail alert', () => {
  let platform: Awaited<ReturnType<typeof startPlatform>>;
  let admin: ReturnType<typeof platform.client>;
  let database: ReturnType<typeof connect>;
  beforeAll(async () => {
    platform = await startPlatform();
    admin = platform.client();
    await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await platform.setupCode() });
    await admin.signIn('admin@example.com');
    database = connect(platform.config.DATABASE_URL);
  });
  afterAll(async () => {
    await database?.close();
    await platform?.stop();
  });

  it('shows the platform checks and one branch per module that is switched on', async () => {
    const tree = (await admin.call('GET', '/api/system/health')).body;
    expect(tree.children.map((child: { id: string }) => child.id)).toEqual(expect.arrayContaining(['database', 'worker', 'backups', 'mail', 'disk']));
    expect(tree.children.find((child: { id: string }) => child.id === 'database').state).toBe('healthy');
    const [org] = await database.db.select({ id: organizations.id }).from(organizations);
    const modules = (await admin.call('GET', '/api/settings/modules')).body as { id: string; enabled: boolean }[];
    const enabled = modules.find((entry) => entry.enabled);
    expect(enabled).toBeDefined();
    await raiseAlert(database.db, org!.id, { key: `${enabled!.id}.problem`, severity: 'critical', title: 'x', module: enabled!.id });
    // Checks are kept for a few seconds, so a branch for the module is what is looked for here, not its state.
    const later = (await admin.call('GET', '/api/system/health')).body;
    const branch = later.children.find((child: { id: string }) => child.id === 'modules');
    expect(branch.children.map((child: { id: string }) => child.id)).toContain(enabled!.id);
  });

  it('is only for people who manage settings', async () => {
    expect((await platform.client().call('GET', '/api/system/health')).status).toBe(401);
  });

  it('raises an alert when the last email failed, and not when it worked', async () => {
    const [org] = await database.db.select({ id: organizations.id }).from(organizations);
    await writeSetting(database.db, org!.id, 'smtp.lastSend', { ok: false, at: new Date().toISOString(), error: 'connection refused' });
    const { evaluateAlerts } = await import('@platform/core');
    await evaluateAlerts(database.db, org!.id, { now: new Date(), disk: null, backupsEnabled: false });
    const mail = (await admin.call('GET', '/api/system/alerts')).body.items.find((item: { key: string }) => item.key === 'system.mail');
    expect(mail).toMatchObject({ status: 'active', severity: 'warning' });
    await writeSetting(database.db, org!.id, 'smtp.lastSend', { ok: true, at: new Date().toISOString(), error: null });
    await evaluateAlerts(database.db, org!.id, { now: new Date(), disk: null, backupsEnabled: false });
    expect((await admin.call('GET', '/api/system/alerts')).body.items.find((item: { key: string }) => item.key === 'system.mail').status).toBe('resolved');
  });
});
