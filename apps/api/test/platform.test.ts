import { createLogger, hashPassword, loadConfig, SecretStore } from '@platform/core';
import { connect, organizations, secrets, settings } from '@platform/db';
import { updatePaths } from '@platform/ops';
import { startWorker } from '@platform/worker';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createServer, type Server } from 'node:net';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

let platform: Awaited<ReturnType<typeof startPlatform>>;
let admin: ReturnType<Awaited<ReturnType<typeof startPlatform>>['client']>;

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
});
afterAll(() => platform?.stop());

const owner = { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD };

describe('first run', () => {
  it('needs the code from the server to create the administrator, once', async () => {
    expect((await admin.call('GET', '/api/setup')).body).toEqual({ needsSetup: true, directory: false });
    expect((await admin.call('POST', '/api/setup', { ...owner, code: 'guess' })).status).toBe(403);
    const code = await platform.setupCode();
    expect((await admin.call('POST', '/api/setup', { ...owner, code })).status).toBe(201);
    expect((await admin.call('GET', '/api/setup')).body).toEqual({ needsSetup: false, directory: false });
    expect((await admin.call('POST', '/api/setup', { ...owner, code })).status).toBe(409);
  });
});

describe('access', () => {
  it('reports health and tags every response with a request id', async () => {
    const health = await platform.client().call('GET', '/api/health');
    expect(health.body).toEqual({ status: 'ok' });
    expect(health.headers['x-request-id']).toBeTruthy();
    expect(health.headers['content-security-policy']).toContain("default-src 'self'");
  });

  it('refuses anonymous calls and wrong passwords', async () => {
    const stranger = platform.client();
    expect((await stranger.call('GET', '/api/users')).status).toBe(401);
    expect((await stranger.signIn(owner.email, 'wrong')).body.error).toBe('invalid_credentials');
  });

  it('requires the CSRF header to change anything', async () => {
    await admin.signIn(owner.email);
    const forged = await admin.call('POST', '/api/auth/logout', undefined, { 'x-csrf-token': 'forged' });
    expect(forged.body.error).toBe('csrf');
    const crossSite = await platform.client().call('POST', '/api/auth/login', { email: owner.email, password: PASSWORD }, { 'x-platform-client': '' });
    expect(crossSite.status).toBe(403);
  });

  it('locks an account and address after repeated failures', async () => {
    const attacker = platform.client();
    for (let attempt = 0; attempt < 5; attempt += 1) await attacker.signIn('nobody@example.com', 'wrong');
    expect((await attacker.signIn('nobody@example.com', 'wrong')).status).toBe(429);
  });

  it('applies the same limit to guesses sent at once', async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => platform.client().signIn('burst@example.com', 'wrong')));
    expect(results.filter((result) => result.status === 401).length).toBeLessThanOrEqual(5);
  });

  it('answers a malformed body as a client error', async () => {
    const broken = await admin.raw('/api/auth/login', '{"email":');
    expect(broken).toBe(400);
  });
});

describe('a password change during a sign-in', () => {
  it('does not leave a session for the old password', async () => {
    const created = await admin.call('POST', '/api/users', { email: 'race@example.com', displayName: 'Race', role: 'viewer', password: PASSWORD });
    const other = new pg.Client({ connectionString: platform.config.DATABASE_URL });
    await other.connect();
    try {
      // The change is written but not committed: the sign-in still reads the old password.
      await other.query('begin');
      await other.query('update users set password_hash = $1 where id = $2', [await hashPassword(`${PASSWORD}-new`), created.body.id]);
      const login = platform.client().signIn('race@example.com');
      await expect
        .poll(async () => (await other.query("select count(*)::int as n from pg_stat_activity where wait_event_type = 'Lock'")).rows[0].n)
        .toBeGreaterThan(0);
      await other.query('commit');
      expect((await login).status).toBe(401);
      const left = await other.query('select 1 from sessions where user_id = $1', [created.body.id]);
      expect(left.rowCount).toBe(0);
    } finally {
      await other.end();
    }
  });
});

