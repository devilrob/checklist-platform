import { type Connections, realConnections, useConnections } from '@modules/provisioning/directory';
import { adKind, classifyAd, classifyGraph, protectedBy } from '@modules/provisioning/membership';
import { daily } from '@modules/provisioning/tasks';
import { SecretStore } from '@platform/core';
import { connect, organizations } from '@platform/db';
import { type CloudMemberships, DirectoryError, DryRunDirectory, FakeDirectory, FakeExchange, type GraphOutcome } from '@platform/directory';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;

const SECURITY = -2147483646;
const DISTRIBUTION = 2;
const dn = (name: string) => `CN=${name},OU=Groups,DC=example,DC=test`;
const group = (name: string, extra: object = {}) => ({ groupType: SECURITY, sid: `S-1-5-21-1-2-3-${1100 + name.length}`, adminCount: null as number | null, critical: false, ...extra });
const GUID_A = '11111111-2222-3333-4444-555555555555';
const GUID_B = '66666666-7777-8888-9999-000000000000';
const GUID_C = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

let platform: Platform;
let admin: Client;
let operator: Client;
let viewer: Client;
let database: ReturnType<typeof connect>;

const fake = new FakeDirectory();
let reads = 0;
let afterWrite: (() => void) | null = null;
const directory = {
  get simulated() { return false; },
  findUser: (identity: string) => fake.findUser(identity),
  searchGroups: (query: string, limit?: number) => fake.searchGroups(query, limit),
  groupsByDn: (dns: string[]) => fake.groupsByDn(dns),
  listOus: (query?: string) => fake.listOus(query),
  createUser: (user: Parameters<FakeDirectory['createUser']>[0]) => fake.createUser(user),
  searchUsers: (query: string) => fake.searchUsers(query),
  checkCredential: (credential: Parameters<FakeDirectory['checkCredential']>[0]) => fake.checkCredential(credential),
  async memberships(identity: string) { reads += 1; return fake.memberships(identity); },
  async addToGroups(sam: string, dns: string[], who?: typeof OPERATOR) { const result = await fake.addToGroups(sam, dns, who); afterWrite?.(); return result; },
  async removeFromGroups(sam: string, dns: string[], who?: typeof OPERATOR) { const result = await fake.removeFromGroups(sam, dns, who); afterWrite?.(); return result; },
};

const OPERATOR = { username: 'ana-admin@example.test', password: 'Operator-Secret-1' };

let cloudOff = false;
/** Reads that still show a removal as not done yet, as Microsoft does for a moment. */
let lagReads = 0;
let cloudBroken = false;
let cloudAnswer: GraphOutcome = { result: 'added' };
const cloudRemoved: string[] = [];
const cloudAdded: string[] = [];
const catalog: Record<string, CloudMemberships['groups'][number]> = {
  '12121212-3434-5656-7878-909090909090': { id: '12121212-3434-5656-7878-909090909090', name: 'Project room', type: 'M365Group', dynamic: false, syncedFromAd: false },
  '13131313-3434-5656-7878-909090909090': { id: '13131313-3434-5656-7878-909090909090', name: 'By rule', type: 'M365Group', dynamic: true, syncedFromAd: false },
};
let cloudGroups: CloudMemberships | null = null;
const fakeExchange = new FakeExchange();
const connections: Connections = {
  async exchange(_org, settings) {
    return settings.exchangeAppId ? fakeExchange : null;
  },
  async directory(_org, settings) {
    return settings.mode === 'live' ? directory : new DryRunDirectory(directory);
  },
  async cloud() {
    if (cloudOff) return null;
    return {
      addMember: async (_upn: string, id: string) => { cloudAdded.push(id); cloudGroups!.direct.push(id); if (!cloudGroups!.groups.some((entry) => entry.id === id)) cloudGroups!.groups.push(catalog[id]!); return { result: 'added' } as GraphOutcome; },
      group: async (id: string) => catalog[id] ?? null,
      searchGroups: async () => Object.values(catalog),
      removeMember: async (_upn: string, id: string) => { cloudRemoved.push(id); afterWrite?.(); if (cloudAnswer.result === 'added') cloudGroups!.direct = cloudGroups!.direct.filter((entry) => entry !== id); return cloudAnswer; },
      memberships: async () => {
        if (cloudBroken) throw new Error('Microsoft is down');
        if (lagReads > 0 && cloudGroups) { lagReads -= 1; return { ...cloudGroups, direct: [...cloudGroups.direct, GUID_A] }; }
        return cloudGroups;
      },
    };
  },
};

