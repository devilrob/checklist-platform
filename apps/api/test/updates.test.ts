import { connect, updateHistory, users } from '@platform/db';
import { assertNoOperationalData, compareVersions, findOperationalEntries, isOperationalPath, normalizePackagePath } from '@platform/ops';
import { eq } from 'drizzle-orm';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { recoverAdmin } from '../dist/recovery.js';
import { PASSWORD, startPlatform } from './harness.js';

describe('what a release may carry', () => {
  it('refuses data that belongs to an installation, at any level, in either slash', () => {
    for (const path of ['data/app.db', 'app/uploads/x.png', 'app\\logs\\a.log', 'backups/20261218.dump', 'releases/8.0.0/x', '.env', 'app/.env.local', 'daemon/service.exe', 'app/state.sqlite', 'app/state.sqlite-wal', 'storage/f']) {
      expect([path, isOperationalPath(path)]).toEqual([path, true]);
    }
    for (const path of ['app/package.json', 'app/node_modules/pkg/data/x.json', 'app/node_modules/pkg/dist/a.js', 'pgsql/share/data/x', 'node/node.exe', 'service/WinSW-x64.exe', 'platform.cmd', 'update-source.json']) {
      expect([path, isOperationalPath(path)]).toEqual([path, false]);
    }
  });

  it('lists the offending entries sorted, and says so when one is found', () => {
    expect(normalizePackagePath('a\\.\\b//c')).toBe('a/b/c');
    expect(findOperationalEntries(['z/data/a', 'app/index.js', 'a/logs/b'])).toEqual(['a/logs/b', 'z/data/a']);
    expect(() => assertNoOperationalData(['app/index.js'])).not.toThrow();
    expect(() => assertNoOperationalData(['app/index.js', 'data/app.db'])).toThrow(/belongs to an installation \(data\/app\.db\)/);
  });
});

describe('where the running version stands', () => {
  it('tells apart unknown, newer, older and equal', () => {
    expect(compareVersions(null, '8.0.1')).toBe('current-unknown');
    expect(compareVersions('dev', '8.0.1')).toBe('current-unknown');
    expect(compareVersions('8.0.0', null)).toBe('latest-unknown');
    expect(compareVersions('8.0.0', '8.0.1')).toBe('update-available');
    expect(compareVersions('8.0.2', '8.0.1')).toBe('local-newer');
    expect(compareVersions('8.0.1', '8.0.1')).toBe('up-to-date');
    expect(compareVersions('8.0.1-rc.1', '8.0.1')).toBe('update-available');
  });
});

describe('the history of updates', () => {
  let platform: Awaited<ReturnType<typeof startPlatform>>;
  let admin: ReturnType<typeof platform.client>;
  let database: ReturnType<typeof connect>;

  const status = async (id: string, state: string, startedAt: Date, steps: string[] = ['downloaded', 'installed']) => {
    const directory = join(platform.config.DATA_DIR, 'updates');
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'status.json'), JSON.stringify({ id, state, requestedBy: 'admin@example.com', from: '8.0.0', to: '8.0.1', startedAt: startedAt.toISOString(), finishedAt: state === 'running' ? null : new Date().toISOString(), steps, error: state === 'failed' ? 'did not start' : null }));
  };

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

  it('keeps each update once, with its steps, and shows them apart from the list', async () => {
    expect((await admin.call('GET', '/api/system/updates/history')).body).toEqual([]);
    await status('11111111-1111-4111-8111-111111111111', 'running', new Date(Date.now() - 60_000), ['downloaded']);
    expect((await admin.call('GET', '/api/system/updates/history')).body[0]).toMatchObject({ state: 'running', steps: 1 });
    await status('11111111-1111-4111-8111-111111111111', 'done', new Date(Date.now() - 60_000));
    const listed = (await admin.call('GET', '/api/system/updates/history')).body;
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ state: 'done', fromVersion: '8.0.0', toVersion: '8.0.1', steps: 2 });
    expect((await admin.call('GET', '/api/system/updates/history/11111111-1111-4111-8111-111111111111/log')).body.steps).toEqual(['downloaded', 'installed']);
    expect((await admin.call('GET', '/api/system/updates/history/nothing/log')).status).toBe(404);
    expect((await admin.call('GET', '/api/system/updates')).body.comparison).toBe('up-to-date');
  });

  it('marks as failed what has said running for too long, and cleans by age without touching what runs', async () => {
    await database.db.insert(updateHistory).values([
      { id: 'stuck', requestedBy: 'a', state: 'running', startedAt: new Date(Date.now() - 3_600_000) },
      { id: 'old', requestedBy: 'a', state: 'done', startedAt: new Date(Date.now() - 100 * 86_400_000), finishedAt: new Date() },
      { id: 'older', requestedBy: 'a', state: 'failed', startedAt: new Date(Date.now() - 200 * 86_400_000), finishedAt: new Date() },
    ]);
    expect((await admin.call('POST', '/api/system/updates/history/reconcile')).body).toEqual({ fixed: 1 });
    expect((await database.db.select().from(updateHistory).where(eq(updateHistory.id, 'stuck')))[0]).toMatchObject({ state: 'failed', error: 'stalled' });
    expect((await admin.call('POST', '/api/system/updates/history/cleanup', { olderThanDays: 45 })).status).toBe(400);
    expect((await admin.call('POST', '/api/system/updates/history/cleanup', { olderThanDays: 180 })).body).toEqual({ removed: 1 });
    expect((await admin.call('POST', '/api/system/updates/history/cleanup', { olderThanDays: 90 })).body).toEqual({ removed: 1 });
    await database.db.insert(updateHistory).values({ id: 'live', requestedBy: 'a', state: 'running', startedAt: new Date() });
    expect((await admin.call('POST', '/api/system/updates/history/cleanup', { olderThanDays: null })).body.removed).toBeGreaterThan(0);
    expect((await database.db.select().from(updateHistory)).map((row) => row.id)).toEqual(['live']);
  });

  it('is only for people allowed to manage the system', async () => {
    await admin.call('POST', '/api/users', { email: 'viewer@example.com', displayName: 'Viewer', role: 'viewer', password: PASSWORD });
    const viewer = platform.client();
    await viewer.signIn('viewer@example.com');
    await viewer.call('POST', '/api/auth/password', { currentPassword: PASSWORD, newPassword: `${PASSWORD}-2` });
    await viewer.signIn('viewer@example.com', `${PASSWORD}-2`);
    expect((await viewer.call('GET', '/api/system/updates/history')).status).toBe(403);
    expect((await viewer.call('POST', '/api/system/updates/history/cleanup', { olderThanDays: null })).status).toBe(403);
  });

  it('gives a local account the administrator role back without touching its password, and refuses the rest', async () => {
    const [viewer] = await database.db.select().from(users).where(eq(users.email, 'viewer@example.com'));
    expect(await recoverAdmin(database.db, ' VIEWER@example.com ')).toBe('recovered');
    const [after] = await database.db.select().from(users).where(eq(users.id, viewer!.id));
    expect([after!.role, after!.active, after!.passwordHash]).toEqual(['admin', true, viewer!.passwordHash]);
    const again = platform.client();
    await again.signIn('viewer@example.com', `${PASSWORD}-2`);
    expect((await again.call('GET', '/api/users')).status).toBe(200);
    expect(await recoverAdmin(database.db, 'nobody@example.com')).toBe('not_found');
    await database.db.update(users).set({ directory: true }).where(eq(users.id, viewer!.id));
    expect(await recoverAdmin(database.db, 'viewer@example.com')).toBe('directory_account');
  });
});
