import { stepAt, totpCode } from '@platform/core';
import { connect, users } from '@platform/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DirectoryLoginError, type DirectoryLogin, type DirectoryLoginConfig, type DirectoryLoginFailure, domainOf, escapeFilter, failureOf, LdapDirectoryLogin } from '../dist/directory-login.js';
import { PASSWORD, startPlatform } from './harness.js';
import { startLdap } from './ldap-server.js';

const OPS = 'CN=Ops,OU=Groups,DC=example,DC=com';
const STAFF = 'CN=Staff,OU=Groups,DC=example,DC=com';

interface Person { password: string; name: string; groups: string[]; username?: string; failure?: DirectoryLoginFailure }

/** A directory that lives in memory: nothing here talks to a real server. */
class FakeLogin implements DirectoryLogin {
  people = new Map<string, Person>();
  asked: { config: DirectoryLoginConfig; secret: string; username: string }[] = [];
  down = false;
  private find(typed: string) {
    return [...this.people].find(([email, person]) => email === typed || person.username === typed);
  }
  async authenticate(config: DirectoryLoginConfig, secret: string, username: string, password: string, groupDns: string[]) {
    this.asked.push({ config, secret, username });
    if (this.down) throw new DirectoryLoginError('unreachable');
    const [email, person] = this.find(username) ?? [];
    if (!email || !person || person.password !== password) throw new DirectoryLoginError('invalid_credentials');
    if (person.failure) throw new DirectoryLoginError(person.failure);
    return { displayName: person.name, email, matched: groupDns.filter((dn) => person.groups.includes(dn)) };
  }
  async test(_config: DirectoryLoginConfig, secret: string, username: string, groupDns: string[]) {
    if (secret !== 'service-secret') throw new DirectoryLoginError('service_account');
    const [email, person] = this.find(username) ?? [];
    if (!email || !person) return { baseDn: 'DC=example,DC=com', person: null, missing: username ? { why: 'nobody' as const, at: '' } : null };
    return { baseDn: 'DC=example,DC=com', missing: null, person: { displayName: person.name, email, matched: groupDns.filter((dn) => person.groups.includes(dn)) } };
  }
  async searchGroups(_config: DirectoryLoginConfig, _secret: string, wanted: string) {
    return [OPS, STAFF].filter((dn) => dn.toLowerCase().includes(wanted.toLowerCase())).map((dn) => ({ dn, name: dn, description: '' }));
  }
}

const fake = new FakeLogin();
let platform: Awaited<ReturnType<typeof startPlatform>>;
let admin: ReturnType<typeof platform.client>;
let opsGroup = '';

const settings = (overrides: object = {}) => ({ enabled: true, controller: 'dc1.example.com', port: null, security: 'ldaps', baseDn: 'DC=example,DC=com', bindUser: 'svc@example.com', bindPassword: 'service-secret', caCertificate: null, ...overrides });

/** Which directory group gives which group here. */
const link = (...links: [string, string][]) => admin.call('PUT', '/api/directory-login/groups', { links: links.map(([dn, groupId]) => ({ dn, groupId })) });