async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: platform.config.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

const resetCloud = () => {
  cloudGroups = {
    userId: 'u1', upn: 'ana@example.test', direct: [GUID_A, GUID_B, GUID_C],
    groups: [
      { id: GUID_A, name: 'All staff', type: 'CloudSecurityGroup', dynamic: false, syncedFromAd: false },
      { id: GUID_B, name: 'Everyone', type: 'M365Group', dynamic: true, syncedFromAd: false },
      { id: GUID_C, name: 'Synced', type: 'CloudSecurityGroup', dynamic: false, syncedFromAd: true },
      { id: '99999999-9999-9999-9999-999999999999', name: 'Parent', type: 'CloudSecurityGroup', dynamic: false, syncedFromAd: false },
    ],
  };
};

const resetDirectory = () => {
  fake.users.clear();
  fake.groups.clear();
  fake.inherited.clear();
  fake.primaryGroup.clear();
  fake.removed = [];
  fake.added = [];
  fake.addGroup(dn('Sales'), group('Sales')).addGroup(dn('Finance'), group('Finance', { groupType: DISTRIBUTION })).addGroup(dn('Domain Admins'), group('Domain Admins', { adminCount: 1 }))
    .addGroup(dn('Helpdesk Ops'), group('Helpdesk Ops', { adminCount: 1 })).addGroup(dn('Parent'), group('Parent')).addGroup(dn('Domain Users'), group('Domain Users', { sid: 'S-1-5-21-1-2-3-513' }))
    .addGroup(dn('Marketing'), group('Marketing')).addGroup(dn('Odd'), group('Odd', { groupType: 0 }));
  fake.addUser({ sam: 'ana', upn: 'ana@example.test', displayName: 'Ana Lopez', memberOf: [dn('Sales'), dn('Finance'), dn('Domain Admins'), dn('Helpdesk Ops'), dn('Odd')] });
  fake.inherited.set('ana', [dn('Parent')]);
  fake.primaryGroup.set('ana', dn('Domain Users'));
};

beforeAll(async () => {
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  viewer = await platform.account(admin, 'viewer', 'viewer@example.com');
  database = connect(platform.config.DATABASE_URL);
  useConnections(connections);
  fake.accounts.set(OPERATOR.username, OPERATOR.password);
  resetDirectory();
  resetCloud();
});

afterAll(async () => {
  useConnections(realConnections);
  database.close();
  await platform.stop();
});

afterEach(() => {
  fake.failWith = null;
  fake.refuse.clear();
  afterWrite = null;
  cloudOff = false;
  cloudBroken = false;
  lagReads = 0;
  cloudAnswer = { result: 'added' };
});

let currentMode: 'simulated' | 'live' = 'simulated';
const mode = (value: 'simulated' | 'live', changes: object = {}) => (currentMode = value, admin.call('PUT', '/api/provisioning/settings', {
  mode: value, server: 'dc1.example.test', baseDn: 'DC=example,DC=test', defaultOu: 'OU=Staff,DC=example,DC=test', upnSuffix: 'example.test', company: '', credentialUsername: '',
  protectedGroups: [dn('Marketing')], powershellPath: '', retentionMonths: 60, graphTenantId: '', graphClientId: '', exchangeAppId: '', exchangeOrganization: '', exchangeThumbprint: '', exchangeWrites: false, adMembershipWrites: true, cloudMembershipWrites: true, ...changes,
}));
const review = (identity = 'ana', refresh = true, client: Client = admin) => client.call('POST', '/api/provisioning/membership/review', { identity, refresh });
const find = (answer: { body: { ad: { name: string }[]; cloud: { name: string }[] | null } }, name: string, side: 'ad' | 'cloud' = 'ad') =>
  (answer.body[side] as { name: string; resourceId: string; relation: string; removable: boolean; blocked: string | null; fingerprint: string }[]).find((entry) => entry.name === name)!;
