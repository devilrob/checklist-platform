import { stepAt, totpCode } from '@platform/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DirectoryLoginError, type DirectoryLogin, type DirectoryLoginConfig, type DirectoryLoginFailure, escapeFilter, failureOf } from '../dist/directory-login.js';
import { PASSWORD, startPlatform } from './harness.js';

const OPS = 'CN=Ops,OU=Groups,DC=example,DC=com';
const STAFF = 'CN=Staff,OU=Groups,DC=example,DC=com';

interface Person { password: string; name: string; groups: string[]; failure?: DirectoryLoginFailure }

/** A directory that lives in memory: nothing here talks to a real server. */
class FakeLogin implements DirectoryLogin {
  people = new Map<string, Person>();
  asked: { config: DirectoryLoginConfig; secret: string; username: string }[] = [];
  down = false;
  async authenticate(config: DirectoryLoginConfig, secret: string, username: string, password: string, groupDns: string[]) {
    this.asked.push({ config, secret, username });
    if (this.down) throw new DirectoryLoginError('unreachable');
    const person = this.people.get(username.toLowerCase());
    if (!person || person.password !== password) throw new DirectoryLoginError('invalid_credentials');
    if (person.failure) throw new DirectoryLoginError(person.failure);
    return { displayName: person.name, email: username.toLowerCase(), matched: groupDns.filter((dn) => person.groups.includes(dn)) };
  }
  async test(_config: DirectoryLoginConfig, secret: string) {
    if (secret !== 'service-secret') throw new DirectoryLoginError('invalid_credentials');
    return { baseDn: 'DC=example,DC=com' };
  }
}

const fake = new FakeLogin();
let platform: Awaited<ReturnType<typeof startPlatform>>;
let admin: ReturnType<typeof platform.client>;
let opsGroup = '';

const settings = (overrides: object = {}) => ({ enabled: true, controller: 'dc1.example.com', port: null, security: 'ldaps', baseDn: 'DC=example,DC=com', bindUser: 'svc@example.com', bindPassword: 'service-secret', caCertificate: null, ...overrides });

beforeAll(async () => {
  platform = await startPlatform({ directoryLogin: fake });
  admin = platform.client();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await platform.setupCode() });
  await admin.signIn('admin@example.com');
  fake.people.set('ana@example.com', { password: 'Directory-Pass-1!', name: 'Ana Lopez', groups: [OPS, STAFF] });
  fake.people.set('bob@example.com', { password: 'Directory-Pass-2!', name: 'Bob Roe', groups: [] });
  fake.people.set('locked@example.com', { password: 'Directory-Pass-3!', name: 'Locked', groups: [OPS], failure: 'account_locked' });
});

afterAll(() => platform?.stop());

// A public test certificate: it holds no private key.
const CA = `-----BEGIN CERTIFICATE-----
MIIBZTCCAQqgAwIBAgIUEhcwCOgevy2CTm+zwNHVajHsey0wCgYIKoZIzj0EAwIw
FzEVMBMGA1UEAwwMZXhhbXBsZS50ZXN0MCAXDTI2MTIxNzE5NDIzOVoYDzIxMjYx
MTIzMTk0MjM5WjAXMRUwEwYDVQQDDAxleGFtcGxlLnRlc3QwWTATBgcqhkjOPQIB
BggqhkjOPQMBBwNCAAQ2DypoLuxDRFWFKRwBcuX9B1sZHP5EmTljddf0Bv/6jMLL
WQf/KO/BUvGiKQ5Kv9P9LgxQvn1DIbct2rOthgjsozIwMDAdBgNVHQ4EFgQU6zOt
N3IeQCevzXJKsm0A1F4/CV4wDwYDVR0TAQH/BAUwAwEB/zAKBggqhkjOPQQDAgNJ
ADBGAiEA4mWxxunXu7Nrz0T2BEopH1tF1HVcGLQQckrIqSJMoDoCIQCBOuRwdVp/
pNqyOfNrfeq0/LIIp9RPNMWPfM43UFEpEg==
-----END CERTIFICATE-----`;