describe('users and roles', () => {
  it('makes a new user change the password and limits what the role can do', async () => {
    const created = await admin.call('POST', '/api/users', { email: 'viewer@example.com', displayName: 'Viewer', role: 'viewer', password: PASSWORD });
    expect(created.status).toBe(201);
    expect((await admin.call('POST', '/api/users', { email: 'VIEWER@example.com', displayName: 'Again', role: 'viewer', password: PASSWORD })).status).toBe(409);

    const viewer = platform.client();
    expect((await viewer.signIn('viewer@example.com')).body.mustChangePassword).toBe(true);
    expect((await viewer.call('GET', '/api/knowledge/articles')).body.error).toBe('password_change_required');
    expect((await viewer.call('POST', '/api/auth/password', { currentPassword: PASSWORD, newPassword: `${PASSWORD}-2` })).status).toBe(201);

    expect((await viewer.call('GET', '/api/knowledge/articles')).status).toBe(200);
    expect((await viewer.call('POST', '/api/knowledge/articles', {})).status).toBe(403);
    expect((await viewer.call('GET', '/api/users')).status).toBe(403);

    // Disabling the account ends its open session.
    await admin.call('PATCH', `/api/users/${created.body.id}`, { active: false });
    expect((await viewer.call('GET', '/api/knowledge/articles')).status).toBe(401);
  });

  it('keeps at least one active administrator', async () => {
    const me = (await admin.call('GET', '/api/auth/me')).body;
    const demoted = await admin.call('PATCH', `/api/users/${me.id}`, { role: 'viewer' });
    expect(demoted.body.error).toBe('last_administrator');
  });

  it('records who did what', async () => {
    const events = (await admin.call('GET', '/api/audit')).body as { action: string; actor: string; requestId: string }[];
    expect(events.map((event) => event.action)).toEqual(expect.arrayContaining(['setup.completed', 'user.created', 'user.updated']));
    expect(events.every((event) => event.requestId && event.actor)).toBe(true);
  });
});

describe('module switch', () => {
  it('makes a module disappear while the company has it switched off', async () => {
    await admin.call('PUT', '/api/settings/modules/knowledge-base', { enabled: false });
    expect((await admin.call('GET', '/api/knowledge/articles')).body.error).toBe('module_disabled');
    expect((await admin.call('GET', '/api/auth/me')).body.modules).not.toContain('knowledge-base');
    await admin.call('PUT', '/api/settings/modules/knowledge-base', { enabled: true });
  });
});