async function change(overrides: object = {}, client: Client = admin) {
  const shown = await review('ana', true);
  const name = (overrides as { name?: string }).name ?? 'Sales';
  const side = (overrides as { source?: string }).source === 'graph' ? 'cloud' : 'ad';
  const entry = find(shown, name, side);
  return client.call('POST', '/api/provisioning/membership/changes', {
    id: crypto.randomUUID(), identity: 'ana', source: 'ad', action: 'remove', resourceId: entry?.resourceId ?? dn(name), fingerprint: entry?.fingerprint ?? '', reason: 'No longer in the sales team', password: PASSWORD, mode: currentMode, operator: OPERATOR, ...overrides,
  });
}

describe('the rules', () => {
  it('reads the kind of an AD group from its type bits', () => {
    expect([adKind(SECURITY), adKind(2), adKind(0), adKind(undefined)]).toEqual(['security', 'distribution', 'unknown', 'unknown']);
  });

  it('protects by evidence first and by name only for the built-in groups', () => {
    const base = { dn: dn('X'), cn: 'X', adminCount: null, category: 'Security', scope: 'Global' };
    expect(protectedBy({ ...base, critical: true }, [])).toBe('critical');
    expect(protectedBy({ ...base, adminCount: 1 }, [])).toBe('adminCount');
    expect(protectedBy({ ...base, sid: 'S-1-5-32-544' }, [])).toBe('wellKnownSid');
    expect(protectedBy({ ...base, dn: dn('Domain Admins'), cn: 'Domain Admins' }, [])).toBe('builtin');
    expect(protectedBy(base, [dn('X')])).toBe('company_list');
    expect(protectedBy(base, [])).toBeNull();
  });

  it('never offers a membership it cannot prove is a direct, ordinary one', () => {
    const snapshot = {
      user: { sam: 'ana', upn: 'ana@example.test', dn: 'CN=Ana', primaryGroupId: 513 },
      direct: [dn('Sales'), dn('Domain Users')],
      groups: [
        { dn: dn('Sales'), cn: 'Sales', adminCount: null, category: '', scope: '', groupType: SECURITY, sid: 'S-1-5-21-1-2-3-1', critical: false },
        { dn: dn('Domain Users'), cn: 'Domain Users', adminCount: null, category: '', scope: '', groupType: SECURITY, sid: 'S-1-5-21-1-2-3-513', critical: false },
        { dn: dn('Parent'), cn: 'Parent', adminCount: null, category: '', scope: '', groupType: SECURITY, sid: 'S-1-5-21-1-2-3-9', critical: false },
        { dn: dn('NoSid'), cn: 'NoSid', adminCount: null, category: '', scope: '', groupType: SECURITY, critical: false },
      ],
    };
    const result = Object.fromEntries(classifyAd({ ...snapshot, direct: [...snapshot.direct, dn('NoSid')] }, []).map((entry) => [entry.name, entry.blocked]));
    expect(result).toEqual({ Sales: null, 'Domain Users': 'primary_group', Parent: 'inherited', NoSid: 'incomplete_metadata' });
    expect(classifyGraph({ userId: 'u', upn: 'a', direct: [GUID_A], groups: [{ id: GUID_A, name: 'A', type: 'DistributionList', dynamic: false, syncedFromAd: false }] })[0]!.blocked).toBe('unsupported_type');
  });

  it('changes the fingerprint when anything a removal depends on changes', () => {
    const make = (groupType: number) => classifyAd({ user: { sam: 'a', upn: '', dn: '', primaryGroupId: null }, direct: [dn('S')], groups: [{ dn: dn('S'), cn: 'S', adminCount: null, category: '', scope: '', groupType, sid: 'S-1-5-21-1', critical: false }] }, [])[0]!.fingerprint;
    expect(make(SECURITY)).toBe(make(SECURITY));
    expect(make(SECURITY)).not.toBe(make(DISTRIBUTION));
  });
});