describe('sign-in through the directory', () => {
  it('is off until set up, and the service password is never read back', async () => {
    expect((await platform.client().call('GET', '/api/setup')).body.directory).toBe(false);
    expect((await platform.client().call('POST', '/api/auth/login', { email: 'ana@example.com', password: 'Directory-Pass-1!' })).status).toBe(401);
    expect((await admin.call('PUT', '/api/directory-login', settings({ bindPassword: undefined }))).body.error).toBe('password_required');
    expect((await admin.call('PUT', '/api/directory-login', { ...settings(), controller: '' })).status).toBe(400);
    // The certificate is checked when it is saved.
    expect((await admin.call('PUT', '/api/directory-login', { ...settings(), caCertificate: 'not a certificate' })).body.error).toBe('invalid_certificate');
    expect((await admin.call('PUT', '/api/directory-login', { ...settings(), caCertificate: '-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----' })).body.error).toBe('invalid_certificate');
    expect((await admin.call('PUT', '/api/directory-login', { ...settings(), caCertificate: `${CA}\nextra words` })).body.error).toBe('invalid_certificate');
    expect((await admin.call('PUT', '/api/directory-login', { ...settings(), caCertificate: CA })).status).toBe(200);
    const saved = await admin.call('PUT', '/api/directory-login', settings());
    expect(saved.status).toBe(200);
    const read = await admin.call('GET', '/api/directory-login');
    expect(read.body).toMatchObject({ enabled: true, controller: 'dc1.example.com', bindPasswordSet: true });
    expect(JSON.stringify(read.body)).not.toContain('service-secret');
    expect((await admin.call('POST', '/api/directory-login/test')).body).toEqual({ ok: true, baseDn: 'DC=example,DC=com' });
    expect((await platform.client().call('GET', '/api/setup')).body.directory).toBe(true);
  });

  it('refuses a directory account that is in no linked group, then lets it in once one is linked', async () => {
    expect((await platform.client().signIn('ana@example.com', 'Directory-Pass-1!')).status).toBe(401);
    const created = await admin.call('POST', '/api/groups', { name: 'Operations', permissions: ['audit.read'], directoryGroup: OPS });
    opsGroup = created.body.id;
    const ana = platform.client();
    expect((await ana.signIn('ana@example.com', 'Directory-Pass-1!')).status).toBe(200);
    const me = (await ana.call('GET', '/api/auth/me')).body;
    expect(me).toMatchObject({ email: 'ana@example.com', displayName: 'Ana Lopez', permissions: ['audit.read'] });
    expect((await ana.call('GET', '/api/users')).status).toBe(403);
    expect(fake.asked.at(-1)).toMatchObject({ username: 'ana@example.com', secret: 'service-secret' });
    expect((await platform.client().signIn('bob@example.com', 'Directory-Pass-2!')).status).toBe(401);
    expect((await platform.client().signIn('ana@example.com', 'wrong')).body.error).toBe('invalid_credentials');
  });

  it('follows the directory at each sign-in: a group linked later, and one the person left', async () => {
    const staff = await admin.call('POST', '/api/groups', { name: 'Staff', permissions: ['groups.manage'], directoryGroup: STAFF });
    const ana = platform.client();
    await ana.signIn('ana@example.com', 'Directory-Pass-1!');
    expect((await ana.call('GET', '/api/auth/me')).body.permissions.sort()).toEqual(['audit.read', 'groups.manage']);
    fake.people.get('ana@example.com')!.groups = [STAFF];
    const again = platform.client();
    await again.signIn('ana@example.com', 'Directory-Pass-1!');
    expect((await again.call('GET', '/api/auth/me')).body.permissions).toEqual(['groups.manage']);
    expect(staff.status).toBe(201);
  });

  it('says what is wrong with the account when the directory does, and when it cannot be reached', async () => {
    const locked = await platform.client().signIn('locked@example.com', 'Directory-Pass-3!');
    expect([locked.status, locked.body.error]).toEqual([401, 'directory_account_locked']);
    fake.down = true;
    const down = await platform.client().signIn('ana@example.com', 'Directory-Pass-1!');
    expect([down.status, down.body.error]).toEqual([503, 'directory_unreachable']);
    fake.down = false;
  });

  it('keeps local accounts local, and makes a directory account use the directory for passwords and second factor', async () => {
    fake.people.set('admin@example.com', { password: 'Directory-Pass-9!', name: 'Imposter', groups: [OPS] });
    expect((await platform.client().signIn('admin@example.com', 'Directory-Pass-9!')).status).toBe(401);
    expect((await platform.client().signIn('admin@example.com')).status).toBe(200);
    const ana = platform.client();
    await ana.signIn('ana@example.com', 'Directory-Pass-1!');
    expect((await ana.call('POST', '/api/auth/password', { currentPassword: 'Directory-Pass-1!', newPassword: 'Another-Fine-Pass-7!' })).body.error).toBe('directory_password');
    expect((await ana.call('POST', '/api/auth/2fa/setup', { password: 'wrong' })).status).toBe(401);
    const setup = await ana.call('POST', '/api/auth/2fa/setup', { password: 'Directory-Pass-1!' });
    expect(setup.status).toBe(200);
    expect((await ana.call('POST', '/api/auth/2fa/enable', { code: totpCode(setup.body.secret, stepAt()) })).status).toBe(200);
    const next = platform.client();
    expect((await next.signIn('ana@example.com', 'Directory-Pass-1!')).body.error).toBe('totp_required');
    expect((await next.signIn('ana@example.com', 'Directory-Pass-1!', totpCode(setup.body.secret, stepAt() + 1))).status).toBe(200);
    const users = (await admin.call('GET', '/api/users')).body as { id: string; email: string }[];
    const anaId = users.find((user) => user.email === 'ana@example.com')!.id;
    expect((await admin.call('PATCH', `/api/users/${anaId}`, { password: 'Another-Fine-Pass-7!' })).body.error).toBe('directory_password');
    expect(opsGroup).not.toBe('');
  });
});

describe('what is typed in a filter', () => {
  it('escapes the characters that change its meaning', () => {
    expect(escapeFilter('a*(b)\\c')).toBe('a\\2a\\28b\\29\\5cc');
    expect(escapeFilter('plain@example.com')).toBe('plain@example.com');
  });

  it('reads the reason out of the server answer', () => {
    expect(failureOf(new Error('80090308: LdapErr: DSID-0C09044E, comment: AcceptSecurityContext error, data 52e, v4563'))).toBe('invalid_credentials');
    expect(failureOf(new Error('... data 533, v4563'))).toBe('account_disabled');
    expect(failureOf(new Error('... data 775, v4563'))).toBe('account_locked');
    expect(failureOf(new Error('... data 532, v4563'))).toBe('password_expired');
    expect(failureOf(new Error('... data 701, v4563'))).toBe('account_expired');
    expect(failureOf(new Error('connect ECONNREFUSED'))).toBe('unreachable');
  });
});