beforeAll(async () => {
  platform = await startPlatform({ directoryLogin: fake });
  admin = platform.client();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await platform.setupCode() });
  await admin.signIn('admin@example.com');
  fake.people.set('ana@example.com', { password: 'Directory-Pass-1!', name: 'Ana Lopez', groups: [OPS, STAFF], username: 'alopez' });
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
    // Pasted where lines are lost, it is still the same certificate and is kept with its lines.
    expect((await admin.call('PUT', '/api/directory-login', { ...settings(), caCertificate: CA.replace(/\n/g, '') })).body.caCertificate).toBe(CA);
    const saved = await admin.call('PUT', '/api/directory-login', settings());
    expect(saved.status).toBe(200);
    const read = await admin.call('GET', '/api/directory-login');
    expect(read.body).toMatchObject({ enabled: true, controller: 'dc1.example.com', bindPasswordSet: true });
    expect(JSON.stringify(read.body)).not.toContain('service-secret');
    expect((await admin.call('POST', '/api/directory-login/test', {})).body).toEqual({ ok: true, baseDn: 'DC=example,DC=com', links: 0, person: null, missing: null });
    expect((await platform.client().call('GET', '/api/setup')).body.directory).toBe(true);
  });

  it('tells a person with the right password that no group may come in yet, and keeps the reason', async () => {
    expect((await platform.client().signIn('alopez', 'Directory-Pass-1!')).body.error).toBe('directory_no_groups');
    expect((await platform.client().signIn('alopez', 'wrong')).body.error).toBe('invalid_credentials');
    const audit = await admin.call('GET', '/api/audit?action=auth.directory');
    expect(JSON.stringify(audit.body)).toContain('no_groups');
  });

  it('refuses a directory account that is in no linked group, then lets it in once one is linked', async () => {
    expect((await platform.client().signIn('ana@example.com', 'Directory-Pass-1!')).status).toBe(401);
    const created = await admin.call('POST', '/api/groups', { name: 'Operations', permissions: ['audit.read'] });
    opsGroup = created.body.id;
    await link([OPS, opsGroup]);
    expect((await admin.call('GET', '/api/groups')).body.find((group: { id: string }) => group.id === opsGroup).directoryGroups).toEqual([OPS]);
    expect((await admin.call('PUT', '/api/directory-login/groups', { links: [{ dn: OPS, groupId: '00000000-0000-4000-8000-000000000000' }] })).status).toBe(400);
    expect((await admin.call('POST', '/api/directory-login/groups/search', { text: 'staff' })).body).toMatchObject({ ok: true, groups: [{ dn: STAFF }] });
    const ana = platform.client();
    // By the username of their computer, or by their email: it is the same account.
    expect((await ana.signIn('alopez', 'Directory-Pass-1!')).status).toBe(200);
    expect((await ana.signIn('ana@example.com', 'Directory-Pass-1!')).status).toBe(200);
    expect((await admin.call('GET', '/api/users')).body.filter((user: { email: string }) => user.email.startsWith('ana'))).toMatchObject([{ email: 'ana@example.com', directory: true }]);
    const me = (await ana.call('GET', '/api/auth/me')).body;
    expect(me).toMatchObject({ email: 'ana@example.com', displayName: 'Ana Lopez', permissions: ['audit.read'] });
    expect((await ana.call('GET', '/api/users')).status).toBe(403);
    expect(fake.asked.at(-1)).toMatchObject({ username: 'ana@example.com', secret: 'service-secret' });
    expect((await platform.client().signIn('bob@example.com', 'Directory-Pass-2!')).status).toBe(401);
    expect((await platform.client().signIn('ana@example.com', 'wrong')).body.error).toBe('invalid_credentials');
  });

  it('follows the directory at each sign-in: a group linked later, and one the person left', async () => {
    const staff = await admin.call('POST', '/api/groups', { name: 'Staff', permissions: ['groups.manage'] });
    await link([OPS, opsGroup], [STAFF, staff.body.id]);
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
    expect((await admin.call('POST', '/api/directory-login/test', { username: 'admin@example.com' })).body.person).toMatchObject({ local: true, groups: ['Operations'] });
    expect((await admin.call('POST', '/api/directory-login/test', { username: 'nobody' })).body).toMatchObject({ ok: true, person: null, missing: { why: 'nobody' } });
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

describe('moving an account between its own password and the directory', () => {
  it('works both ways, and always leaves an administrator who does not need the directory', async () => {
    await admin.call('POST', '/api/users', { email: 'eva@example.com', displayName: 'Eva', role: 'viewer', password: PASSWORD });
    fake.people.set('eva@example.com', { password: 'Directory-Pass-5!', name: 'Eva Roe', groups: [OPS], username: 'eroe' });
    // The right directory password says what is in the way.
    expect((await platform.client().signIn('eroe', 'Directory-Pass-5!')).body.error).toBe('directory_local_account');
    const users = (await admin.call('GET', '/api/users')).body as { id: string; email: string }[];
    const idOf = (email: string) => users.find((user) => user.email === email)!.id;
    expect((await admin.call('PATCH', `/api/users/${idOf('admin@example.com')}`, { directory: true })).body.error).toBe('last_local_administrator');
    expect((await admin.call('PATCH', `/api/users/${idOf('eva@example.com')}`, { directory: true })).status).toBe(200);
    expect((await platform.client().signIn('eva@example.com', PASSWORD)).status).toBe(401);
    expect((await platform.client().signIn('eroe', 'Directory-Pass-5!')).status).toBe(200);
    expect((await admin.call('PATCH', `/api/users/${idOf('eva@example.com')}`, { directory: false })).body.error).toBe('password_needed');
    expect((await admin.call('PATCH', `/api/users/${idOf('eva@example.com')}`, { directory: false, password: PASSWORD })).status).toBe(200);
    expect((await platform.client().signIn('eva@example.com', PASSWORD)).status).toBe(200);
  });
});

describe('deleting an account', () => {
  it('takes away its sessions and groups, keeps the history, and lets the person come in again only through a linked group', async () => {
    const idOf = async (email: string) => ((await admin.call('GET', '/api/users')).body as { id: string; email: string }[]).find((user) => user.email === email)?.id;
    const ana = platform.client();
    await admin.call('POST', '/api/users', { email: 'gone@example.com', displayName: 'Gone', role: 'operator', password: PASSWORD });
    const gone = platform.client();
    await gone.signIn('gone@example.com', PASSWORD);
    const id = await idOf('gone@example.com');
    expect((await gone.call('DELETE', `/api/users/${await idOf('admin@example.com')}`)).status).toBe(403);
    expect((await admin.call('DELETE', `/api/users/${id}`)).status).toBe(200);
    expect(await idOf('gone@example.com')).toBeUndefined();
    expect((await gone.call('GET', '/api/auth/me')).status).toBe(401);
    expect((await platform.client().signIn('gone@example.com', PASSWORD)).status).toBe(401);
    expect((await admin.call('DELETE', `/api/users/${id}`)).status).toBe(404);
    expect(JSON.stringify((await admin.call('GET', '/api/audit?action=user.deleted')).body)).toContain('gone@example.com');
    // The address is free again.
    expect((await admin.call('POST', '/api/users', { email: 'gone@example.com', displayName: 'Gone', role: 'viewer', password: PASSWORD })).status).toBe(201);
    // Deleted here, but still in a linked group there: the directory brings the person back, without the old second factor.
    fake.people.get('ana@example.com')!.groups = [OPS];
    expect((await admin.call('DELETE', `/api/users/${await idOf('ana@example.com')}`)).status).toBe(200);
    expect((await ana.signIn('ana@example.com', 'Directory-Pass-1!')).status).toBe(200);
  });

  it('never takes your own, nor the last administrator who does not need the directory', async () => {
    const list = async () => (await admin.call('GET', '/api/users')).body as { id: string; email: string }[];
    const mine = (await list()).find((user) => user.email === 'admin@example.com')!.id;
    expect((await admin.call('DELETE', `/api/users/${mine}`)).body.error).toBe('own_account');
    const administrators = ((await admin.call('GET', '/api/groups')).body as { id: string; role: string | null }[]).find((group) => group.role === 'admin')!.id;
    await link([OPS, administrators]);
    const ana = platform.client();
    expect((await ana.signIn('ana@example.com', 'Directory-Pass-1!')).status).toBe(200);
    // Ana manages accounts now, but only through the directory: the last one with a password stays, whichever way it is tried.
    expect((await ana.call('DELETE', `/api/users/${mine}`)).body.error).toBe('last_local_administrator');
    expect((await ana.call('PATCH', `/api/users/${mine}`, { active: false })).body.error).toBe('last_local_administrator');
    expect((await ana.call('PATCH', `/api/users/${mine}`, { role: 'viewer' })).body.error).toBe('last_local_administrator');
    await link([OPS, opsGroup]);
  });
});

describe('a sign-in under way while its account moves to the directory', () => {
  it('gives no session for the password it no longer uses', async () => {
    await admin.call('POST', '/api/users', { email: 'late@example.com', displayName: 'Late', role: 'viewer', password: PASSWORD });
    const database = connect(platform.config.DATABASE_URL);
    try {
      let signing!: ReturnType<ReturnType<typeof platform.client>['signIn']>;
      await database.db.transaction(async (tx) => {
        await tx.update(users).set({ directory: true }).where(eq(users.email, 'late@example.com'));
        signing = platform.client().signIn('late@example.com', PASSWORD);
        // It has checked the password and waits for the account, which this holds.
        await expect.poll(async () => (await database.db.execute(sql`select 1 from pg_stat_activity where wait_event_type = 'Lock' and query like '%for share%'`)).rows.length, { timeout: 20_000 }).toBeGreaterThan(0);
      });
      expect((await signing).status).toBe(401);
    } finally {
      await database.close();
    }
  });
});

describe('the real client against a server', () => {
  const SERVICE = 'CN=Lookup,OU=Services,DC=example,DC=com';
  const ANA = 'CN=Lopez\\, Ana,OU=People,DC=example,DC=com';
  const people = [
    { dn: ANA, attributes: { displayName: 'Ana Lopez', mail: 'Ana@example.com', userPrincipalName: 'alopez@corp.example.com', sAMAccountName: 'alopez', proxyAddresses: 'smtp:ana.lopez@example.org' } },
    { dn: 'CN=Leo Diaz,OU=People,DC=example,DC=com', attributes: { displayName: 'Leo Diaz', mail: 'leo@example.org', userPrincipalName: 'ldiaz@example.org', sAMAccountName: 'ldiaz' } },
    { dn: 'CN=Twin A,DC=example,DC=com', attributes: { mail: 'twin@example.com', userPrincipalName: 'a@example.com', sAMAccountName: 'a' } },
    { dn: 'CN=Twin B,DC=example,DC=com', attributes: { mail: 'twin@example.com', userPrincipalName: 'b@example.com', sAMAccountName: 'b' } },
  ];
  let server: Awaited<ReturnType<typeof startLdap>>;
  const login = new LdapDirectoryLogin();
  const config = (overrides: Partial<DirectoryLoginConfig> = {}): DirectoryLoginConfig => ({ enabled: true, controller: '127.0.0.1', port: server.port, security: 'none', certificateName: '', baseDn: 'DC=example,DC=com', bindUser: SERVICE, caCertificate: null, ...overrides });
  beforeAll(async () => {
    server = await startLdap({ [SERVICE]: 'secret', [ANA]: 'Pass-1' }, ({ base, scope, filter }) => {
      if (filter.includes('objectCategory=group')) return [{ dn: OPS, attributes: { cn: 'Ops', description: 'Operations team' } }];
      if (scope === 0 && base === '') return [{ dn: '', attributes: { defaultNamingContext: 'DC=example,DC=com' } }];
      if (scope === 0) return base === ANA && filter.includes(':nested=') && filter.includes(OPS) ? [people[0]!] : [];
      const wanted = [...filter.matchAll(/\((userPrincipalName|mail|sAMAccountName|proxyAddresses)=([^)]+)\)/g)];
      return people.filter((person) => person.dn.endsWith(base) && wanted.some(([, key, value]) => (person.attributes as Record<string, string>)[key!]?.toLowerCase() === value!.toLowerCase()));
    });
  });
  afterAll(() => server.stop());

  it('finds a person by username, short domain, sign-in name or email, and checks the password of that person', async () => {
    for (const typed of ['alopez', 'example\\alopez', 'alopez@corp.example.com', 'ana@example.com', 'ana.lopez@example.org', 'alopez@example.com']) {
      expect(await login.authenticate(config(), 'secret', typed, 'Pass-1', [OPS, STAFF])).toEqual({ displayName: 'Ana Lopez', email: 'ana@example.com', matched: [OPS] });
      expect(server.binds.at(-1)).toBe(ANA);
    }
    await expect(login.authenticate(config(), 'secret', 'alopez', 'wrong', [OPS])).rejects.toMatchObject({ code: 'invalid_credentials' });
    await expect(login.authenticate(config(), 'secret', 'alopez', '', [OPS])).rejects.toMatchObject({ code: 'invalid_credentials' });
    await expect(login.authenticate(config(), 'secret', 'nobody', 'Pass-1', [OPS])).rejects.toMatchObject({ code: 'invalid_credentials' });
    // One address of two people is nobody's.
    await expect(login.authenticate(config(), 'secret', 'twin@example.com', 'Pass-1', [OPS])).rejects.toMatchObject({ code: 'invalid_credentials' });
  });

  it('finds somebody whose addresses are all of another domain by username@domain, and says why nobody was found', async () => {
    const tried = async (typed: string, overrides: Partial<DirectoryLoginConfig> = {}) => login.test(config(overrides), 'secret', typed, [OPS]);
    expect((await tried('ldiaz@EXAMPLE.com')).person).toMatchObject({ displayName: 'Leo Diaz', email: 'leo@example.org' });
    expect(await tried('ldiaz@other.example')).toMatchObject({ person: null, missing: { why: 'nobody' } });
    expect(await tried('twin@example.com')).toMatchObject({ person: null, missing: { why: 'several' } });
    expect(await tried('ldiaz', { baseDn: 'OU=Office,DC=example,DC=com' })).toMatchObject({ person: null, missing: { why: 'elsewhere', at: 'CN=Leo Diaz,OU=People,DC=example,DC=com' } });
    expect(await tried('nobody', { baseDn: 'OU=Office,DC=example,DC=com' })).toMatchObject({ person: null, missing: { why: 'nobody' } });
  });

  it('says whose fault it is: the lookup account, the certificate or the network', async () => {
    await expect(login.authenticate(config(), 'other', 'alopez', 'Pass-1', [OPS])).rejects.toMatchObject({ code: 'service_account' });
    await expect(login.test(config({ port: 1 }), 'secret', '', [])).rejects.toMatchObject({ code: 'unreachable' });
    expect(failureOf(Object.assign(new Error('unable to verify the first certificate'), { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' }))).toBe('certificate');
    expect(failureOf(Object.assign(new Error('altnames'), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' }))).toBe('certificate');
  });

  it('tries a person without their password, and finds groups by name', async () => {
    expect(await login.test(config(), 'secret', 'alopez', [OPS])).toEqual({ baseDn: 'DC=example,DC=com', person: { displayName: 'Ana Lopez', email: 'ana@example.com', matched: [OPS] }, missing: null });
    expect(await login.searchGroups(config(), 'secret', 'op')).toEqual([{ dn: OPS, name: 'Ops', description: 'Operations team' }]);
    expect(domainOf('OU=People,DC=example, DC=com')).toBe('example.com');
  });
});

describe('two groups with different permissions, from the sign-in screen to the server', () => {
  const SERVICE = 'CN=Lookup,DC=example,DC=com';
  const people = [
    { dn: 'CN=Ada,DC=example,DC=com', group: OPS, attributes: { displayName: 'Ada', userPrincipalName: 'ada@example.com', sAMAccountName: 'ada' } },
    { dn: 'CN=Leo,DC=example,DC=com', group: STAFF, attributes: { displayName: 'Leo', mail: 'leo.diaz@example.org', userPrincipalName: 'leo.diaz@example.org', sAMAccountName: 'ldiaz' } },
  ];
  let server: Awaited<ReturnType<typeof startLdap>>;
  let own: Awaited<ReturnType<typeof startPlatform>>;
  beforeAll(async () => {
    server = await startLdap({ [SERVICE]: 'service-secret', [people[0]!.dn]: 'Ada-Pass-1!', [people[1]!.dn]: 'Leo-Pass-1!' }, ({ base, scope, filter }) => {
      if (scope === 0) return people.filter((person) => person.dn === base && filter.includes(`:nested=${person.group}`));
      return people.filter((person) => Object.entries(person.attributes).some(([key, value]) => filter.toLowerCase().includes(`(${key}=${value})`.toLowerCase())));
    });
    own = await startPlatform({ directoryLogin: new LdapDirectoryLogin() });
  });
  afterAll(async () => { await own?.stop(); await server?.stop(); });

  it('lets in who is only in the second one, by username or by username@domain, with what that group gives', async () => {
    const boss = own.client();
    await boss.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code: await own.setupCode() });
    await boss.signIn('admin@example.com');
    expect((await boss.call('PUT', '/api/directory-login', settings({ controller: '127.0.0.1', port: server.port, security: 'none', bindUser: SERVICE }))).status).toBe(200);
    const groups = (await boss.call('GET', '/api/groups')).body as { id: string; role: string | null }[];
    const of = (role: string) => groups.find((group) => group.role === role)!.id;
    expect((await boss.call('PUT', '/api/directory-login/groups', { links: [{ dn: OPS, groupId: of('admin') }, { dn: STAFF, groupId: of('operator') }] })).status).toBe(200);
    expect((await boss.call('POST', '/api/directory-login/test', { username: 'ldiaz@example.com' })).body).toMatchObject({ person: { displayName: 'Leo', groups: ['Operators'], local: false } });
    for (const [typed, password, role] of [['ada@example.com', 'Ada-Pass-1!', 'admin'], ['ldiaz', 'Leo-Pass-1!', 'operator'], ['ldiaz@example.com', 'Leo-Pass-1!', 'operator'], ['leo.diaz@example.org', 'Leo-Pass-1!', 'operator']] as const) {
      const person = own.client();
      expect((await person.signIn(typed, password)).status, typed).toBe(200);
      expect((await person.call('GET', '/api/auth/me')).body.role, typed).toBe(role);
    }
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