describe('reviewing a person', () => {
  it('lets operators look and nobody else', async () => {
    expect((await review('ana', false, viewer)).status).toBe(403);
    expect((await review('ana', false, operator)).status).toBe(200);
  });

  it('shows every membership with the reason it cannot be removed', async () => {
    await mode('simulated');
    const answer = await review();
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ cached: false, mode: 'simulated', user: { sam: 'ana', displayName: 'Ana Lopez' }, cloudNote: null });
    expect(find(answer, 'Sales')).toMatchObject({ relation: 'direct', removable: true, blocked: null });
    expect(find(answer, 'Finance')).toMatchObject({ removable: false, blocked: 'unsupported_type' });
    expect(find(answer, 'Domain Admins')).toMatchObject({ removable: false, blocked: 'protected_group' });
    expect(find(answer, 'Helpdesk Ops')).toMatchObject({ removable: false, blocked: 'protected_group' });
    expect(find(answer, 'Odd')).toMatchObject({ removable: false, blocked: 'unknown_type' });
    expect(find(answer, 'Parent')).toMatchObject({ relation: 'inherited', blocked: 'inherited' });
    expect(find(answer, 'Domain Users')).toMatchObject({ blocked: 'primary_group' });
    expect(find(answer, 'All staff', 'cloud')).toMatchObject({ removable: true });
    expect(find(answer, 'Everyone', 'cloud')).toMatchObject({ blocked: 'dynamic' });
    expect(find(answer, 'Synced', 'cloud')).toMatchObject({ blocked: 'synced_from_ad' });
    expect(find(answer, 'Parent', 'cloud')).toMatchObject({ blocked: 'inherited' });
  });

  it('shows what was read a few minutes ago, with when, until a fresh read is asked for', async () => {
    const first = await review('ana', true);
    const before = reads;
    const second = await review('ana', false);
    expect(second.body).toMatchObject({ cached: true, readAt: first.body.readAt });
    expect(reads).toBe(before);
    const third = await review('ANA', true);
    expect(third.body.cached).toBe(false);
    expect(reads).toBe(before + 1);
  });

  it('says what is missing instead of hiding it', async () => {
    cloudOff = true;
    expect((await review()).body).toMatchObject({ cloud: null, cloudNote: 'not_connected' });
    cloudOff = false;
    cloudBroken = true;
    expect((await review()).body).toMatchObject({ cloud: null, cloudNote: 'unavailable' });
    cloudBroken = false;
    const saved = cloudGroups;
    cloudGroups = null;
    expect((await review()).body).toMatchObject({ cloudNote: 'not_in_cloud' });
    cloudGroups = saved;
    expect((await review('nobody')).status).toBe(404);
    fake.failWith = { method: 'memberships', error: new DirectoryError('Server down', 'timeout') };
    expect((await review()).body).toMatchObject({ error: 'directory_unavailable' });
  });
});

describe('what is kept', () => {
  it('forgets a read under both the username and the address after a change, and purges old changes with the requests', async () => {
    await mode('live');
    resetDirectory();
    await review('ana@example.test');
    await review('ana');
    expect((await review('ana@example.test', false)).body.cached).toBe(true);
    expect((await change()).body.status).toBe('applied');
    expect((await review('ana@example.test', false)).body.cached).toBe(false);
    await sql("update provisioning_changes set created_at = now() - interval '70 months'");
    const [org] = await database.db.select().from(organizations);
    await daily.run({ db: database.db, orgId: org!.id, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY), sendMail: async () => true });
    expect(await sql('select id from provisioning_changes')).toHaveLength(0);
    await mode('simulated');
    resetDirectory();
    resetCloud();
  });
});