describe('mail settings', () => {
  let smtp: Server;
  const received: string[] = [];

  beforeAll(async () => {
    smtp = createServer((socket) => {
      let inData = false;
      socket.write('220 test\r\n');
      socket.on('data', (chunk) => {
        const text = chunk.toString();
        if (inData) {
          received.push(text);
          if (text.endsWith('\r\n.\r\n')) {
            inData = false;
            socket.write('250 queued\r\n');
          }
          return;
        }
        if (text.startsWith('DATA')) {
          inData = true;
          socket.write('354 go\r\n');
        } else if (text.startsWith('QUIT')) socket.end('221 bye\r\n');
        else socket.write('250 ok\r\n');
      });
    });
    await new Promise<void>((resolve) => smtp.listen(0, '127.0.0.1', resolve));
  });
  afterAll(() => void smtp.close());

  const profile = () => ({ host: '127.0.0.1', port: (smtp.address() as { port: number }).port, security: 'none', username: '', from: 'it@example.com' });

  it('never returns the password and asks for it again when the server changes', async () => {
    await admin.call('PUT', '/api/settings/mail', { ...profile(), password: 'smtp-test-secret' });
    const read = await admin.call('GET', '/api/settings/mail');
    expect(read.body.passwordConfigured).toBe(true);
    expect(JSON.stringify(read.body)).not.toContain('smtp-test-secret');
    expect((await admin.call('PUT', '/api/settings/mail', { ...profile(), host: 'mail.example.com' })).body.error).toBe('password_required_for_new_server');
    await admin.call('PUT', '/api/settings/mail', { ...profile(), password: '' });
    expect((await admin.call('GET', '/api/settings/mail')).body.passwordConfigured).toBe(false);
  });

  it('keeps each password with the server it was typed for', async () => {
    const database = connect(platform.config.DATABASE_URL);
    const stored = async () => (await database.db.select().from(secrets)).map((row) => row.key);
    try {
      await admin.call('PUT', '/api/settings/mail', { ...profile(), password: 'first-secret' });
      const [first] = await stored();
      await admin.call('PUT', '/api/settings/mail', { ...profile(), host: 'mail.example.com', password: 'second-secret' });
      const after = await stored();
      expect(after).toHaveLength(1);
      expect(after[0]).not.toBe(first);

      // A job holding a profile whose password is gone fails instead of borrowing another one.
      await database.db.delete(secrets);
      const worker = await startWorker(platform.config, createLogger('silent'));
      try {
        await admin.call('POST', '/api/settings/mail/test', { to: 'someone@example.com' });
        await expect.poll(async () => (await admin.call('GET', '/api/settings/mail')).body.lastTest.status, { timeout: 20_000 }).toBe('failed');
      } finally {
        await worker.stop();
      }
      await admin.call('PUT', '/api/settings/mail', { ...profile(), password: '' });
    } finally {
      await database.close();
    }
  });

  it('keeps the profile pointing at a stored password when saves overlap', async () => {
    const database = connect(platform.config.DATABASE_URL);
    try {
      await admin.call('PUT', '/api/settings/mail', { ...profile(), password: 'start-secret' });
      for (let round = 0; round < 5; round += 1) {
        await Promise.all([
          admin.call('PUT', '/api/settings/mail', { ...profile(), password: `secret-${round}` }),
          admin.call('PUT', '/api/settings/mail', { ...profile(), username: `user-${round}` }),
          admin.call('PUT', '/api/settings/mail', { ...profile(), password: `other-${round}` }),
        ]);
        const [row] = (await database.db.select().from(settings)).filter((item) => item.key === 'smtp');
        const keys = (await database.db.select().from(secrets)).map((item) => item.key);
        expect(keys).toEqual([(row!.value as { passwordRef: string }).passwordRef]);
      }
      await admin.call('PUT', '/api/settings/mail', { ...profile(), password: '' });
    } finally {
      await database.close();
    }
  });

  it('sends the test email from the worker and reports the result', async () => {
    const worker = await startWorker(platform.config, createLogger('silent'));
    try {
      expect((await admin.call('POST', '/api/settings/mail/test', { to: 'someone@example.com' })).status).toBe(201);
      await expect
        .poll(async () => (await admin.call('GET', '/api/settings/mail')).body.lastTest.status, { timeout: 20_000 })
        .toBe('sent');
      expect(received.join('')).toContain('Subject: Test email');
    } finally {
      await worker.stop();
    }
  });
});

