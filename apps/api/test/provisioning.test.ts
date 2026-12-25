import { type Connections, realConnections, useConnections } from '@modules/provisioning/directory';
import { v7Import } from '@modules/provisioning/import';
import { applyCloudTasks, applyExchangeTasks, closeStuck, createAccount, startWaiting } from '@modules/provisioning/job';
import { adChoice, type Choice, follow, fromPerson, fromRole, mailboxChoice, nameOf, pathOf, toggle } from '@modules/provisioning/choose';
import { recommend, scopeChoices } from '@modules/provisioning/recommend';
import { classifyCloud, itemOf, recommendCloud, viewOf } from '@modules/provisioning/cloud-read';
import { isHolder, mailboxesOf, mergeRead, recommendMailboxes } from '@modules/provisioning/mailbox';
import { statusOf, syncMailboxes, wantsSync } from '@modules/provisioning/mailbox-sync';
import { probeExchange } from '@modules/provisioning/health';
import { failureCode } from '@modules/provisioning/service';
import { eq } from 'drizzle-orm';
import { mailboxCache, tasks } from '@modules/provisioning/schema';
import { daily, frequent } from '@modules/provisioning/tasks';
import { SecretStore, type TaskContext } from '@platform/core';
import { connect, organizations } from '@platform/db';
import { type CloudGroup, DirectoryError, DryRunDirectory, FakeDirectory, FakeExchange, type GraphOutcome, type MailboxRead } from '@platform/directory';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;

const OU = 'OU=Staff,DC=example,DC=test';
const SALES = 'CN=Sales,OU=Groups,DC=example,DC=test';
const FINANCE = 'CN=Finance,OU=Groups,DC=example,DC=test';
const GUID = '11111111-2222-3333-4444-555555555555';
const GUID2 = '66666666-7777-8888-9999-000000000000';

let platform: Platform;
let admin: Client;
let operator: Client;
let viewer: Client;
let context: TaskContext;
let database: ReturnType<typeof connect>;
let orgId: string;
let secrets: SecretStore;

const fake = new FakeDirectory();
let cloudAnswer: GraphOutcome = { result: 'added' };
const cloudCalls: { upn: string; group: string }[] = [];
let cloudOff = false;
/** What Microsoft says each person belongs to, by sign-in name; a missing name is a person who is not there yet. */
const cloudOf = new Map<string, CloudGroup[]>();
let cloudBroken = false;
let cloudCatalog: CloudGroup[] = [];
const exchange = new FakeExchange();
/** How many licenses Microsoft says each account holds; unlisted means it did not say. */
const licensesOf = new Map<string, number>();