describe('changing memberships', () => {
  it('refuses a change reviewed under another mode, and one that cannot be verified', async () => {
    await mode('live');
    expect((await change({ mode: 'simulated' })).body).toMatchObject({ error: 'mode_changed' });
    expect(fake.removed).toHaveLength(0);
    resetDirectory();
    resetCloud();
    afterWrite = () => { cloudBroken = true; };
    const unknown = await change({ source: 'graph', name: 'All staff' });
    expect(unknown.body).toMatchObject({ status: 'uncertain' });
  });

  it('asks for the password again, counts the wrong ones, and needs a reason', async () => {
    expect((await change({ password: 'wrong-password-1' })).status).toBe(401);
    expect((await change({ reason: 'short' })).status).toBe(400);
    expect((await change({}, operator)).status).toBe(403);
    expect(fake.removed).toHaveLength(0);
    for (let attempt = 0; attempt < 6; attempt += 1) await change({ password: `wrong-password-${attempt}` });
    expect((await change({ password: 'wrong-password-x' })).status).toBe(429);
    await sql("delete from login_attempts where key like 'reauth|%'");
  });

  it('only pretends while the simulation is selected, and says so', async () => {
    await mode('simulated');
    const done = await change();
    expect(done.status).toBe(200);
    expect(done.body).toMatchObject({ status: 'simulated', action: 'remove', resourceName: 'Sales' });
    expect(fake.removed).toHaveLength(0);
  });

  it('refuses what is not removable, stale or unknown, and says why', async () => {
    await mode('live');
    const protectedOne = await change({ name: 'Domain Admins' });
    expect(protectedOne.body).toMatchObject({ error: 'not_removable', reason: 'protected_group' });
    expect((await change({ name: 'Parent' })).body).toMatchObject({ error: 'stale_review' });
    expect((await change({ fingerprint: 'deadbeefdeadbeef' })).body).toMatchObject({ error: 'stale_review' });
    expect((await change({ resourceId: dn('Nowhere') })).body).toMatchObject({ error: 'stale_review' });
    expect((await change({ source: 'graph', name: 'Everyone' })).body).toMatchObject({ error: 'not_removable', reason: 'dynamic' });
    expect(fake.removed).toHaveLength(0);
  });

  it('removes a direct membership for real, confirms it, keeps the reason and forgets the cached read', async () => {
    await mode('live');
    const done = await change();
    expect(done.body).toMatchObject({ status: 'applied', message: null, actor: 'admin@example.com' });
    expect(fake.removed).toEqual([{ sam: 'ana', group: dn('Sales') }]);
    expect((await review('ana', false)).body.cached).toBe(false);
    expect(find(await review(), 'Sales')).toBeUndefined();
    const history = (await admin.call('GET', '/api/provisioning/membership/changes')).body as { items: { status: string; reason: string }[] };
    expect(history.items[0]).toMatchObject({ status: 'applied', reason: 'No longer in the sales team' });
    expect(JSON.stringify(await sql('select * from audit_events'))).toContain('provisioning.change.applied');
    expect(JSON.stringify(await sql('select * from provisioning_changes'))).not.toContain(PASSWORD);
  });

  it('answers the same click once, and refuses an id used for another change', async () => {
    resetDirectory();
    await review();
    const entry = find(await review(), 'Sales');
    const body = { id: crypto.randomUUID(), identity: 'ana', source: 'ad', action: 'remove', resourceId: entry.resourceId, fingerprint: entry.fingerprint, reason: 'Moved to another team', password: PASSWORD, mode: currentMode, operator: OPERATOR };
    expect((await admin.call('POST', '/api/provisioning/membership/changes', body)).body.status).toBe('applied');
    expect((await admin.call('POST', '/api/provisioning/membership/changes', body)).body.status).toBe('applied');
    expect(fake.removed).toHaveLength(1);
    expect((await admin.call('POST', '/api/provisioning/membership/changes', { ...body, reason: 'A different reason entirely' })).body).toMatchObject({ error: 'id_reused' });
  });

  it('says "failed" when the directory refuses, and "uncertain" when it cannot confirm', async () => {
    resetDirectory();
    fake.refuse.set(dn('Sales').toLowerCase(), 'Insufficient access rights');
    const refused = await change();
    expect(refused.body).toMatchObject({ status: 'failed', message: 'Insufficient access rights' });
    fake.refuse.clear();
    afterWrite = () => { fake.failWith = { method: 'memberships', error: new DirectoryError('Server down', 'timeout') }; };
    const unknown = await change();
    expect(unknown.body).toMatchObject({ status: 'uncertain', message: 'not_verified' });
  });

  it('removes a cloud membership through Microsoft 365 and checks it', async () => {
    resetDirectory();
    resetCloud();
    const done = await change({ source: 'graph', name: 'All staff' });
    expect(done.body).toMatchObject({ status: 'applied', source: 'graph' });
    expect(cloudRemoved).toContain(GUID_A);
    cloudOff = true;
    const body = { id: crypto.randomUUID(), identity: 'ana', source: 'graph', action: 'remove', resourceId: GUID_A, fingerprint: '', reason: 'No longer needed here', password: PASSWORD, mode: currentMode, operator: OPERATOR };
    expect((await admin.call('POST', '/api/provisioning/membership/changes', body)).body).toMatchObject({ error: 'cloud_not_connected' });
  });

  it('adds to an ordinary group, and refuses privileged, company-protected, already-held and unknown ones', async () => {
    resetDirectory();
    fake.addGroup(dn('Support'), group('Support'));
    expect((await change({ action: 'add', resourceId: dn('Support') })).body).toMatchObject({ status: 'applied', action: 'add' });
    expect(fake.added).toEqual([{ sam: 'ana', group: dn('Support') }]);
    expect((await change({ action: 'add', resourceId: dn('Domain Admins') })).body).toMatchObject({ error: 'privileged_groups' });
    expect((await change({ action: 'add', resourceId: dn('Marketing') })).body).toMatchObject({ error: 'privileged_groups' });
    expect((await change({ action: 'add', resourceId: dn('Support') })).body).toMatchObject({ error: 'stale_review' });
    expect((await change({ action: 'add', resourceId: dn('Finance') })).body).toMatchObject({ error: 'not_addable' });
    expect((await change({ action: 'add', resourceId: dn('Nowhere') })).body).toMatchObject({ error: 'unverified_groups' });
    expect(fake.added).toHaveLength(1);
  });

  it('does not call a change failed when it was accepted but cannot be seen yet', async () => {
    resetDirectory();
    resetCloud();
    await mode('live');
    // Accepted, then the next read still shows the person in the group.
    afterWrite = () => { fake.users.get('ana')!.memberOf.push(dn('Sales')); };
    expect((await change()).body).toMatchObject({ status: 'uncertain', message: 'not_verified' });
  });

  it('needs the switch for that directory, and the person\'s own administrator account for Active Directory', async () => {
    resetDirectory();
    resetCloud();
    fake.writers.length = 0;
    await mode('live', { adMembershipWrites: false, cloudMembershipWrites: false });
    expect((await review()).body).toMatchObject({ writes: { ad: false, cloud: false } });
    expect((await change()).body).toMatchObject({ error: 'membership_writes_off' });
    expect((await change({ source: 'graph', name: 'All staff' })).body).toMatchObject({ error: 'membership_writes_off' });
    await mode('live');
    expect((await change({ operator: undefined })).body).toMatchObject({ error: 'operator_required' });
    expect((await change({ operator: { ...OPERATOR, password: 'wrong' } })).body).toMatchObject({ error: 'operator_rejected' });
    expect(fake.removed).toHaveLength(0);
    expect((await change()).body).toMatchObject({ status: 'applied' });
    expect(fake.writers).toEqual([OPERATOR.username]);
    await sql("delete from login_attempts where key like 'adcred|%'");
  });

  it('looks at Microsoft again for a moment before calling a change unconfirmed', async () => {
    resetDirectory();
    resetCloud();
    await mode('live');
    afterWrite = () => { lagReads = 2; };
    expect((await change({ source: 'graph', name: 'All staff' })).body).toMatchObject({ status: 'applied', message: null });
    // Active Directory is asked once: a lagging answer there is left as unconfirmed, as before.
    expect(lagReads).toBe(0);
  });

  it('allows only the administrator accounts the company named', async () => {
    resetDirectory();
    resetCloud();
    await mode('live', { operatorPattern: '*nobody' });
    expect((await change()).body).toMatchObject({ error: 'operator_not_allowed' });
    expect(fake.removed).toHaveLength(0);
    await mode('live', { operatorPattern: '*-ADMIN@example.test' });
    expect((await change()).body).toMatchObject({ status: 'applied' });
    await mode('live');
    await sql("delete from login_attempts where key like 'adcred|%'");
  });

  it('refuses a second change to the same membership while the first is being applied, but not a lost one', async () => {
    resetDirectory();
    resetCloud();
    await mode('live');
    const shown = await review('ana', true);
    const entry = find(shown, 'Sales');
    const stuck = crypto.randomUUID();
    const orgRow = (await sql<{ id: string }>('select id from organizations limit 1'))[0]!;
    await sql(
      `insert into provisioning_changes (id, org_id, request_hash, actor, identity, source, action, resource_id, resource_name, reason, status)
       values ($1, $2, 'h', 'someone', 'ana', 'ad', 'remove', $3, 'Sales', 'first', 'applying')`, [stuck, orgRow.id, entry.resourceId],
    );
    expect((await change()).body).toMatchObject({ error: 'change_in_progress' });
    expect(fake.removed).toHaveLength(0);
    await sql("update provisioning_changes set created_at = now() - interval '10 minutes' where id = $1", [stuck]);
    expect((await change()).body).toMatchObject({ status: 'applied' });
  });

  it('says whether Exchange has set the person up, reading only and only on an explicit review', async () => {
    resetDirectory();
    resetCloud();
    await mode('simulated');
    expect((await review()).body.exchange).toEqual({ status: 'off', mailbox: false });
    await mode('simulated', { exchangeAppId: 'app', exchangeOrganization: 'example.onmicrosoft.com', exchangeThumbprint: 'A'.repeat(40) });
    expect((await review()).body.exchange).toEqual({ status: 'not_provisioned', mailbox: false });
    fakeExchange.recipients.set('ana@example.test', { found: true, mailbox: true, type: 'UserMailbox', hidden: false });
    expect((await review()).body.exchange).toEqual({ status: 'ready', mailbox: true });
    fakeExchange.failWith = new DirectoryError('Exchange is down', 'unavailable');
    expect((await review()).body.exchange).toEqual({ status: 'unavailable', mailbox: false });
    fakeExchange.failWith = null;
    expect(fakeExchange.applied).toHaveLength(0);
    await mode('simulated');
  });

  it('adds to a cloud group only when it takes one person at a time', async () => {
    resetDirectory();
    resetCloud();
    await mode('live');
    const [room, byRule] = Object.keys(catalog);
    expect((await change({ action: 'add', source: 'graph', resourceId: byRule })).body).toMatchObject({ error: 'not_addable', reason: 'dynamic' });
    expect((await change({ action: 'add', source: 'graph', resourceId: GUID_B })).body).toMatchObject({ error: 'unverified_groups' });
    expect((await change({ action: 'add', source: 'graph', resourceId: room })).body).toMatchObject({ status: 'applied', resourceName: 'Project room' });
    expect(cloudAdded).toEqual([room]);
  });

  it('finds people by part of their name, and shows the account and where an inherited group comes from', async () => {
    resetDirectory();
    resetCloud();
    await mode('simulated');
    const found = await admin.call('GET', '/api/provisioning/membership/people?q=lop');
    expect(found.body).toMatchObject({ truncated: false, items: [{ sam: 'ana', displayName: 'Ana Lopez', enabled: true }] });
    expect((await viewer.call('GET', '/api/provisioning/membership/people?q=lop')).status).toBe(403);
    expect((await admin.call('GET', '/api/provisioning/membership/people?q=l')).status).toBe(400);
    fake.addGroup(dn('Sales'), group('Sales', { memberOf: [dn('Parent')] }));
    const shown = (await review()).body as { account: object; mailboxes: object; ad: { name: string; via: string[] }[] };
    expect(shown.ad.find((entry) => entry.name === 'Parent')!.via).toEqual(['Sales']);
    expect(shown.account).toMatchObject({ enabled: true });
    expect(shown.mailboxes).toEqual({ status: 'off', syncedAt: null, items: [], unread: 0 });
  });
});