describe('system status', () => {
  const status = async () => (await admin.call('GET', '/api/system/status')).body;

  it('says whether the worker is alive and announces only newer releases', async () => {
    const worker = await startWorker(platform.config, createLogger('silent'));
    try {
      expect(await status()).toMatchObject({ workerRunning: true, backupsEnabled: false, lastBackupAt: null, availableVersion: null });
    } finally {
      await worker.stop();
    }
    await mkdir(platform.config.UPDATE_SOURCE, { recursive: true });
    const publish = (version: string) => writeFile(join(platform.config.UPDATE_SOURCE, 'latest.json'), JSON.stringify({ version }));
    await publish('0.9.0');
    expect((await status()).availableVersion).toBeNull();
    await publish('99.0.0');
    expect((await status()).availableVersion).toBe('99.0.0');
  });

  it('only queues an update when updates are set up, the updater runs and none is in progress', async () => {
    const files = updatePaths(platform.config.DATA_DIR);
    await rm(files.dir, { recursive: true, force: true });
    expect((await admin.call('GET', '/api/system/updates')).body).toMatchObject({ configured: false, updaterRunning: false, checkFailed: false, progress: null });
    // "Check now" answers in the same shape and is for administrators only.
    expect((await admin.call('POST', '/api/system/updates/check')).body).toMatchObject({ configured: false, checkFailed: false });
    expect((await admin.call('POST', '/api/system/updates/install')).body).toMatchObject({ error: 'updates_not_configured' });
    // Set up for this test only; nothing here asks GitHub.
    Object.assign(platform.config, { UPDATE_REPOSITORY: 'owner/name', UPDATE_TOKEN: 'read-only-token' });
    try {
      const refused = await admin.call('POST', '/api/system/updates/install');
      expect([refused.status, refused.body]).toEqual([503, expect.objectContaining({ error: 'updater_not_running' })]);
      await mkdir(files.dir, { recursive: true });
      await writeFile(files.heartbeat, JSON.stringify({ at: new Date().toISOString() }));
      const queued = await admin.call('POST', '/api/system/updates/install');
      expect([queued.status, queued.body]).toEqual([202, { queued: true, id: expect.any(String) }]);
      // The request names nobody's version or path: only who asked.
      expect(JSON.parse(await readFile(files.request, 'utf8'))).toEqual({ id: expect.any(String), action: 'update', requestedBy: 'admin@example.com', requestedAt: expect.any(String) });
      expect((await admin.call('POST', '/api/system/updates/install')).status).toBe(409);
      const audit = (await admin.call('GET', '/api/audit')).body as { items?: { action: string }[] };
      expect(JSON.stringify(audit)).toContain('system.update.requested');
    } finally {
      Object.assign(platform.config, { UPDATE_REPOSITORY: '', UPDATE_TOKEN: '' });
      await rm(files.dir, { recursive: true, force: true });
    }
  });

  it('refuses to serve the network without a certificate', () => {
    const base = { DATABASE_URL: platform.config.DATABASE_URL, APP_MASTER_KEY: platform.config.APP_MASTER_KEY, HOST: '0.0.0.0' };
    expect(() => loadConfig(base)).toThrow('TLS_PFX_PATH');
    expect(loadConfig({ ...base, TLS_PFX_PATH: 'server.pfx' }).HOST).toBe('0.0.0.0');
    expect(loadConfig({ ...base, HOST: '127.0.0.1' }).HOST).toBe('127.0.0.1');
  });
});

describe('secret store', () => {
  it('binds a secret to its owner and reads it with the previous key while rotating', async () => {
    const database = connect(platform.config.DATABASE_URL);
    try {
      const [organization] = await database.db.select().from(organizations);
      const oldKey = platform.config.APP_MASTER_KEY;
      const newKey = randomBytes(32).toString('base64');
      await new SecretStore(database.db, oldKey).set(organization!.id, 'token', 'value-1');
      expect(await new SecretStore(database.db, newKey, oldKey).get(organization!.id, 'token')).toBe('value-1');
      await expect(new SecretStore(database.db, newKey).get(organization!.id, 'token')).rejects.toThrow('master key');

      const [row] = await database.db.select().from(secrets);
      expect(row!.ciphertext).not.toContain('value-1');
      const [other] = await database.db.insert(organizations).values({ id: randomUUID(), name: 'Other' }).returning();
      await database.db.insert(secrets).values({ orgId: other!.id, key: 'token', ciphertext: row!.ciphertext });
      await expect(new SecretStore(database.db, oldKey).get(other!.id, 'token')).rejects.toThrow();
    } finally {
      await database.close();
    }
  });
});