const connections: Connections = {
  async directory(_org, settings) {
    return settings.mode === 'live' ? fake : new DryRunDirectory(fake);
  },
  async exchange(_org, settings) {
    return settings.exchangeAppId ? exchange : null;
  },
  async cloud() {
    if (cloudOff) return null;
    return {
      addMember: async (upn, group) => { cloudCalls.push({ upn, group }); return cloudAnswer; },
      removeMember: async () => ({ result: 'already' }),
      memberships: async (upn) => {
        if (cloudBroken) throw new Error('Microsoft is down');
        const groups = cloudOf.get(upn);
        return groups ? { userId: upn, upn, direct: groups.map((group) => group.id), groups, ...(licensesOf.has(upn) && { licenses: licensesOf.get(upn)! }) } : null;
      },
      searchGroups: async (query) => { if (cloudBroken) throw new Error('Microsoft is down'); return cloudCatalog.filter((group) => group.name.toLowerCase().includes(query.toLowerCase())); },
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

beforeAll(async () => {
  fake.accounts.set('ana-admin@example.test', 'Operator-Secret-1');
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  viewer = await platform.account(admin, 'viewer', 'viewer@example.com');
  database = connect(platform.config.DATABASE_URL);
  [{ id: orgId }] = (await database.db.select().from(organizations)) as [{ id: string }];
  secrets = new SecretStore(database.db, platform.config.APP_MASTER_KEY);
  context = { db: database.db, orgId, secrets, sendMail: async () => true };
  useConnections(connections);
  fake.addGroup(SALES).addGroup(FINANCE).addGroup('CN=Domain Admins,CN=Users,DC=example,DC=test').addGroup('CN=Helpdesk Ops,OU=Groups,DC=example,DC=test', { adminCount: 1 });
  fake.addUser({ sam: 'template', department: 'Sales', office: 'HQ', title: 'Rep', memberOf: [SALES, 'CN=Domain Admins,CN=Users,DC=example,DC=test', 'CN=Gone,OU=Groups,DC=example,DC=test'] });
});

afterAll(async () => {
  useConnections(realConnections);
  database.close();
  await platform.stop();
});

afterEach(() => {
  fake.failWith = null;
  fake.refuse.clear();
  cloudAnswer = { result: 'added' };
  cloudOff = false;
});

const OPERATOR = { username: 'ana-admin@example.test', password: 'Operator-Secret-1' };
const settings = (changes: object = {}) => admin.call('PUT', '/api/provisioning/settings', {
  mode: 'simulated', server: 'dc1.example.test', baseDn: 'DC=example,DC=test', defaultOu: OU, upnSuffix: 'example.test', company: 'Example Co', credentialUsername: '', protectedGroups: [],
  powershellPath: '', retentionMonths: 60, graphTenantId: '', graphClientId: '', exchangeAppId: '', exchangeOrganization: '', exchangeThumbprint: '', exchangeWrites: false, adMembershipWrites: false, cloudMembershipWrites: false, ...changes,
});
const planOf = (changes: object = {}) => ({
  mode: 'manual', firstName: 'José', lastName: 'Muñoz', sam: '', admin: false, targetOu: '', department: 'Sales', office: 'HQ', title: 'Rep', company: undefined, description: undefined, adGroups: [SALES], cloudItems: [], ...changes,
});
const preview = async (changes: object = {}) => (await admin.call('POST', '/api/provisioning/plan', planOf(changes))).body;
async function make(changes: object = {}, extra: object = {}, client: Client = admin) {
  const plan = planOf(changes);
  const shown = (await client.call('POST', '/api/provisioning/plan', plan)).body as { version: string };
  return client.call('POST', '/api/provisioning/requests', { ...plan, id: crypto.randomUUID(), planVersion: shown.version, password: '', operator: OPERATOR, ...extra });
}
const run = async (id: string) => createAccount(context, 'test', id);
const detail = async (id: string) => (await admin.call('GET', `/api/provisioning/requests/${id}`)).body;

describe('access and settings', () => {
  it('lets only the right roles in', async () => {
    expect((await viewer.call('GET', '/api/provisioning/requests')).status).toBe(403);
    expect((await operator.call('GET', '/api/provisioning/requests')).status).toBe(200);
    expect((await operator.call('POST', '/api/provisioning/plan', planOf())).status).toBe(403);
    expect((await operator.call('GET', '/api/provisioning/settings')).status).toBe(403);
    expect((await operator.call('PUT', '/api/provisioning/secrets/graph', { value: 'x' })).status).toBe(403);
  });

  it('starts simulated, and refuses live changes without a connection', async () => {
    expect((await admin.call('GET', '/api/provisioning/config')).body).toMatchObject({ mode: 'simulated', ready: false });
    expect((await settings({ mode: 'live', server: '', baseDn: '' })).status).toBe(400);
    expect((await settings()).status).toBe(200);
    expect((await admin.call('GET', '/api/provisioning/config')).body).toMatchObject({ mode: 'simulated', ready: true, reading: true, cloud: false });
  });

  it('never gives a stored secret back', async () => {
    expect((await admin.call('PUT', '/api/provisioning/secrets/credential', { value: 'Sup3rSecret!' })).status).toBe(200);
    expect((await admin.call('PUT', '/api/provisioning/secrets/other', { value: 'x' })).status).toBe(404);
    const body = JSON.stringify((await admin.call('GET', '/api/provisioning/settings')).body);
    expect(body).not.toContain('Sup3rSecret');
    expect(JSON.parse(body)).toMatchObject({ hasCredential: true, hasGraphSecret: false });
  });
});

describe('looking things up', () => {
  it('marks privileged and unconfirmed groups of the template user as not copyable', async () => {
    const found = (await admin.call('GET', '/api/provisioning/lookup/user?identity=template')).body as { groups: { cn: string; copy: boolean; why: string | null }[] };
    expect(found.groups.map((group) => [group.cn, group.copy, group.why])).toEqual([['Sales', true, null], ['Domain Admins', false, 'privileged'], ['Gone', false, 'unverified']]);
    expect((await admin.call('GET', '/api/provisioning/lookup/user?identity=nobody')).status).toBe(404);
    expect((await admin.call('GET', '/api/provisioning/lookup/user?identity=')).status).toBe(400);
  });

  it('searches groups and says when the directory cannot be reached', async () => {
    const groups = (await admin.call('GET', '/api/provisioning/lookup/groups?q=ad')).body as { cn: string; copy: boolean }[];
    expect(groups.find((group) => group.cn === 'Domain Admins')?.copy).toBe(false);
    expect((await admin.call('GET', '/api/provisioning/lookup/groups?q=a')).status).toBe(400);
    fake.failWith = { method: 'searchGroups', error: new DirectoryError('Server down', 'timeout') };
    const down = await admin.call('GET', '/api/provisioning/lookup/groups?q=sales');
    expect(down.status).toBe(503);
    expect(down.body).toMatchObject({ error: 'directory_unavailable', code: 'timeout' });
  });
});

describe('the plan', () => {
  it('builds the username and address from a name with accents and gives the plan a version', async () => {
    const shown = await preview();
    expect(shown.plan).toMatchObject({ sam: 'josemunoz', upn: 'josemunoz@example.test', displayName: 'José Muñoz', targetOu: OU, company: 'Example Co' });
    expect(shown.version).toMatch(/^[0-9a-f]{8}-[sl]$/);
    expect(shown.simulated).toBe(true);
    expect((await preview({ firstName: 'Ann', lastName: 'Lee', admin: true })).plan).toMatchObject({ sam: 'aleeadmin', displayName: 'Ann Lee (Admin)' });
    expect((await preview({ adGroups: [FINANCE] })).version).not.toBe(shown.version);
  });

  it('reports what would stop it, without writing anything', async () => {
    const shown = await preview({ adGroups: [SALES, 'CN=Domain Admins,CN=Users,DC=example,DC=test', 'CN=Helpdesk Ops,OU=Groups,DC=example,DC=test', 'CN=Gone,OU=Groups,DC=example,DC=test'] });
    expect(shown.privileged.map((entry: { cn: string; why: string }) => [entry.cn, entry.why])).toEqual([['Domain Admins', 'builtin'], ['Helpdesk Ops', 'protected']]);
    expect(shown.unverified.map((entry: { cn: string }) => entry.cn)).toEqual(['Gone']);
    expect((await preview({ sam: 'template' })).taken).toBe(true);
    expect((await sql('select 1 from provisioning_requests')).length).toBe(0);
  });

  it('says what is missing instead of guessing', async () => {
    expect((await admin.call('POST', '/api/provisioning/plan', planOf({ firstName: '李', lastName: '王' }))).body).toMatchObject({ error: 'no_username' });
    await settings({ upnSuffix: '' });
    expect((await admin.call('POST', '/api/provisioning/plan', planOf())).body).toMatchObject({ error: 'no_suffix' });
    await settings({ defaultOu: '' });
    expect((await admin.call('POST', '/api/provisioning/plan', planOf())).body).toMatchObject({ error: 'no_ou' });
    await settings();
  });
});

describe('copying from a person', () => {
  const MODEL_OU = 'OU=Sales,OU=Staff,DC=example,DC=test';
  const copy = (changes: object = {}) => ({ mode: 'template', templateSam: 'modelo', department: undefined, office: undefined, title: undefined, company: undefined, description: undefined, adGroups: [SALES], ...changes });

  it('offers the container and the description of the person, and builds the plan from them on the server', async () => {
    await settings();
    fake.addUser({
      sam: 'modelo', dn: `CN=Modelo\\, Ana,${MODEL_OU}`, department: 'Ventas', office: 'Madrid', title: 'Lead', company: 'Model Co', description: 'Sales lead',
      proxyAddresses: ['SMTP:modelo@corp.example', 'smtp:modelo@alias.example', 'X500:/o=x'], memberOf: [SALES],
    });
    const found = (await admin.call('GET', '/api/provisioning/lookup/user?identity=modelo')).body as { ou: string; description: string };
    expect(found).toMatchObject({ ou: MODEL_OU, description: 'Sales lead' });
    // Nothing was said: everything left out comes from the person, and the container is theirs, not the default.
    const shown = await preview(copy());
    expect(shown.plan).toMatchObject({
      targetOu: MODEL_OU, department: 'Ventas', office: 'Madrid', title: 'Lead', company: 'Model Co', description: 'Sales lead',
      upn: 'josemunoz@example.test', proxyAddresses: ['SMTP:josemunoz@corp.example', 'smtp:josemunoz@alias.example'],
    });
    // What is typed wins.
    expect((await preview(copy({ targetOu: OU, description: 'Mine' }))).plan).toMatchObject({ targetOu: OU, description: 'Mine', department: 'Ventas' });
    // Emptied on purpose stays empty: it does not come back from the person.
    expect((await preview(copy({ title: '', description: '', company: '' }))).plan).toMatchObject({ title: '', description: '', company: '', office: 'Madrid' });
    // Another mode, or nobody to copy: the default container and the configured domain.
    expect((await preview({ templateSam: 'modelo', department: '' })).plan).toMatchObject({ targetOu: OU, proxyAddresses: ['SMTP:josemunoz@example.test'] });
    // The version changes with the container and the addresses, so a different copy is a different plan.
    expect((await preview(copy())).version).not.toBe((await preview(copy({ templateSam: 'template' }))).version);
  });

  it('makes what it copies fit the rules instead of refusing the request', async () => {
    fake.addUser({ sam: 'raro', dn: 'CN=Raro,OU=Odd,DC=example,DC=test', description: `Floor 2; boss!\nsecond line ${'x'.repeat(400)}`, department: 'R&D | Lab' });
    const shown = await admin.call('POST', '/api/provisioning/plan', planOf(copy({ templateSam: 'raro' })));
    expect(shown.status).toBe(200);
    const plan = (shown.body as { plan: { description: string; department: string } }).plan;
    expect(plan.description.length).toBeLessThanOrEqual(300);
    expect(plan.description).toMatch(/^Floor 2 boss second line x+$/);
    expect(plan.department).toBe('R&D Lab');
  });

  it('says so when the person to copy is not there, and never guesses', async () => {
    const refused = await admin.call('POST', '/api/provisioning/plan', planOf(copy({ templateSam: 'nobody' })));
    expect([refused.status, refused.body]).toEqual([422, expect.objectContaining({ error: 'template_not_found' })]);
    const body = planOf(copy({ templateSam: 'nobody' }));
    expect((await admin.call('POST', '/api/provisioning/requests', { ...body, id: crypto.randomUUID(), planVersion: 'x', password: '' })).status).toBe(422);
  });

  it('creates the account in their container with their mail domains', async () => {
    await settings({ mode: 'live' });
    const created = await make(copy({ firstName: 'Nuria', lastName: 'Gil' }));
    await run(created.body.id as string);
    expect(fake.created.find((entry) => entry.sam === 'nuriagil')).toMatchObject({
      targetOu: MODEL_OU, department: 'Ventas', description: 'Sales lead', proxyAddresses: ['SMTP:nuriagil@corp.example', 'smtp:nuriagil@alias.example'],
    });
    // The shared fake directory is left as it was found: later tests count what was created.
    fake.created.length = 0;
    fake.added.length = 0;
    fake.users.delete('nuriagil');
    await settings();
  });
});

const g = (id: string, name: string, extra: Partial<CloudGroup> = {}): CloudGroup => ({ id, name, type: 'M365Group', dynamic: false, syncedFromAd: false, ...extra });

describe('shared mailboxes', () => {
  const EXCHANGE = { exchangeAppId: 'app', exchangeOrganization: 'example.onmicrosoft.com', exchangeThumbprint: 'A'.repeat(40) };
  const read: MailboxRead = {
    mailboxes: [{ identity: 'box-sales', name: 'Sales', smtp: 'sales@corp.example' }, { identity: 'box-hr', name: 'HR', smtp: 'hr@corp.example' }],
    grants: [
      { mailbox: 'box-sales', trustee: 'Ana@Example.test', right: 'FullAccess' }, { mailbox: 'box-sales', trustee: 'DOMAIN\\ana', right: 'SendAs' },
      { mailbox: 'box-hr', trustee: 'ana@other.example', right: 'FullAccess' },
    ],
    failed: [],
  };
  const ana = { sam: 'ana', upn: 'ana@example.test', addresses: ['smtp:ana@alias.example'] };

  it('matches a holder by whole address, domain name or bare name, never by the same name at another domain', () => {
    for (const trustee of ['ana@example.test', 'ANA@alias.example', 'CORP\\Ana', 'ana']) expect(isHolder(trustee, ana)).toBe(true);
    for (const trustee of ['ana@other.example', 'CORP\\anabel', 'anab', '']) expect(isHolder(trustee, ana)).toBe(false);
    expect(mailboxesOf(read, ana)).toEqual([{ name: 'Sales', smtp: 'sales@corp.example', rights: ['FullAccess', 'SendAs'] }]);
  });

  it('counts which mailboxes people in a role use, right by right', () => {
    const people = ['a', 'b', 'c', 'd'].map((sam) => ({ sam, upn: `${sam}@example.test`, addresses: [] }));
    const grants = [...['a', 'b', 'c'].map((sam) => ({ mailbox: 'box-sales', trustee: sam, right: 'FullAccess' as const })), { mailbox: 'box-sales', trustee: 'a', right: 'SendAs' as const }, { mailbox: 'box-hr', trustee: 'd', right: 'FullAccess' as const }];
    // Three in four have it: offered, not chosen by itself.
    expect(recommendMailboxes({ mailboxes: read.mailboxes, grants }, people)).toEqual([{ name: 'Sales', smtp: 'sales@corp.example', rights: ['FullAccess'], auto: [], coverage: 0.75 }]);
    expect(recommendMailboxes(read, [])).toEqual([]);
  });

  it('keeps what a failed read could not see, and never lets an empty answer wipe everything', () => {
    const fresh: MailboxRead = { mailboxes: read.mailboxes, grants: [], failed: [{ mailbox: 'box-sales', right: 'FullAccess' }] };
    expect(mergeRead(read, fresh).grants).toEqual([read.grants[0]]);
    const partly: MailboxRead = { ...fresh, grants: [{ mailbox: 'box-hr', trustee: 'new@example.test', right: 'SendOnBehalf' }], failed: [{ mailbox: 'box-hr', right: 'SendOnBehalf' }] };
    expect(mergeRead(read, partly).grants).toEqual(partly.grants);
    expect(() => mergeRead(read, { mailboxes: [], grants: [], failed: [] })).toThrow(/kept/);
    expect(mergeRead(null, { mailboxes: [], grants: [], failed: [] }).mailboxes).toEqual([]);
  });

  it('says how old the data is', () => {
    const now = Date.now();
    const row = (status: 'ready' | 'failed' | 'syncing', age: number, synced: number | null) => ({ orgId: 'o', status, startedAt: new Date(now - age), syncedAt: synced === null ? null : new Date(now - synced), error: null, data: null });
    expect(statusOf(null, false)).toBe('off');
    expect(statusOf(null, true)).toBe('never');
    expect(statusOf(row('ready', 0, 0), true, now)).toBe('ok');
    expect(statusOf(row('ready', 0, 13 * 3_600_000), true, now)).toBe('stale');
    expect(statusOf(row('syncing', 60_000, null), true, now)).toBe('syncing');
    expect(statusOf(row('syncing', 60 * 60_000, null), true, now)).toBe('failed');
    expect(wantsSync(row('failed', 60_000, null), true, now)).toBe(false);
    expect(wantsSync(row('failed', 2 * 3_600_000, null), true, now)).toBe(true);
  });

  it('reads Exchange in the background, keeps the last good data and shows it for the person copied', async () => {
    await settings();
    fake.addUser({ sam: 'ana', upn: 'ana@example.test', displayName: 'Ana', dn: 'CN=Ana,OU=Staff,DC=example,DC=test' });
    const lookup = async () => ((await admin.call('GET', '/api/provisioning/lookup/user?identity=ana')).body as { mailboxes: { status: string; items: { name: string }[] } }).mailboxes;
    expect(await lookup()).toMatchObject({ status: 'off', items: [] });
    expect((await admin.call('POST', '/api/provisioning/mailboxes/sync')).status).toBe(422);
    await settings(EXCHANGE);
    expect((await viewer.call('POST', '/api/provisioning/mailboxes/sync')).status).toBe(403);
    expect((await admin.call('POST', '/api/provisioning/mailboxes/sync')).status).toBe(202);
    exchange.read = read;
    await syncMailboxes(context, 'test');
    expect(await lookup()).toMatchObject({ status: 'ok', items: [{ name: 'Sales' }] });
    exchange.failWith = new DirectoryError('Exchange is down');
    await syncMailboxes(context, 'test');
    expect(await lookup()).toMatchObject({ status: 'stale', items: [{ name: 'Sales' }] });
    const status = (await admin.call('GET', '/api/provisioning/mailboxes/status')).body as { status: string; mailboxes: number; error: string };
    expect(status).toMatchObject({ status: 'stale', mailboxes: 2, error: 'Exchange is down' });
    // Another organization never sees what was read from the first one.
    await settings({ ...EXCHANGE, exchangeOrganization: 'other.example.com' });
    expect(await lookup()).toMatchObject({ status: 'never', items: [] });
    await syncMailboxes(context, 'test');
    expect(await lookup()).toMatchObject({ status: 'failed', items: [] });
    await settings(EXCHANGE);
    exchange.failWith = null;
    await syncMailboxes(context, 'test');
    exchange.failWith = new DirectoryError('Exchange is down');
    await syncMailboxes(context, 'test');
    exchange.failWith = null;
    const queued: unknown[] = [];
    const scheduled = () => frequent.run({ ...context, queueLong: async (moduleId, data) => { queued.push([moduleId, data]); } });
    await scheduled();
    // The last try was a moment ago: it is not repeated yet.
    expect(queued).toEqual([]);
    await database.db.update(mailboxCache).set({ startedAt: new Date(Date.now() - 2 * 3_600_000) });
    await scheduled();
    expect(queued).toEqual([['provisioning', { mailboxes: true }]]);
    fake.users.delete('ana');
    await settings();
  });
});

describe('adding through Exchange', () => {
  const WRITES = { mode: 'live', exchangeAppId: 'app', exchangeOrganization: 'example.onmicrosoft.com', exchangeThumbprint: 'A'.repeat(40), exchangeWrites: true };
  const LIST = '99999999-0000-0000-0000-000000000001';
  const box = (graphId: string, right: string) => ({ graphId, name: 'Sales', kind: 'mailbox', right });
  const items = [{ graphId: LIST, name: 'News', kind: 'distribution' }, box('sales@corp.example', 'FullAccess'), box('sales@corp.example', 'SendAs')];
  const due = () => database.db.update(tasks).set({ nextAt: new Date(Date.now() - 1000) }).where(eq(tasks.status, 'waiting'));
  const tasksOf = async (id: string) => ((await admin.call('GET', `/api/provisioning/requests/${id}`)).body as { tasks: { name: string; right: string | null; status: string; error: string | null }[] }).tasks;

  it('offers lists only when writing is on, and checks what a mailbox entry holds', () => {
    const list: CloudGroup = { id: LIST, name: 'News', type: 'DistributionList', dynamic: false, syncedFromAd: false };
    expect(classifyCloud(list, true)).toMatchObject({ kind: 'distribution', addable: true, auto: true });
    expect(classifyCloud({ ...list, type: 'MailEnabledSecurityGroup' }, true)).toMatchObject({ kind: 'distribution', addable: true, auto: false });
    expect(classifyCloud({ ...list, syncedFromAd: true }, true)).toMatchObject({ addable: false, why: 'synced' });
  });

  it('refuses what only Exchange can give while writing is off, and mailboxes it never read', async () => {
    await settings({ ...WRITES, exchangeWrites: false });
    expect((await admin.call('POST', '/api/provisioning/plan', planOf({ cloudItems: items }))).body).toMatchObject({ error: 'exchange_writes_off' });
    await settings(WRITES);
    exchange.read = { mailboxes: [{ identity: 'box-sales', name: 'Sales', smtp: 'sales@corp.example' }], grants: [], failed: [] };
    await syncMailboxes(context, 'test');
    expect((await admin.call('POST', '/api/provisioning/plan', planOf({ cloudItems: [box('ceo@corp.example', 'FullAccess')] }))).body).toMatchObject({ error: 'unknown_mailbox' });
    expect((await admin.call('POST', '/api/provisioning/plan', planOf({ cloudItems: [{ graphId: 'sales@corp.example', name: 'x', kind: 'mailbox' }] }))).status).toBe(400);
    expect((await admin.call('POST', '/api/provisioning/plan', planOf({ cloudItems: items }))).status).toBe(200);
  });

  it('adds them with one connection, keeps what has to wait and gives up on what cannot work', async () => {
    const made = await make({ firstName: 'Ex', lastName: 'Change', cloudItems: items });
    const id = made.body.id as string;
    await run(id);
    await due();
    const queued: unknown[] = [];
    await frequent.run({ ...context, queueLong: async (moduleId, data) => { queued.push([moduleId, data]); } });
    expect(queued).toContainEqual(['provisioning', { exchange: true }]);
    exchange.applied = [];
    exchange.outcome = (grant) => (grant.kind === 'distribution' ? { result: 'added' } : grant.right === 'SendAs' ? { result: 'refused', reason: 'Not allowed.' } : { result: 'wait', reason: 'Not there yet.' });
    await applyExchangeTasks(context, 'test');
    expect(exchange.applied).toHaveLength(1);
    expect(exchange.applied[0]!.grants.map((grant) => [grant.kind, grant.target, grant.right]).sort()).toEqual([['distribution', LIST, undefined], ['mailbox', 'sales@corp.example', 'FullAccess'], ['mailbox', 'sales@corp.example', 'SendAs']]);
    expect((await tasksOf(id)).map((task) => [task.right, task.status]).sort()).toEqual([[null, 'applied'], ['FullAccess', 'waiting'], ['SendAs', 'failed']]);
    // Exchange that cannot be asked only makes it wait.
    await due();
    exchange.failWith = new DirectoryError('Exchange is down');
    await applyExchangeTasks(context, 'test');
    exchange.failWith = null;
    expect((await tasksOf(id)).find((task) => task.right === 'FullAccess')).toMatchObject({ status: 'waiting', error: 'Exchange is down' });
    // Switching writing off stops what was already queued.
    await settings({ ...WRITES, exchangeWrites: false });
    await due();
    exchange.applied = [];
    await applyExchangeTasks(context, 'test');
    expect(exchange.applied).toEqual([]);
    exchange.outcome = () => ({ result: 'added' });
    fake.users.delete('exchange');
    fake.created.length = 0;
    fake.added.length = 0;
    await settings();
  });
});

describe('the operator account and privileged groups', () => {
  const ADMINS = 'CN=Domain Admins,CN=Users,DC=example,DC=test';
  const confirmation = { reason: 'New domain administrator, ticket 1234', password: PASSWORD };
  const stored = (id: string) => secrets.get(orgId, `provisioning.operator.${id}`);
  const audits = (action: string) => sql<{ detail: Record<string, unknown> }>('select detail from audit_events where action = $1 order by id', [action]);
  const forget = () => {
    for (const sam of [...fake.users.keys()]) if (sam.startsWith('p')) fake.users.delete(sam);
    fake.created.length = 0;
    fake.added.length = 0;
    fake.writers.length = 0;
  };

  it('makes a real account only with an administrator account the directory accepts, and does not keep it', async () => {
    await settings({ mode: 'live' });
    expect((await make({ firstName: 'Pat', lastName: 'One' }, { operator: undefined })).body).toMatchObject({ error: 'operator_required' });
    expect((await make({ firstName: 'Pat', lastName: 'One' }, { operator: { ...OPERATOR, password: 'wrong' } })).body).toMatchObject({ error: 'operator_rejected' });
    const id = (await make({ firstName: 'Pat', lastName: 'One' })).body.id as string;
    expect(await stored(id)).toContain(OPERATOR.username);
    fake.writers.length = 0;
    await run(id);
    expect(fake.writers).toEqual([OPERATOR.username, OPERATOR.username]);
    expect(await stored(id)).toBeNull();
    // Without the account, nothing is made with the service's own.
    const lost = (await make({ firstName: 'Pat', lastName: 'Two' })).body.id as string;
    await secrets.remove(orgId, `provisioning.operator.${lost}`);
    await run(lost);
    expect(await detail(lost)).toMatchObject({ status: 'failed', message: 'operator_missing' });
    // One that never got to run is not left waiting.
    const waiting = (await make({ firstName: 'Pat', lastName: 'Three' })).body.id as string;
    await sql("update secrets set updated_at = now() - interval '2 hours' where key = $1", [`provisioning.operator.${waiting}`]);
    await frequent.run(context);
    expect(await stored(waiting)).toBeNull();
    forget();
    await settings();
  });

  it('gives a privileged group only from the authorized list, with a reason and the password again', async () => {
    await settings({ mode: 'live' });
    const list = (body: object) => admin.call('PUT', '/api/provisioning/privileged-groups', { groups: [ADMINS], reason: 'Approved by the security lead', password: PASSWORD, ...body });
    expect((await make({ firstName: 'Priv', lastName: 'One', adGroups: [ADMINS] }, { confirmation })).body).toMatchObject({ error: 'privileged_groups' });
    expect((await list({ password: 'wrong' })).status).toBe(401);
    expect((await list({ reason: 'short' })).status).toBe(400);
    expect((await list({ groups: ['CN=Nothing,DC=example,DC=test'] })).body).toMatchObject({ error: 'unverified_groups' });
    expect((await operator.call('PUT', '/api/provisioning/privileged-groups', {})).status).toBe(403);
    expect((await list({})).body).toEqual([{ dn: ADMINS, cn: 'Domain Admins' }]);
    expect((await preview({ adGroups: [ADMINS] })).privileged).toMatchObject([{ cn: 'Domain Admins', allowed: true }]);
    // It is still never copied from a model.
    const model = (await admin.call('GET', '/api/provisioning/lookup/user?identity=template')).body as { groups: { cn: string; copy: boolean }[] };
    expect(model.groups.find((group) => group.cn === 'Domain Admins')?.copy).toBe(false);
    expect((await make({ firstName: 'Priv', lastName: 'One', adGroups: [ADMINS] })).body).toMatchObject({ error: 'privileged_confirmation' });
    expect((await make({ firstName: 'Priv', lastName: 'One', adGroups: [ADMINS] }, { confirmation: { ...confirmation, password: 'wrong' } })).status).toBe(401);
    const id = (await make({ firstName: 'Priv', lastName: 'One', adGroups: [ADMINS] }, { confirmation })).body.id as string;
    await run(id);
    expect((await detail(id)).status).toBe('created');
    expect((await audits('provisioning.privileged.assigning')).at(-1)!.detail).toMatchObject({ groups: [ADMINS], reason: confirmation.reason });
    expect((await audits('provisioning.privileged.assigned')).at(-1)!.detail).toMatchObject({ outcome: 'assigned' });
    // Listing a group the directory does not mark makes it privileged here too.
    await list({ groups: [FINANCE] });
    expect((await preview({ adGroups: [FINANCE] })).privileged).toMatchObject([{ why: 'listed', allowed: true }]);
    await list({});
    // What the directory refuses to add is not reported as assigned.
    fake.refuse.set(ADMINS.toLowerCase(), 'Insufficient access rights');
    const refused = (await make({ firstName: 'Priv', lastName: 'Three', adGroups: [ADMINS] }, { confirmation })).body.id as string;
    await run(refused);
    expect((await audits('provisioning.privileged.assigned')).at(-1)!.detail).toMatchObject({ outcome: 'assignment_failed' });
    fake.refuse.clear();
    // A group the company keeps out of reach stays out, listed or not.
    await settings({ mode: 'live', protectedGroups: [ADMINS] });
    expect((await make({ firstName: 'Priv', lastName: 'Two', adGroups: [ADMINS] }, { confirmation })).body).toMatchObject({ error: 'privileged_groups' });
    expect((await list({})).body).toMatchObject({ error: 'group_reserved' });
    await settings();
    await list({ groups: [] });
    forget();
  });

  it('stops trying an administrator password after a few wrong ones', async () => {
    await settings({ mode: 'live' });
    const tries = [];
    for (let n = 0; n < 6; n += 1) tries.push((await make({ firstName: 'Pat', lastName: 'Four' }, { operator: { ...OPERATOR, password: 'wrong' } })).status);
    expect(tries).toEqual([422, 422, 422, 422, 422, 429]);
    await sql("delete from login_attempts where key like 'adcred|%'");
    await settings();
  });
});

describe('activity and health', () => {
  const EXCHANGE = { exchangeAppId: 'app', exchangeOrganization: 'example.onmicrosoft.com', exchangeThumbprint: 'A'.repeat(40) };
  const health = async () => (await admin.call('GET', '/api/provisioning/health')).body;

  it('is for administrators only', async () => {
    for (const path of ['/api/provisioning/health', '/api/provisioning/activity']) expect((await operator.call('GET', path)).status).toBe(403);
    expect((await operator.call('POST', '/api/provisioning/health/check')).status).toBe(403);
  });

  it('says what is set up and what answers', async () => {
    await settings();
    expect(await health()).toMatchObject({ mode: 'simulated', directory: { configured: true }, exchange: { configured: false, check: null }, membershipWrites: { ad: false, cloud: false } });
    expect((await admin.call('POST', '/api/provisioning/health/check')).body.ad).toEqual({ status: 'ok', message: '' });
    fake.failWith = { method: 'searchGroups', error: new DirectoryError('Server down', 'timeout') };
    cloudOff = true;
    expect((await admin.call('POST', '/api/provisioning/health/check')).body).toEqual({ ad: { status: 'failed', message: 'Server down' }, cloud: { status: 'off', message: '' } });
    expect((await admin.call('POST', '/api/provisioning/health/exchange-check')).body).toMatchObject({ error: 'exchange_not_set' });
  });

  it('keeps the last Exchange check of the connected organization', async () => {
    await settings(EXCHANGE);
    expect((await admin.call('POST', '/api/provisioning/health/exchange-check')).status).toBe(201);
    await probeExchange(context, 'test');
    expect((await health()).exchange.check).toMatchObject({ error: '', result: { moduleVersion: '3.4.0', reads: { mailbox: true } } });
    exchange.failWith = new DirectoryError('The certificate was not found', 'unavailable');
    await probeExchange(context, 'test');
    exchange.failWith = null;
    expect((await health()).exchange.check).toMatchObject({ result: null, error: 'The certificate was not found' });
    // Another organization's answer says nothing about this one.
    await settings({ ...EXCHANGE, exchangeOrganization: 'other.onmicrosoft.com' });
    expect((await health()).exchange.check).toBeNull();
    await settings();
  });

  it('lists what people did apart from what happened by itself', async () => {
    const list = async (view: string) => (await admin.call('GET', `/api/provisioning/activity?view=${view}`)).body;
    const [people, automatic, all] = [await list('people'), await list('automatic'), await list('all')];
    expect(people.total + automatic.total).toBe(all.total);
    expect(people.items.every((row: { actor: string }) => row.actor !== 'system')).toBe(true);
    expect(automatic.items.map((row: { action: string }) => row.action)).toContain('provisioning.exchange.checked');
    expect(people.summary.lastPerson.actor).toBe('admin@example.com');
    expect((await admin.call('GET', '/api/provisioning/activity?view=all&page=999')).body.items).toEqual([]);
  });

  it('filters the activity by text in the event, the person or the target, and by whether it went well', async () => {
    const ask = async (query: string) => (await admin.call('GET', `/api/provisioning/activity?view=all&${query}`)).body;
    const everything = await ask('');
    const exchangeOnly = await ask('q=exchange');
    expect(exchangeOnly.total).toBeGreaterThan(0);
    expect(exchangeOnly.total).toBeLessThan(everything.total);
    expect(exchangeOnly.items.every((row: { action: string; actor: string; detail: object }) => JSON.stringify(row).toLowerCase().includes('exchange'))).toBe(true);
    expect((await ask('q=admin%40example.com')).items.every((row: { actor: string }) => row.actor === 'admin@example.com')).toBe(true);
    expect((await ask('q=%25')).total).toBe(0);
    const failed = await ask('result=failed');
    const well = await ask('result=ok');
    expect(failed.total + well.total).toBe(everything.total);
    expect(failed.items.every((row: { action: string }) => /\.(failed|rejected|uncertain)$/.test(row.action))).toBe(true);
  });
});

describe('reading Microsoft 365 groups', () => {
  const ID = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
  const teams = g(ID(1), 'Sales team');
  const list = g(ID(2), 'All sales', { type: 'DistributionList' });
  const secure = g(ID(3), 'Sales files', { type: 'CloudSecurityGroup' });
  const rule = g(ID(4), 'Everyone in HQ', { dynamic: true });
  const synced = g(ID(5), 'Synced', { syncedFromAd: true });

  it('says what a plan may hold and why the rest cannot be added', () => {
    expect(classifyCloud(teams)).toMatchObject({ kind: 'm365', addable: true, auto: true, why: null });
    // A security group may give a lot of access: offered, never put in by itself.
    expect(classifyCloud(secure)).toMatchObject({ kind: 'security', addable: true, auto: false });
    expect(classifyCloud(list)).toMatchObject({ addable: false, why: 'needs_exchange' });
    expect(classifyCloud(g(ID(6), 'x', { type: 'MailEnabledSecurityGroup' }))).toMatchObject({ addable: false, why: 'needs_exchange' });
    expect(classifyCloud(rule)).toMatchObject({ addable: false, why: 'dynamic' });
    expect(classifyCloud(synced)).toMatchObject({ addable: false, why: 'synced' });
    expect(classifyCloud(g(ID(7), 'x', { type: 'Unknown' }))).toMatchObject({ addable: false, why: 'unknown' });
  });

  it('fits a long group name to what a plan accepts', () => {
    const long = viewOf(g(ID(8), `${'x'.repeat(250)}[team]`), 1);
    const item = itemOf(long);
    expect(item?.name.length).toBeLessThanOrEqual(200);
    expect(itemOf({ ...long, addable: false })).toBeNull();
    expect(itemOf(viewOf(g(ID(9), '[[]]'), 1))?.name).toBe(ID(9));
  });

  it('counts only the people Microsoft answered for, and puts by itself only what nearly all have', () => {
    const read = [[teams, secure], [teams, secure], [teams], [teams, list]];
    const found = recommendCloud(read);
    expect(found.sampled).toBe(4);
    // Teams: 4 of 4 and safe to give. Security: 2 of 4, offered. The list: 1 of 4, dropped.
    expect(found.groups.map((group) => [group.name, group.coverage, group.auto])).toEqual([['Sales team', 1, true], ['Sales files', 0.5, false]]);
    expect(recommendCloud([])).toEqual({ sampled: 0, groups: [] });
  });

  it('reads the groups of the person being copied, and a Microsoft that is off or down never stops the plan', async () => {
    await settings();
    fake.addUser({ sam: 'nube', displayName: 'Nube Uno', dn: 'CN=Nube,OU=Staff,DC=example,DC=test' });
    cloudOf.set('nube@example.test', [teams, list, rule]);
    const found = (await admin.call('GET', '/api/provisioning/lookup/user?identity=nube')).body as { cloud: { status: string; groups: { name: string; addable: boolean; auto: boolean; why: string | null }[] } };
    expect(found.cloud.status).toBe('ok');
    expect(found.cloud.groups.map((group) => [group.name, group.addable, group.auto, group.why])).toEqual([['Sales team', true, true, null], ['All sales', false, false, 'needs_exchange'], ['Everyone in HQ', false, false, 'dynamic']]);
    cloudOf.delete('nube@example.test');
    expect(((await admin.call('GET', '/api/provisioning/lookup/user?identity=nube')).body as { cloud: { status: string } }).cloud.status).toBe('not_in_cloud');
    cloudBroken = true;
    const down = await admin.call('GET', '/api/provisioning/lookup/user?identity=nube');
    expect(down.status).toBe(200);
    expect((down.body as { cloud: { status: string } }).cloud.status).toBe('unavailable');
    cloudBroken = false;
    cloudOff = true;
    expect(((await admin.call('GET', '/api/provisioning/lookup/user?identity=nube')).body as { cloud: { status: string } }).cloud.status).toBe('off');
    cloudOff = false;
    fake.users.delete('nube');
  });

  it('searches groups by name, and only for people who may create users', async () => {
    cloudCatalog = [teams, list, secure];
    const found = (await admin.call('GET', '/api/provisioning/lookup/cloud-groups?q=sales')).body as { status: string; groups: { name: string }[] };
    expect(found.status).toBe('ok');
    expect(found.groups.map((group) => group.name)).toEqual(['Sales team', 'All sales', 'Sales files']);
    expect((await admin.call('GET', '/api/provisioning/lookup/cloud-groups?q=s')).status).toBe(400);
    cloudBroken = true;
    expect(((await admin.call('GET', '/api/provisioning/lookup/cloud-groups?q=sales')).body as { status: string }).status).toBe('unavailable');
    cloudBroken = false;
    cloudOff = true;
    expect(((await admin.call('GET', '/api/provisioning/lookup/cloud-groups?q=sales')).body as { status: string }).status).toBe('off');
    cloudOff = false;
    expect((await viewer.call('GET', '/api/provisioning/lookup/cloud-groups?q=sales')).status).toBe(403);
  });

  it('recommends cloud groups from up to ten similar people', async () => {
    await settings();
    for (let index = 1; index <= 12; index += 1) {
      const sam = `c${index}`;
      fake.addUser({ sam, displayName: sam, department: 'Nube', office: 'Sede', title: 'Analista' });
      cloudOf.set(`${sam}@example.test`, index <= 11 ? [teams, secure] : [teams]);
    }
    // One person Microsoft does not know yet is left out of the count, not counted as having nothing.
    cloudOf.delete('c1@example.test');
    const found = (await admin.call('GET', '/api/provisioning/recommendations?department=Nube&office=Sede&title=Analista')).body as {
      cloud: { status: string; sampled: number; groups: { name: string; auto: boolean; coverage: number }[] };
    };
    expect(found.cloud.status).toBe('ok');
    expect(found.cloud.sampled).toBeLessThanOrEqual(10);
    expect(found.cloud.sampled).toBeGreaterThan(5);
    expect(found.cloud.groups.find((group) => group.name === 'Sales team')).toMatchObject({ auto: true, coverage: 1 });
    cloudBroken = true;
    expect(((await admin.call('GET', '/api/provisioning/recommendations?department=Nube&office=Sede&title=Analista')).body as { cloud: { status: string } }).cloud.status).toBe('unavailable');
    cloudBroken = false;
    for (let index = 1; index <= 12; index += 1) { fake.users.delete(`c${index}`); cloudOf.delete(`c${index}@example.test`); }
  });
});

describe('why the directory refused', () => {
  it('turns what Windows says into a cause, and keeps its words when it cannot tell', () => {
    const refused = (text: string, code: 'refused' | 'timeout' = 'refused') => failureCode(new DirectoryError(text, code));
    expect(refused('Access is denied')).toBe('ad_insufficient_rights');
    expect(refused('Insufficient access rights to perform the operation')).toBe('ad_insufficient_rights');
    expect(refused('The specified account already exists')).toBe('ad_already_exists');
    expect(refused('The password does not meet the length, complexity, or history requirement of the domain.')).toBe('ad_password_policy');
    expect(refused('Cannot find an object with identity: OU=Gone,DC=x')).toBe('ad_ou_missing');
    expect(refused('The server is not operational')).toBe('ad_unreachable');
    expect(refused('anything', 'timeout')).toBe('ad_timeout');
    expect(refused('Something nobody expected')).toBe('Something nobody expected');
  });
});

describe('groups people in the same role have', () => {
  const person = (sam: string, department: string, office: string, title: string, memberOf: string[]) => ({ sam, displayName: sam, department, office, title, memberOf });
  const ALL = 'CN=Domain Users,CN=Users,DC=example,DC=test';
  const staff = [
    person('a', 'Sales', 'HQ', 'Rep', [ALL, SALES, FINANCE]),
    person('b', 'sales ', 'hq', 'rep', [ALL, SALES, FINANCE]),
    person('c', 'Sales', 'HQ', 'Rep', [ALL, SALES]),
    person('d', 'Sales', 'Remote', 'Manager', [ALL, SALES]),
    person('e', 'Support', 'HQ', 'Rep', [ALL, 'CN=Tickets,OU=Groups,DC=example,DC=test']),
  ];

  it('uses the narrowest group of similar people that exists, and says how many it counted', () => {
    const exact = recommend(staff, { department: 'Sales', office: 'HQ', title: 'Rep' });
    expect(exact).toMatchObject({ scope: 'exact', matched: 3 });
    // Everybody is in Domain Users, so it says nothing; Sales has all three, Finance two of three.
    expect(exact.groups.map((group) => [group.cn, group.decision, Math.round(group.coverage * 100)])).toEqual([['Sales', 'required', 100], ['Finance', 'suggested', 67]]);
    expect(recommend(staff, { department: 'Sales', office: 'HQ', title: 'Wizard' })).toMatchObject({ scope: 'department_office', matched: 3 });
    expect(recommend(staff, { department: 'Sales', office: 'Nowhere', title: '' })).toMatchObject({ scope: 'department', matched: 4 });
    expect(recommend(staff, { department: 'Nothing', office: '', title: '' })).toMatchObject({ scope: 'none', groups: [] });
  });

  it('offers nothing when no department is known, instead of comparing people who have none', () => {
    const blank = [person('x', '', '', '', [SALES]), person('y', '', '', '', [SALES])];
    expect(recommend(blank, { department: '', office: '', title: '' })).toMatchObject({ scope: 'none', matched: 0, groups: [] });
  });

  it('drops groups that fewer than half of the people have', () => {
    const mixed = [person('a', 'Ops', '', '', [SALES]), person('b', 'Ops', '', '', [FINANCE]), person('c', 'Ops', '', '', ['CN=Other,OU=Groups,DC=example,DC=test']), person('d', 'Ops', '', '', ['CN=Odd,OU=Groups,DC=example,DC=test'])];
    expect(recommend(mixed, { department: 'ops', office: '', title: '' }).groups).toEqual([]);
    // Exactly half is enough to be offered, not to be taken for granted.
    expect(recommend([...mixed.slice(0, 2)], { department: 'ops', office: '', title: '' }).groups.map((group) => group.decision)).toEqual(['suggested', 'suggested']);
  });

  it('lets what came with a role leave with it, and never touches what the person decided', () => {
    const role = (...names: string[]) => names.map((name) => adChoice(`CN=${name},DC=example,DC=test`, name));
    const names = (list: Choice[]) => list.map((entry) => entry.name);
    const first = follow([], [], role('Sales', 'Printers'));
    expect(first).toMatchObject({ capped: false, chosen: [{ name: 'Sales', auto: true }, { name: 'Printers', auto: true }] });
    // Added by hand: it stays whatever the role is. Taken out by hand: the role does not put it back.
    let state = toggle(first.chosen, [], role('Vpn')[0]!);
    state = toggle(state.chosen, state.declined, role('PRINTERS')[0]!);
    expect(names(state.chosen)).toEqual(['Sales', 'Vpn']);
    const other = follow(state.chosen, state.declined, role('Finance', 'Printers'));
    expect(names(other.chosen)).toEqual(['Vpn', 'Finance']);
    // The same role again changes nothing, and with no role only the person's own remain.
    expect(follow(other.chosen, state.declined, role('Finance', 'Printers')).chosen).toEqual(other.chosen);
    expect(names(follow(other.chosen, state.declined, []).chosen)).toEqual(['Vpn']);
    // Added again by hand after taking it out.
    expect(toggle(state.chosen, state.declined, role('Printers')[0]!).declined).toEqual([]);
  });

  it('never chooses more than a plan holds, and says that something did not fit', () => {
    const many = Array.from({ length: 205 }, (_, index) => adChoice(`CN=G${index},DC=example,DC=test`, `G${index}`));
    const boxes = Array.from({ length: 101 }, (_, index) => mailboxChoice({ smtp: `m${index}@example.com`, name: `M${index}` }, 'SendAs'));
    const result = follow([], [], [...many, ...boxes]);
    expect(result.capped).toBe(true);
    expect([result.chosen.filter((entry) => entry.dn).length, result.chosen.filter((entry) => entry.item).length]).toEqual([200, 100]);
    expect(toggle(result.chosen, [], adChoice('CN=More,DC=example,DC=test', 'More')).chosen).toHaveLength(300);
  });

  it('brings from a person or a role only what may be given without asking', () => {
    const view = { status: 'ok' as const, groups: [viewOf(g(GUID, 'Team')), viewOf(g(GUID2, 'Vpn access', { type: 'CloudSecurityGroup' }))] };
    const mailboxes = { status: 'ok' as const, syncedAt: null, unread: 0, assignable: true, items: [{ name: 'Sales box', smtp: 'sales@example.com', rights: ['FullAccess' as const, 'SendAs' as const], auto: ['FullAccess' as const], coverage: 1 }] };
    const person = { sam: 'x', upn: '', displayName: '', department: '', office: '', title: '', company: '', description: '', ou: '', cloud: view, mailboxes, groups: [{ dn: SALES, cn: 'Sales', copy: true, why: null }, { dn: 'CN=Domain Admins,DC=example,DC=test', cn: 'Domain Admins', copy: false, why: 'privileged' }] };
    expect(fromPerson(person).map((entry) => entry.name)).toEqual(['Sales', 'Team', 'Sales box']);
    expect(fromPerson({ ...person, mailboxes: { ...mailboxes, assignable: false }, cloud: { ...view, status: 'unavailable' } }).map((entry) => entry.name)).toEqual(['Sales']);
    const group = (name: string, decision: 'required' | 'suggested', copy = true) => ({ dn: `CN=${name},DC=example,DC=test`, cn: name, coverage: 1, decision, sample: [], copy, why: copy ? null : 'privileged' as const });
    expect(fromRole({ scope: 'exact', matched: 3, truncated: false, people: [], cloud: view, mailboxes, groups: [group('Sales', 'required'), group('Vpn', 'suggested'), group('Power', 'required', false)] }).map((entry) => entry.name)).toEqual(['Sales', 'Team', 'Sales box']);
  });

  it('shows full names of the directory as a person would read them', () => {
    expect(nameOf('CN=Muñoz\\, José,OU=Staff,DC=example,DC=test')).toBe('Muñoz, José');
    expect(pathOf('OU=Sales\\, EMEA,OU=Staff,DC=example,DC=test')).toBe('Staff › Sales, EMEA');
    expect(pathOf('DC=example,DC=test')).toBe('DC=example,DC=test');
  });

  it('narrows the choices by what was chosen so far', () => {
    const all = staff.map(({ department, office, title }) => ({ department, office, title }));
    expect(scopeChoices(all, { department: '', office: '' }).departments).toEqual(['sales', 'Sales', 'Support'].sort((a, b) => a.localeCompare(b)));
    expect(scopeChoices(all, { department: 'sales', office: '' })).toMatchObject({ offices: ['hq', 'HQ', 'Remote'].sort((a, b) => a.localeCompare(b)) });
    expect(scopeChoices(all, { department: 'Sales', office: 'Remote' }).titles).toEqual(['Manager']);
  });

  it('answers from the directory, never offering a group that gives power', async () => {
    await settings();
    const ROLE = 'CN=Ops Admin,OU=Groups,DC=example,DC=test';
    fake.addGroup(ROLE, { adminCount: 1 });
    for (const sam of ['r1', 'r2', 'r3']) fake.addUser({ sam, displayName: sam, department: 'Rol', office: 'Oficina', title: 'Jefe', memberOf: [SALES, ROLE, 'CN=Gone,OU=Groups,DC=example,DC=test'] });
    fake.addUser({ sam: 'r4', displayName: 'r4', department: 'Rol', office: 'Oficina', title: 'Jefe', memberOf: [SALES] });
    fake.disabled.add('r4');
    const found = (await admin.call('GET', '/api/provisioning/recommendations?department=Rol&office=Oficina&title=Jefe')).body as {
      scope: string; matched: number; groups: { cn: string; copy: boolean; why: string | null; decision: string }[];
    };
    // The disabled account is not counted.
    expect(found).toMatchObject({ scope: 'exact', matched: 3 });
    expect(found.groups.map((group) => [group.cn, group.decision, group.copy, group.why]).sort()).toEqual([
      ['Gone', 'required', false, 'unverified'], ['Ops Admin', 'required', false, 'privileged'], ['Sales', 'required', true, null],
    ]);
    expect((await admin.call('GET', '/api/provisioning/recommendations?department=')).body).toMatchObject({ scope: 'none', groups: [] });
    const lists = (await admin.call('GET', '/api/provisioning/lookup/scopes?department=Rol')).body as { departments: string[]; offices: string[]; titles: string[] };
    expect(lists.departments).toContain('Rol');
    expect(lists.offices).toEqual(['Oficina']);
    fake.failWith = { method: 'similarUsers', error: new DirectoryError('down', 'unavailable') };
    expect((await admin.call('GET', '/api/provisioning/recommendations?department=Rol')).status).toBe(503);
    for (const sam of ['r1', 'r2', 'r3', 'r4']) fake.users.delete(sam);
    fake.disabled.clear();
  });

  it('is for people who may create users', async () => {
    expect((await viewer.call('GET', '/api/provisioning/recommendations?department=Rol')).status).toBe(403);
    expect((await viewer.call('GET', '/api/provisioning/lookup/scopes')).status).toBe(403);
  });
});

describe('simulated creation', () => {
  it('changes nothing in the directory and says so', async () => {
    const created = await make();
    expect(created.status).toBe(201);
    const id = created.body.id as string;
    await run(id);
    const row = await detail(id);
    expect(row).toMatchObject({ status: 'simulated', simulated: true, sam: 'josemunoz', passwordAvailable: false });
    expect(fake.created).toHaveLength(0);
    expect(fake.added).toHaveLength(0);
    expect(await secrets.get(orgId, `provisioning.password.${id}`)).toBeNull();
  });

  it('does not block the real account of the same person', async () => {
    expect((await make()).status).toBe(201);
    expect((await make()).status).toBe(201);
  });
});

describe('refusing what is not allowed', () => {
  it('refuses privileged and unconfirmed groups on the server, whatever the screen said', async () => {
    const privileged = await make({ adGroups: [SALES, 'CN=Domain Admins,CN=Users,DC=example,DC=test'] });
    expect(privileged.status).toBe(422);
    expect(privileged.body).toMatchObject({ error: 'privileged_groups' });
    const company = await make({ adGroups: [FINANCE] }, {});
    expect(company.status).toBe(201);
    await settings({ protectedGroups: [FINANCE] });
    expect((await make({ adGroups: [FINANCE] })).body).toMatchObject({ error: 'privileged_groups' });
    await settings();
    expect((await make({ adGroups: ['CN=Gone,OU=Groups,DC=example,DC=test'] })).body).toMatchObject({ error: 'unverified_groups' });
  });

  it('refuses a retry that carries another typed password', async () => {
    const plan = planOf({ firstName: 'Typed', lastName: 'Retry' });
    const shown = (await admin.call('POST', '/api/provisioning/plan', plan)).body as { version: string };
    const body = { ...plan, id: crypto.randomUUID(), planVersion: shown.version, password: 'First-Password-1234' };
    expect((await admin.call('POST', '/api/provisioning/requests', body)).status).toBe(201);
    expect((await admin.call('POST', '/api/provisioning/requests', body)).status).toBe(201);
    expect((await admin.call('POST', '/api/provisioning/requests', { ...body, password: 'Other-Password-5678' })).body).toMatchObject({ error: 'id_reused' });
  });

  it('keeps one request and its password when the same submission arrives twice at once', async () => {
    const plan = planOf({ firstName: 'Both', lastName: 'Clicks' });
    const shown = (await admin.call('POST', '/api/provisioning/plan', plan)).body as { version: string };
    const body = { ...plan, id: crypto.randomUUID(), planVersion: shown.version, password: '' };
    const answers = await Promise.all([admin.call('POST', '/api/provisioning/requests', body), admin.call('POST', '/api/provisioning/requests', body)]);
    expect(answers.map((answer) => answer.body.id)).toEqual([body.id, body.id]);
    expect((await sql('select 1 from provisioning_requests where id = $1', [body.id])).length).toBe(1);
    expect(await secrets.get(orgId, `provisioning.password.${body.id}`)).toMatch(/^g:.{16,}/);
    const other = await Promise.all([admin.call('POST', '/api/provisioning/requests', { ...body, department: 'Other' }), admin.call('POST', '/api/provisioning/requests', { ...body, department: 'Another' })]);
    expect(other.map((answer) => answer.body.error)).toEqual(['id_reused', 'id_reused']);
    await run(body.id);
    expect((await detail(body.id)).status).not.toBe('failed');
  });

  it('refuses a plan that is not the one that was reviewed, and unsafe text', async () => {
    const plan = planOf();
    expect((await admin.call('POST', '/api/provisioning/requests', { ...plan, id: crypto.randomUUID(), planVersion: 'deadbeef', password: '' })).body).toMatchObject({ error: 'plan_changed' });
    expect((await admin.call('POST', '/api/provisioning/requests', { ...plan, id: crypto.randomUUID(), planVersion: 'x', password: 'short' })).status).toBe(400);
    expect((await admin.call('POST', '/api/provisioning/plan', planOf({ targetOu: 'OU=x`;calc' }))).status).toBe(400);
    expect((await admin.call('POST', '/api/provisioning/plan', planOf({ cloudItems: [{ graphId: 'not-a-guid', name: 'x', kind: 'security' }] }))).status).toBe(400);
  });

  it('answers the same click once, and refuses an id used for something else', async () => {
    const plan = planOf({ firstName: 'Twice', lastName: 'Click' });
    const shown = (await admin.call('POST', '/api/provisioning/plan', plan)).body as { version: string };
    const body = { ...plan, id: crypto.randomUUID(), planVersion: shown.version, password: '' };
    const first = await admin.call('POST', '/api/provisioning/requests', body);
    const again = await admin.call('POST', '/api/provisioning/requests', body);
    expect([first.status, again.status, again.body.id]).toEqual([201, 201, body.id]);
    expect((await sql('select 1 from provisioning_requests where sam = $1', ['twiceclick'])).length).toBe(1);
    expect((await admin.call('POST', '/api/provisioning/requests', { ...body, department: 'Other' })).body).toMatchObject({ error: 'id_reused' });
  });
});

describe('live creation', () => {
  it('creates the account with a password that is only ever shown once', async () => {
    await settings({ mode: 'live' });
    const created = await make({ firstName: 'Live', lastName: 'Person', adGroups: [SALES, FINANCE] });
    const id = created.body.id as string;
    expect((await detail(id)).status).toBe('creating');
    await run(id);
    const row = await detail(id);
    expect(row).toMatchObject({ status: 'created', simulated: false, groups: { applied: [SALES, FINANCE], errors: [] }, passwordAvailable: true });
    const account = fake.created.find((entry) => entry.sam === 'liveperson')!;
    expect(account).toMatchObject({ upn: 'liveperson@example.test', targetOu: OU, department: 'Sales', proxyAddresses: ['SMTP:liveperson@example.test'] });
    expect(account.password.length).toBeGreaterThanOrEqual(16);
    expect(JSON.stringify(row)).not.toContain(account.password);
    const shown = await admin.call('POST', `/api/provisioning/requests/${id}/password`);
    expect(shown.body).toEqual({ password: account.password });
    expect((await admin.call('POST', `/api/provisioning/requests/${id}/password`)).status).toBe(409);
    expect((await detail(id)).passwordAvailable).toBe(false);
    expect((await operator.call('POST', `/api/provisioning/requests/${id}/password`)).status).toBe(403);
    const logged = JSON.stringify(await sql('select * from audit_events'));
    expect(logged).not.toContain(account.password);
    expect(logged).toContain('provisioning.password.revealed');
  });

  it('forgets a password the person typed as soon as the account exists', async () => {
    const typed = 'Typed-Password-123';
    const created = await make({ firstName: 'Typed', lastName: 'Secret' }, { password: typed });
    const id = created.body.id as string;
    await run(id);
    expect(fake.created.find((entry) => entry.sam === 'typedsecret')?.password).toBe(typed);
    expect(await secrets.get(orgId, `provisioning.password.${id}`)).toBeNull();
    expect((await admin.call('POST', `/api/provisioning/requests/${id}/password`)).status).toBe(409);
  });

  it('runs a creation only once even if the job is delivered twice', async () => {
    const id = (await make({ firstName: 'Once', lastName: 'Only' })).body.id as string;
    await Promise.all([run(id), run(id), run(id)]);
    expect(fake.created.filter((entry) => entry.sam === 'onceonly')).toHaveLength(1);
  });

  it('says "partial" when the account exists but a group was refused', async () => {
    fake.refuse.set(FINANCE.toLowerCase(), 'Insufficient access rights');
    const id = (await make({ firstName: 'Part', lastName: 'Ial', adGroups: [SALES, FINANCE] })).body.id as string;
    await run(id);
    expect(await detail(id)).toMatchObject({ status: 'partial', message: 'groups_missing', groups: { applied: [SALES], errors: [{ group: FINANCE, error: 'Insufficient access rights' }] } });
  });

  it('says "failed" when the directory refuses, and lets the same person be created again', async () => {
    fake.failWith = { method: 'createUser', error: new DirectoryError('Access denied', 'refused') };
    const first = (await make({ firstName: 'Fail', lastName: 'Then' })).body.id as string;
    await run(first);
    expect(await detail(first)).toMatchObject({ status: 'failed', message: 'ad_insufficient_rights' });
    expect(await secrets.get(orgId, `provisioning.password.${first}`)).toBeNull();
    fake.failWith = null;
    const second = await make({ firstName: 'Fail', lastName: 'Then' });
    expect(second.status).toBe(201);
    await run(second.body.id);
    expect((await detail(second.body.id)).status).toBe('created');
  });

  it('refuses a username that already exists in the directory, and one that is being created', async () => {
    expect((await make({ firstName: 'Live', lastName: 'Person' })).body).toMatchObject({ error: 'username_taken' });
    const pending = await make({ firstName: 'Race', lastName: 'Car' });
    expect(pending.status).toBe(201);
    expect((await make({ firstName: 'Race', lastName: 'Car' })).body).toMatchObject({ error: 'username_taken' });
  });

  it('does not create anything if the connection changed while the request waited', async () => {
    const id = (await make({ firstName: 'Switch', lastName: 'Mode' })).body.id as string;
    await settings({ mode: 'simulated' });
    await run(id);
    expect(await detail(id)).toMatchObject({ status: 'failed' });
    expect(fake.created.some((entry) => entry.sam === 'switchmode')).toBe(false);
    await settings({ mode: 'live' });
  });
});

describe('mode changes after a review', () => {
  it('refuses a plan reviewed as a simulation once real changes are on', async () => {
    await settings({ mode: 'simulated' });
    const plan = planOf({ firstName: 'Mode', lastName: 'Flip' });
    const shown = (await admin.call('POST', '/api/provisioning/plan', plan)).body as { version: string; simulated: boolean };
    expect(shown.simulated).toBe(true);
    await settings({ mode: 'live' });
    const sent = await admin.call('POST', '/api/provisioning/requests', { ...plan, id: crypto.randomUUID(), planVersion: shown.version, password: '' });
    expect(sent.body).toMatchObject({ error: 'plan_changed' });
  });

  it('gives a password to only one of two people asking at the same time', async () => {
    const id = (await make({ firstName: 'Race', lastName: 'Reveal' })).body.id as string;
    await run(id);
    const ask = () => admin.call('POST', `/api/provisioning/requests/${id}/password`);
    const answers = await Promise.all([ask(), ask(), ask()]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409, 409]);
  });
});

describe('cloud groups', () => {
  const group = (graphId: string, name: string) => ({ graphId, name, kind: 'security' });
  const tasksOf = (id: string) => sql<{ id: string; status: string; attempts: number; error: string | null }>('select id, status, attempts, error from provisioning_tasks where request_id = $1 order by name', [id]);
  const due = () => sql('update provisioning_tasks set next_at = now() - interval \'1 minute\'');

  it('waits for the account to reach the cloud, then adds it', async () => {
    cloudCalls.length = 0;
    const id = (await make({ firstName: 'Cloud', lastName: 'One', cloudItems: [group(GUID, 'All staff'), group(GUID2, 'Sales team')] })).body.id as string;
    expect((await tasksOf(id)).map((task) => task.status)).toEqual(['waiting', 'waiting']);
    await run(id);
    await applyCloudTasks(context, 'test');
    expect(cloudCalls).toHaveLength(0);
    cloudAnswer = { result: 'wait', reason: 'not_in_cloud' };
    await due();
    await applyCloudTasks(context, 'test');
    expect(await tasksOf(id)).toMatchObject([{ status: 'waiting', attempts: 1, error: 'not_in_cloud' }, { status: 'waiting', attempts: 1 }]);
    await applyCloudTasks(context, 'test');
    expect(cloudCalls).toHaveLength(2);
    cloudAnswer = { result: 'added' };
    await due();
    await applyCloudTasks(context, 'test');
    expect((await tasksOf(id)).map((task) => task.status)).toEqual(['applied', 'applied']);
    expect((await detail(id)).open).toBe(0);
  });

  it('waits for the Microsoft 365 license before giving the groups, unless the company turned that off', async () => {
    cloudCalls.length = 0;
    cloudAnswer = { result: 'added' };
    const id = (await make({ firstName: 'Cloud', lastName: 'Licensed', cloudItems: [group(GUID, 'All staff')] })).body.id as string;
    await run(id);
    const upn = ((await sql<{ upn: string }>('select upn from provisioning_requests where id = $1', [id]))[0]!).upn;
    cloudOf.set(upn, []);
    licensesOf.set(upn, 0);
    await due();
    await applyCloudTasks(context, 'test');
    expect(cloudCalls).toHaveLength(0);
    expect(await tasksOf(id)).toMatchObject([{ status: 'waiting', attempts: 1, error: 'waiting_license' }]);
    licensesOf.set(upn, 1);
    await due();
    await applyCloudTasks(context, 'test');
    expect(cloudCalls).toHaveLength(1);
    expect((await tasksOf(id)).map((task) => task.status)).toEqual(['applied']);
    // Turned off, the groups are given as soon as the account exists.
    const other = (await make({ firstName: 'Cloud', lastName: 'Unlicensed', cloudItems: [group(GUID, 'All staff')] })).body.id as string;
    await run(other);
    const otherUpn = ((await sql<{ upn: string }>('select upn from provisioning_requests where id = $1', [other]))[0]!).upn;
    cloudOf.set(otherUpn, []);
    licensesOf.set(otherUpn, 0);
    await settings({ mode: 'live', waitForLicense: false });
    await due();
    await applyCloudTasks(context, 'test');
    expect(cloudCalls).toHaveLength(2);
    await settings({ mode: 'live' });
  });

  it('stops after a refusal, and a person can retry or cancel it', async () => {
    const id = (await make({ firstName: 'Cloud', lastName: 'Two', cloudItems: [group(GUID, 'All staff')] })).body.id as string;
    await run(id);
    cloudAnswer = { result: 'refused', reason: 'Insufficient privileges' };
    await due();
    await applyCloudTasks(context, 'test');
    const [task] = await tasksOf(id);
    expect(task).toMatchObject({ status: 'failed', error: 'Insufficient privileges' });
    expect((await operator.call('POST', `/api/provisioning/tasks/${task!.id}/retry`)).status).toBe(403);
    expect((await admin.call('POST', `/api/provisioning/tasks/${task!.id}/retry`)).status).toBe(200);
    expect((await admin.call('POST', `/api/provisioning/tasks/${task!.id}/retry`)).status).toBe(409);
    expect((await tasksOf(id))[0]).toMatchObject({ status: 'waiting', attempts: 0 });
    expect((await admin.call('POST', `/api/provisioning/tasks/${task!.id}/cancel`)).status).toBe(200);
    expect((await admin.call('POST', `/api/provisioning/tasks/${task!.id}/cancel`)).status).toBe(409);
    expect((await tasksOf(id))[0]!.status).toBe('cancelled');
  });

  it('tries again later when Microsoft 365 is not connected, and gives up after many tries', async () => {
    const id = (await make({ firstName: 'Cloud', lastName: 'Three', cloudItems: [group(GUID, 'All staff')] })).body.id as string;
    await run(id);
    cloudOff = true;
    await due();
    await applyCloudTasks(context, 'test');
    expect((await tasksOf(id))[0]).toMatchObject({ status: 'waiting', attempts: 1, error: 'graph_off' });
    await sql('update provisioning_tasks set attempts = 11, next_at = now() - interval \'1 minute\' where request_id = $1', [id]);
    await applyCloudTasks(context, 'test');
    expect((await tasksOf(id))[0]).toMatchObject({ status: 'failed', attempts: 12 });
  });

  it('stops all cloud writes while the simulation is selected', async () => {
    const id = (await make({ firstName: 'Cloud', lastName: 'Paused', cloudItems: [group(GUID, 'All staff')] })).body.id as string;
    await run(id);
    cloudCalls.length = 0;
    await settings({ mode: 'simulated' });
    await due();
    await applyCloudTasks(context, 'test');
    expect(cloudCalls).toHaveLength(0);
    await settings({ mode: 'live' });
    await applyCloudTasks(context, 'test');
    expect(cloudCalls.length).toBeGreaterThan(0);
  });

  it('does not touch the cloud for a simulated request or a request that failed', async () => {
    cloudCalls.length = 0;
    fake.failWith = { method: 'createUser', error: new DirectoryError('Access denied', 'refused') };
    const id = (await make({ firstName: 'Cloud', lastName: 'Four', cloudItems: [group(GUID, 'All staff')] })).body.id as string;
    await run(id);
    expect((await tasksOf(id))[0]!.status).toBe('cancelled');
    await due();
    await applyCloudTasks(context, 'test');
    expect(cloudCalls).toHaveLength(0);
  });
});

describe('unfinished creations and retention', () => {
  it('reports a creation that never finished instead of repeating it', async () => {
    const started = (await make({ firstName: 'Stuck', lastName: 'Started' })).body.id as string;
    const waiting = (await make({ firstName: 'Stuck', lastName: 'Waiting' })).body.id as string;
    await sql("update provisioning_requests set message = 'started' where id = $1", [started]);
    await sql("update provisioning_requests set updated_at = now() - interval '20 minutes' where id = $1", [started]);
    await sql("update provisioning_requests set updated_at = now() - interval '7 hours' where id = $1", [waiting]);
    await closeStuck(context);
    expect(await detail(started)).toMatchObject({ status: 'failed', message: 'outcome_unknown' });
    expect(await detail(waiting)).toMatchObject({ status: 'failed', message: 'never_started' });
    await run(started);
    expect(fake.created.some((entry) => entry.sam === 'stuckstarted')).toBe(false);
  });

  it('starts a saved request whose job never ran, once', async () => {
    const id = (await make({ firstName: 'Lost', lastName: 'Job' })).body.id as string;
    await startWaiting(context, 'test');
    expect((await detail(id)).status).toBe('creating');
    await sql("update provisioning_requests set updated_at = now() - interval '2 minutes' where id = $1", [id]);
    await Promise.all([startWaiting(context, 'test'), startWaiting(context, 'test')]);
    expect((await detail(id)).status).toBe('created');
    expect(fake.created.filter((entry) => entry.sam === 'lostjob')).toHaveLength(1);
  });

  it('keeps an account that is known to exist when the worker stopped before finishing', async () => {
    const id = (await make({ firstName: 'Half', lastName: 'Done' })).body.id as string;
    await sql("update provisioning_requests set message = 'account_created', updated_at = now() - interval '20 minutes' where id = $1", [id]);
    await secrets.set(orgId, `provisioning.password.${id}`, 'g:keep-me-please');
    await closeStuck(context);
    expect(await detail(id)).toMatchObject({ status: 'partial', passwordAvailable: true });
    await sql("update provisioning_requests set updated_at = now() where id = $1", [id]);
  });

  it('puts a membership that never reported back in the queue again', async () => {
    const id = (await make({ firstName: 'Lost', lastName: 'Write', cloudItems: [{ graphId: GUID, name: 'All staff', kind: 'security' }] })).body.id as string;
    await sql("update provisioning_tasks set status = 'applying', updated_at = now() - interval '20 minutes' where request_id = $1", [id]);
    await closeStuck(context);
    expect((await sql<{ status: string }>('select status from provisioning_tasks where request_id = $1', [id]))[0]!.status).toBe('waiting');
  });

  it('forgets uncollected passwords and old requests every day', async () => {
    const id = (await make({ firstName: 'Old', lastName: 'Password' })).body.id as string;
    await run(id);
    expect(await secrets.get(orgId, `provisioning.password.${id}`)).not.toBeNull();
    await sql("update secrets set updated_at = now() - interval '2 days' where key = $1", [`provisioning.password.${id}`]);
    await sql("update provisioning_requests set created_at = now() - interval '6 years' where id = $1", [id]);
    await daily.run(context);
    expect(await secrets.get(orgId, `provisioning.password.${id}`)).toBeNull();
    expect((await sql('select 1 from provisioning_requests where id = $1', [id])).length).toBe(0);
  });
});

describe('lists', () => {
  it('pages the requests, newest first, and never leaks another company', async () => {
    const list = (await admin.call('GET', '/api/provisioning/requests?page=1')).body as { items: { sam: string }[]; total: number; pageSize: number };
    expect(list.total).toBeGreaterThan(5);
    expect(list.items.length).toBeLessThanOrEqual(list.pageSize);
    expect((await admin.call('GET', '/api/provisioning/requests?state=failed')).body.items.every((item: { status: string }) => item.status === 'failed')).toBe(true);
    expect((await admin.call('GET', `/api/provisioning/requests/${crypto.randomUUID()}`)).status).toBe(404);
  });
});

describe('what is not finished', () => {
  const now = async (client = admin) => (await client.call('GET', '/api/provisioning/now')).body as { items: { id: string; status: string; open: number; attention: string[] }[]; more: boolean };
  const row = async (id: string) => (await now()).items.find((item) => item.id === id);
  const due = () => sql("update provisioning_tasks set next_at = now() - interval '1 minute'");
  const cloudItems = [{ graphId: GUID, name: 'All staff', kind: 'security' }];

  it('lists a new person until everything is done, and says what asks for a look', async () => {
    await sql('delete from provisioning_requests');
    await sql("delete from secrets where key like 'provisioning.password.%'");
    await settings({ mode: 'live' });
    expect((await viewer.call('GET', '/api/provisioning/now')).status).toBe(403);
    expect((await now(operator)).items).toEqual([]);
    const id = (await make({ firstName: 'Now', lastName: 'One', cloudItems })).body.id as string;
    expect(await row(id)).toMatchObject({ status: 'creating', open: 1, attention: [] });
    await run(id);
    // The password that was made has not been given to anybody.
    expect(await row(id)).toMatchObject({ status: 'created', open: 1, attention: ['password'] });
    await admin.call('POST', `/api/provisioning/requests/${id}/password`);
    expect(await row(id)).toMatchObject({ attention: [] });
    // Back to the simulation: what was waiting does not move, and that is said.
    await settings();
    expect(await row(id)).toMatchObject({ attention: ['cloud_paused'] });
    await settings({ mode: 'live' });
    cloudAnswer = { result: 'refused', reason: 'Insufficient privileges' };
    await due();
    await applyCloudTasks(context, 'test');
    // The account exists, but it is not finished: the lists say so too.
    expect(await row(id)).toMatchObject({ status: 'created', open: 0, attention: ['cloud_failed'] });
    const listed = (await admin.call('GET', '/api/provisioning/requests?q=now%20one')).body as { items: { id: string; attention: string[] }[] };
    expect(listed.items).toMatchObject([{ id, attention: ['cloud_failed'] }]);
    // Somebody took care of it by hand.
    expect((await operator.call('POST', `/api/provisioning/requests/${id}/settle`)).status).toBe(403);
    expect((await admin.call('POST', `/api/provisioning/requests/${id}/settle`)).status).toBe(200);
    expect((await admin.call('POST', `/api/provisioning/requests/${id}/settle`)).status).toBe(409);
    expect(await row(id)).toBeUndefined();
    expect(await detail(id)).toMatchObject({ settledBy: 'admin@example.com', attention: [] });
    // Tried again and failed again: that is new.
    const [task] = (await detail(id)).tasks as { id: string }[];
    await admin.call('POST', `/api/provisioning/tasks/${task!.id}/retry`);
    await due();
    await applyCloudTasks(context, 'test');
    expect(await row(id)).toMatchObject({ attention: ['cloud_failed'] });
    // It counts from the day the group failed, however old the person's account is; an old failure is left to History.
    await sql("update provisioning_requests set created_at = now() - interval '60 days'");
    expect(await row(id)).toMatchObject({ attention: ['cloud_failed'] });
    await sql("update provisioning_requests set settled_at = null");
    await sql("update provisioning_tasks set updated_at = now() - interval '31 days'");
    expect(await row(id)).toBeUndefined();
  });

  it('forgets an attempt that failed once the same person was created, and never asks about a simulation', async () => {
    await settings({ mode: 'live' });
    fake.failWith = { method: 'createUser', error: new DirectoryError('Access denied', 'refused') };
    const first = (await make({ firstName: 'Twice', lastName: 'Tried' })).body.id as string;
    await run(first);
    expect(await row(first)).toMatchObject({ attention: ['failed'] });
    fake.failWith = null;
    const second = (await make({ firstName: 'Twice', lastName: 'Tried' }, { password: 'Typed-By-Hand-1' })).body.id as string;
    await run(second);
    expect(await row(first)).toBeUndefined();
    // Typed by the person, so there is no password to give: nothing is left to do.
    expect(await row(second)).toBeUndefined();
    await settings();
    const pretended = (await make({ firstName: 'Only', lastName: 'Pretended', cloudItems })).body.id as string;
    await run(pretended);
    expect(await row(pretended)).toBeUndefined();
    const states = async (state: string) => ((await admin.call('GET', `/api/provisioning/requests?state=${state}`)).body.items as { id: string }[]).map((item) => item.id);
    expect(await states('simulated')).toEqual([pretended]);
    expect(await states('failed')).toEqual([first]);
    expect(await states('done')).toContain(second);
  });

  it('keeps an old failure in sight behind many that were solved', async () => {
    await settings({ mode: 'live' });
    fake.failWith = { method: 'createUser', error: new DirectoryError('Access denied', 'refused') };
    const old = (await make({ firstName: 'Still', lastName: 'Missing' })).body.id as string;
    await run(old);
    await sql("update provisioning_requests set created_at = now() - interval '5 days' where id = $1", [old]);
    // More than fit in the list, all of them of somebody who was created afterwards.
    await sql(`insert into provisioning_requests select (jsonb_populate_record(r, jsonb_build_object('id', gen_random_uuid(), 'created_at', r.created_at - n * interval '1 minute'))).*
      from provisioning_requests r, generate_series(1, 120) n where r.sam = 'twicetried' and r.status = 'failed'`);
    expect(await row(old)).toMatchObject({ attention: ['failed'] });
    expect((await now()).more).toBe(false);
  });

  it('finds the person to copy by name, only for who may create', async () => {
    expect((await operator.call('GET', '/api/provisioning/lookup/people?q=temp')).status).toBe(403);
    expect((await admin.call('GET', '/api/provisioning/lookup/people?q=t')).status).toBe(400);
    expect(((await admin.call('GET', '/api/provisioning/lookup/people?q=temp')).body.items as { sam: string }[]).map((person) => person.sam)).toContain('template');
  });
});

describe('import from V7', () => {
  let folder: string;
  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'v7-cuh-'));
    await mkdir(join(folder, 'data'));
    const old = new DatabaseSync(join(folder, 'data', 'create-user-hybrid.sqlite'));
    old.exec(`
      create table cuh_audit_log (id integer primary key, timestamp text, actor text, action text, target_user text, result text, metadata_json text);
      create table cuh_pending_cloud_tasks (id integer primary key, status text);
      create table cuh_rule_recommendations (id integer primary key);
      insert into cuh_audit_log values (1, '2026-01-05 10:00:00', 'boss@example.test', 'user.create', 'old.one@example.test', 'ad_created_cloud_pending', '{"template":"tpl","adGroups":["CN=Sales,OU=G,DC=x"]}');
      insert into cuh_audit_log values (2, '2026-01-06 10:00:00', 'boss@example.test', 'user.create', 'old.two@example.test', 'failed', '{}');
      insert into cuh_audit_log values (3, '2026-01-07 10:00:00', 'boss@example.test', 'user.create', 'old.three@example.test', 'ad_created_partial', 'not json');
      insert into cuh_audit_log values (4, '2026-01-08 10:00:00', 'boss@example.test', 'user.create.dry_run', 'dry@example.test', 'ok', '{}');
      insert into cuh_audit_log values (5, '2026-01-09 10:00:00', 'boss@example.test', 'auth.ad.login', 'boss', 'ok', '{}');
      insert into cuh_pending_cloud_tasks values (1, 'waiting_for_cloud_sync'), (2, 'completed');
      insert into cuh_rule_recommendations values (1), (2), (3);
    `);
    old.close();
  });
  afterAll(() => rm(folder, { recursive: true, force: true }));

  it('shows what it would do without writing, then imports history only and applies nothing', async () => {
    const dry = await v7Import.run({ db: database.db, orgId, secrets, folder, apply: false });
    expect(dry.applied).toBe(false);
    expect(dry.counts).toMatchObject({ 'creations found': 3, 'creations to import': 3, 'dry runs left behind': 1, 'pending cloud tasks not imported': 1, 'saved rules not imported': 3 });
    expect((await sql("select 1 from provisioning_requests where imported")).length).toBe(0);
    const done = await v7Import.run({ db: database.db, orgId, secrets, folder, apply: true });
    expect(done.counts).toMatchObject({ 'creations to import': 3 });
    const rows = await sql<{ sam: string; status: string; imported: boolean; simulated: boolean }>("select sam, status, imported, simulated from provisioning_requests where imported order by sam");
    expect(rows).toEqual([
      { sam: 'old.one', status: 'created', imported: true, simulated: false },
      { sam: 'old.three', status: 'partial', imported: true, simulated: false },
      { sam: 'old.two', status: 'failed', imported: true, simulated: false },
    ]);
    expect((await sql('select 1 from provisioning_tasks where request_id in (select id from provisioning_requests where imported)')).length).toBe(0);
    const again = await v7Import.run({ db: database.db, orgId, secrets, folder, apply: true });
    expect(again.counts).toMatchObject({ 'creations already here': 3, 'creations to import': 0 });
  });

  it('says so when there is nothing to import', async () => {
    const empty = await mkdtemp(join(tmpdir(), 'v7-none-'));
    expect((await v7Import.run({ db: database.db, orgId, secrets, folder: empty, apply: true })).notes[0]).toMatch(/No Create User Hybrid data/);
    await rm(empty, { recursive: true, force: true });
  });
});
