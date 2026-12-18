import { stepAt, totpCode } from '@platform/core';
import { connect, secrets } from '@platform/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

let platform: Awaited<ReturnType<typeof startPlatform>>;
let admin: ReturnType<typeof platform.client>;
let adminId = '';
let secret = '';

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  adminId = (await admin.call('GET', '/api/auth/me')).body.id;
});

afterAll(() => platform?.stop());

const now = () => totpCode(secret, stepAt());
const next = () => totpCode(secret, stepAt() + 1);

describe('second factor', () => {
  it('asks for the password before making a secret, and switches on only with a code from the app', async () => {
    expect((await admin.call('GET', '/api/auth/2fa')).body).toEqual({ enabled: false, required: false });
    expect((await admin.call('POST', '/api/auth/2fa/setup', { password: 'wrong' })).status).toBe(401);
    const setup = await admin.call('POST', '/api/auth/2fa/setup', { password: PASSWORD });
    expect(setup.status).toBe(200);
    secret = setup.body.secret;
    expect(setup.body.uri).toContain(`secret=${secret}`);
    expect(setup.body.uri).toContain('otpauth://totp/Example%20Co:admin%40example.com');
    expect((await admin.call('GET', '/api/auth/2fa')).body.enabled).toBe(false);
    expect((await admin.call('POST', '/api/auth/2fa/enable', { code: '000000' })).body.error).toBe('invalid_code');
    expect((await admin.call('POST', '/api/auth/2fa/enable', { code: now() })).status).toBe(200);
    expect((await admin.call('GET', '/api/auth/2fa')).body.enabled).toBe(true);
    expect((await admin.call('POST', '/api/auth/2fa/enable', { code: now() })).body.error).toBe('no_setup');
  });

  it('asks for the code at sign-in, once per code, and keeps the secret sealed', async () => {
    const person = platform.client();
    expect((await person.signIn('admin@example.com')).body.error).toBe('totp_required');
    expect((await person.signIn('admin@example.com', 'wrong')).status).toBe(401);
    const login = (code?: string) => person.call('POST', '/api/auth/login', { email: 'admin@example.com', password: PASSWORD, ...(code ? { code } : {}) });
    expect((await login('000000')).body.error).toBe('invalid_credentials');
    const code = next();
    expect((await login(code)).status).toBe(201);
    expect((await login(code)).body.error).toBe('invalid_credentials');
    const database = connect(platform.config.DATABASE_URL);
    try {
      const rows = await database.db.select().from(secrets);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((row) => !row.ciphertext.includes(secret))).toBe(true);
    } finally {
      await database.close();
    }
  });

  it('needs the password and the current code to turn it off, and an administrator can clear it for someone who lost the phone', async () => {
    // A fresh secret: each code works once, and only the steps next to this one are accepted.
    expect((await admin.call('DELETE', `/api/auth/2fa/users/${adminId}`)).status).toBe(200);
    await admin.signIn('admin@example.com');
    secret = (await admin.call('POST', '/api/auth/2fa/setup', { password: PASSWORD })).body.secret;
    expect((await admin.call('POST', '/api/auth/2fa/enable', { code: now() })).status).toBe(200);
    expect((await admin.call('POST', '/api/auth/2fa/disable', { password: PASSWORD })).status).toBe(401);
    await admin.call('POST', '/api/users', { email: 'second@example.com', displayName: 'Second', role: 'operator', password: PASSWORD });
    const second = platform.client();
    await second.signIn('second@example.com');
    await second.call('POST', '/api/auth/password', { currentPassword: PASSWORD, newPassword: `${PASSWORD}-2` });
    await second.signIn('second@example.com', `${PASSWORD}-2`);
    const setup = await second.call('POST', '/api/auth/2fa/setup', { password: `${PASSWORD}-2` });
    await second.call('POST', '/api/auth/2fa/enable', { code: totpCode(setup.body.secret, stepAt()) });
    const secondId = ((await admin.call('GET', '/api/users')).body as { id: string; email: string }[]).find((user) => user.email === 'second@example.com')!.id;
    expect((await second.call('DELETE', `/api/auth/2fa/users/${adminId}`)).status).toBe(403);
    expect((await admin.call('DELETE', `/api/auth/2fa/users/${secondId}`)).status).toBe(200);
    const again = platform.client();
    expect((await again.signIn('second@example.com', `${PASSWORD}-2`)).status).toBe(200);
    expect((await admin.call('DELETE', `/api/auth/2fa/users/${'00000000-0000-4000-8000-000000000000'}`)).status).toBe(404);
    expect((await admin.call('POST', '/api/auth/2fa/disable', { password: PASSWORD, code: next() })).status).toBe(200);
    expect((await admin.call('GET', '/api/auth/2fa')).status).toBe(200);
    expect((await admin.call('GET', '/api/auth/2fa')).body.enabled).toBe(false);
  });

  it('can be required of everyone: an account without one can only set it up, and cannot turn it off after', async () => {
    expect((await admin.call('PUT', '/api/security', { requireTwoFactor: true })).status).toBe(200);
    expect((await admin.call('GET', '/api/users')).body.error).toBe('two_factor_required');
    expect((await admin.call('GET', '/api/auth/me')).body.twoFactor).toEqual({ enabled: false, required: true });
    const setup = await admin.call('POST', '/api/auth/2fa/setup', { password: PASSWORD });
    secret = setup.body.secret;
    expect((await admin.call('POST', '/api/auth/2fa/enable', { code: now() })).status).toBe(200);
    expect((await admin.call('GET', '/api/security')).body.requireTwoFactor).toBe(true);
    const again = platform.client();
    expect((await again.signIn('admin@example.com', PASSWORD, next())).status).toBe(200);
    const refused = await again.call('POST', '/api/auth/2fa/disable', { password: PASSWORD, code: totpCode(secret, stepAt() + 1) });
    expect([refused.status, refused.body.error]).toEqual([409, 'two_factor_required']);
  });
});
