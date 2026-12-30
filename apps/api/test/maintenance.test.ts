import { auditEvents, connect, loginAttempts, organizations } from '@platform/db';
import { backupDue, defaultSchedule, noState, readBackupState, runDueBackup, writeSetting } from '@platform/core';
import { eq } from 'drizzle-orm';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

let platform: Awaited<ReturnType<typeof startPlatform>>;
let admin: ReturnType<typeof platform.client>;
let database: ReturnType<typeof connect>;
let sequence = 0;

/** Writes a file with the name of a backup; no database is dumped. */
const fakeBackup = async (label: string) => {
  const directory = join(platform.config.DATA_DIR, 'backups');
  await mkdir(directory, { recursive: true });
  sequence += 1;
  const file = join(directory, `20261218-0000000${String(sequence).padStart(2, '0')}-${label}.dump`);
  await writeFile(file, 'dump');
  return file;
};

beforeAll(async () => {
  platform = await startPlatform({ backups: fakeBackup }, { PG_BIN: 'fake-bin' });
  admin = platform.client();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await platform.setupCode() });
  await admin.signIn('admin@example.com');
  database = connect(platform.config.DATABASE_URL);
});

afterAll(async () => {
  await database?.close();
  await platform?.stop();
});

const at = (hour: number, day = 18) => new Date(2026, 11, day, hour, 30);

describe('when a scheduled backup is due', () => {
  it('waits for the hour, makes one a day, and does not retry within the hour after a failure', () => {
    const schedule = { ...defaultSchedule, hour: 3 };
    expect(backupDue(at(2), schedule, noState)).toBe(false);
    expect(backupDue(at(3), schedule, noState)).toBe(true);
    expect(backupDue(at(5), { ...schedule, enabled: false }, noState)).toBe(false);
    expect(backupDue(at(5), schedule, { ...noState, lastSuccessAt: at(3).toISOString() })).toBe(false);
    expect(backupDue(at(3, 19), schedule, { ...noState, lastSuccessAt: at(3).toISOString() })).toBe(true);
    expect(backupDue(new Date(2026, 11, 18, 4, 20), schedule, { ...noState, lastAttemptAt: at(3).toISOString(), lastError: 'x' })).toBe(false);
    expect(backupDue(new Date(2026, 11, 18, 5, 35), schedule, { ...noState, lastAttemptAt: at(3).toISOString(), lastError: 'x' })).toBe(true);
  });

  it('records the result, copies to the extra folder, prunes, and says why it failed', async () => {
    const calls: string[] = [];
    const ok = { create: async () => { calls.push('create'); return '/data/a.dump'; }, prune: async (keep: number) => { calls.push(`prune ${keep}`); }, copy: async (file: string, to: string) => { calls.push(`copy ${file} ${to}`); } };
    await admin.call('PUT', '/api/system/backups/schedule', { enabled: true, hour: 0, keep: 5, extraDirectory: '/share/copies' });
    expect(await runDueBackup(database.db, at(8), ok)).toBe('done');
    expect(calls).toEqual(['create', 'copy /data/a.dump /share/copies', 'prune 5']);
    expect((await readBackupState(database.db)).lastSuccessAt).toBe(at(8).toISOString());
    expect(await runDueBackup(database.db, at(9), ok)).toBe('skipped');
    const failing = { ...ok, create: async () => { throw new Error('pg_dump failed: no disk space'); } };
    expect(await runDueBackup(database.db, at(8, 19), failing)).toBe('failed');
    const state = await readBackupState(database.db);
    expect([state.lastError, state.lastSuccessAt]).toEqual(['pg_dump failed: no disk space', at(8).toISOString()]);
    expect(await runDueBackup(database.db, new Date(2026, 11, 19, 8, 50), ok)).toBe('skipped');
    expect(await runDueBackup(database.db, new Date(2026, 11, 19, 9, 40), ok)).toBe('done');
    expect((await readBackupState(database.db)).lastError).toBeNull();
  });
});

