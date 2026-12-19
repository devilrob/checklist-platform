import { handleRequest, updatePaths } from '@platform/ops';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

describe('rollback, restore and restart from the screen', () => {
  let platform: Awaited<ReturnType<typeof startPlatform>>;
  let admin: ReturnType<typeof platform.client>;
  const data = () => platform.config.DATA_DIR;
  const heartbeat = async (extra: Record<string, unknown> = {}) => {
    await mkdir(updatePaths(data()).dir, { recursive: true });
    await writeFile(updatePaths(data()).heartbeat, JSON.stringify({ at: new Date().toISOString(), current: '8.1.0', previous: '8.0.0', ...extra }));
  };
  const request = async () => JSON.parse(await readFile(updatePaths(data()).request, 'utf8')) as { action: string; backup?: string };
  const clear = () => rm(updatePaths(data()).request, { force: true });

  beforeAll(async () => {
    platform = await startPlatform();
    admin = platform.client();
    await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await platform.setupCode() });
    await admin.signIn('admin@example.com');
  });
  afterAll(() => platform?.stop());

  it('says what a rollback would return to, and asks the updater for it without a version or path', async () => {
    await heartbeat();
    expect((await admin.call('GET', '/api/system/info')).body).toMatchObject({ updaterRunning: true, rollbackTo: '8.0.0', node: process.version });
    const asked = await admin.call('POST', '/api/system/updates/rollback');
    expect(asked.status).toBe(202);
    expect(await request()).toMatchObject({ action: 'rollback' });
    expect(JSON.stringify(await request())).not.toMatch(/8\.0\.0|\\\\|\//);
    expect((await admin.call('POST', '/api/system/updates/rollback')).status).toBe(409);
    expect((await admin.call('POST', '/api/system/restart')).status).toBe(409);
  });

  it('refuses a rollback with nothing to return to, and any request when the updater is not running', async () => {
    await clear();
    await heartbeat({ previous: null });
    expect((await admin.call('POST', '/api/system/updates/rollback')).body).toMatchObject({ error: 'no_previous_version' });
    await heartbeat({ at: new Date(Date.now() - 120_000).toISOString() });
    expect((await admin.call('POST', '/api/system/restart')).status).toBe(503);
    expect((await admin.call('GET', '/api/system/info')).body.updaterRunning).toBe(false);
  });

  it('restores only a backup this installation made, named, and never a path', async () => {
    await clear();
    await heartbeat();
    const backups = join(data(), 'backups');
    await mkdir(backups, { recursive: true });
    await writeFile(join(backups, '20261219-120000000-manual.dump'), 'x');
    expect((await admin.call('POST', '/api/system/backups/restore', { backup: '..\\..\\secrets.dump' })).status).toBe(400);
    expect((await admin.call('POST', '/api/system/backups/restore', { backup: '20260101-000000000-manual.dump' })).status).toBe(404);
    expect((await admin.call('POST', '/api/system/backups/restore', { backup: '20261219-120000000-manual.dump' })).status).toBe(202);
    expect(await request()).toEqual(expect.objectContaining({ action: 'restore', backup: '20261219-120000000-manual.dump' }));
  });

  it('is for people who may update the system, and each request is audited', async () => {
    await clear();
    await admin.call('POST', '/api/users', { email: 'viewer@example.com', displayName: 'Viewer', role: 'viewer', password: PASSWORD });
    const viewer = platform.client();
    await viewer.signIn('viewer@example.com');
    await viewer.call('POST', '/api/auth/password', { currentPassword: PASSWORD, newPassword: `${PASSWORD}-2` });
    await viewer.signIn('viewer@example.com', `${PASSWORD}-2`);
    for (const path of ['/api/system/updates/rollback', '/api/system/restart']) expect((await viewer.call('POST', path)).status).toBe(403);
    expect((await viewer.call('POST', '/api/system/backups/restore', { backup: 'x.dump' })).status).toBe(403);
    const audit = (await admin.call('GET', '/api/audit')).body;
    expect(JSON.stringify(audit)).toMatch(/system\.rollback\.requested/);
  });

  it('is carried out by the updater: the job reaches it with its action and backup', async () => {
    await clear();
    await heartbeat();
    expect((await admin.call('POST', '/api/system/restart')).status).toBe(202);
    const seen: unknown[] = [];
    expect(await handleRequest('root', data(), async (_say, job) => { seen.push(job); return { to: null, restart: false }; })).toBe('handled');
    expect(seen).toEqual([{ action: 'restart' }]);
  });
});