describe('backups from the screen', () => {
  it('checks the schedule, makes, lists and deletes a backup, and audits each', async () => {
    expect((await admin.call('PUT', '/api/system/backups/schedule', { enabled: true, hour: 25, keep: 5, extraDirectory: null })).status).toBe(400);
    expect((await admin.call('PUT', '/api/system/backups/schedule', { enabled: true, hour: 4, keep: 1, extraDirectory: null })).status).toBe(400);
    expect((await admin.call('PUT', '/api/system/backups/schedule', { enabled: true, hour: 4, keep: 7, extraDirectory: null })).status).toBe(200);
    const made = await admin.call('POST', '/api/system/backups');
    expect(made.status).toBe(201);
    const listed = (await admin.call('GET', '/api/system/backups')).body;
    expect(listed.schedule).toEqual({ enabled: true, hour: 4, keep: 7, extraDirectory: null });
    expect(listed.files.map((file: { name: string }) => file.name)).toContain(made.body.name);
    expect((await admin.call('DELETE', '/api/system/backups/not-a-backup.dump')).status).toBe(404);
    expect((await admin.call('DELETE', `/api/system/backups/${encodeURIComponent('..\\..\\x.dump')}`)).status).toBe(404);
    expect((await admin.call('DELETE', `/api/system/backups/${made.body.name}`)).status).toBe(200);
    expect(await readdir(join(platform.config.DATA_DIR, 'backups'))).not.toContain(made.body.name);
    const actions = ((await admin.call('GET', '/api/audit')).body.items ?? (await admin.call('GET', '/api/audit')).body).map((event: { action: string }) => event.action);
    expect(actions).toEqual(expect.arrayContaining(['backup.schedule.updated', 'backup.created', 'backup.deleted']));
  });

  it('is only for people who manage settings', async () => {
    await admin.call('POST', '/api/users', { email: 'viewer@example.com', displayName: 'Viewer', role: 'viewer', password: PASSWORD });
    const viewer = platform.client();
    await viewer.signIn('viewer@example.com');
    await viewer.call('POST', '/api/auth/password', { currentPassword: PASSWORD, newPassword: `${PASSWORD}-2` });
    await viewer.signIn('viewer@example.com', `${PASSWORD}-2`);
    expect((await viewer.call('GET', '/api/system/backups')).status).toBe(403);
    expect((await viewer.call('POST', '/api/system/backups')).status).toBe(403);
    expect((await viewer.call('POST', '/api/system/retention/run', { dryRun: false })).status).toBe(403);
  });
});

describe('retention', () => {
  it('counts first, and deletes only audit events older than the company keeps', async () => {
    const [org] = await database.db.select().from(organizations);
    const old = new Date(Date.now() - 400 * 86_400_000);
    const recent = new Date(Date.now() - 10 * 86_400_000);
    await database.db.insert(auditEvents).values([
      { orgId: org!.id, actor: 'a', action: 'old.one', requestId: 'r', at: old },
      { orgId: org!.id, actor: 'a', action: 'old.two', requestId: 'r', at: old },
      { orgId: org!.id, actor: 'a', action: 'recent', requestId: 'r', at: recent },
    ]);
    await database.db.insert(loginAttempts).values({ key: 'p|old|1.1.1.1', at: old });
    expect((await admin.call('GET', '/api/system/retention')).body).toMatchObject({ auditDays: 365, lastRun: null });
    const preview = await admin.call('POST', '/api/system/retention/run', {});
    expect(preview.body.dryRun).toBe(true);
    expect(preview.body.organizations[0].auditEvents).toBe(2);
    expect(preview.body.loginAttempts).toBe(1);
    const count = async (action: string) => (await database.db.select().from(auditEvents).where(eq(auditEvents.action, action))).length;
    expect(await count('old.one')).toBe(1);
    expect((await admin.call('PUT', '/api/system/retention', { auditDays: 364 })).status).toBe(400);
    expect((await admin.call('PUT', '/api/system/retention', { auditDays: 365 })).status).toBe(200);
    const done = await admin.call('POST', '/api/system/retention/run', { dryRun: false });
    expect(done.body.organizations[0].auditEvents).toBe(2);
    expect([await count('old.one'), await count('old.two'), await count('recent')]).toEqual([0, 0, 1]);
    expect((await admin.call('GET', '/api/system/retention')).body.lastRun.dryRun).toBe(false);
    // Chosen when less than a year was allowed: nothing younger than a year goes.
    await writeSetting(database.db, org!.id, 'platform.retention', { auditDays: 30 });
    expect((await admin.call('GET', '/api/system/retention')).body.auditDays).toBe(365);
    expect((await admin.call('POST', '/api/system/retention/run', {})).body.organizations[0].auditEvents).toBe(0);
  });
});
