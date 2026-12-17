import { spawnSync } from 'node:child_process';
import { SCRIPTS } from '../src/scripts.js';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ActiveDirectory, asciiName, GraphClient, classifyGroups, cnFromDn, DirectoryError, DryRunDirectory, FakeDirectory, type Launch, parentDn, PowerShellRunner, proxyAddressesFor, suggestUsername,
} from '../src/index.js';

let folder: string;
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'directory-'));
});
afterAll(() => rm(folder, { recursive: true, force: true }));

describe('names', () => {
  it('builds usernames from names with accents and other alphabets', () => {
    expect(suggestUsername('José', 'Muñoz')).toBe('josemunoz');
    expect(suggestUsername('Zoë', 'Łukasz')).toBe('zoelukasz');
    expect(suggestUsername('Jürgen', 'Straße')).toBe('jurgenstrasse');
    expect(suggestUsername('Ann', 'Lee', true)).toBe('aleeadmin');
    expect(suggestUsername('Alexandria', 'Montgomery-Featherstonehaugh')).toHaveLength(20);
    expect(suggestUsername('李', '王')).toBeNull();
    expect(asciiName('  O\'Brien ')).toBe('obrien');
  });

  it('reads the common name out of a distinguished name', () => {
    expect(cnFromDn('CN=Sales Team,OU=Groups,DC=example,DC=test')).toBe('Sales Team');
    expect(cnFromDn('CN=Smith\\, John,OU=Users,DC=x')).toBe('Smith, John');
  });

  it('finds the container of an object, even when its name has an escaped comma', () => {
    expect(parentDn('CN=Ann Lee,OU=Sales,OU=Staff,DC=example,DC=test')).toBe('OU=Sales,OU=Staff,DC=example,DC=test');
    expect(parentDn('CN=Smith\\, John,OU=Users,DC=x')).toBe('OU=Users,DC=x');
    expect(parentDn('CN=Ends with a backslash\\\\,OU=Staff,DC=x')).toBe('OU=Staff,DC=x');
    expect(parentDn('DC=test')).toBe('');
  });

  it('gives a new account the mail domains of the person it copies, keeping their primary one', () => {
    const model = ['SMTP:ann@example.com', 'smtp:ann@example.org', 'smtp:ann@example.com', 'X500:/o=x', 'SIP:ann@example.com'];
    expect(proxyAddressesFor('Bob', model, ['fallback.test'])).toEqual(['SMTP:bob@example.com', 'smtp:bob@example.org']);
    // Another domain is the primary one: it stays the primary one.
    expect(proxyAddressesFor('bob', ['smtp:a@one.test', 'SMTP:a@two.test'], [])).toEqual(['smtp:bob@one.test', 'SMTP:bob@two.test']);
    // Nobody to copy, or a model without mail addresses: the configured domains, the first one primary.
    expect(proxyAddressesFor('bob', [], ['Example.Test'])).toEqual(['SMTP:bob@example.test']);
    expect(proxyAddressesFor('bob', ['X500:/o=x'], ['a.test', 'b.test'])).toEqual(['SMTP:bob@a.test', 'smtp:bob@b.test']);
    expect(proxyAddressesFor('bob', [], [])).toEqual([]);
  });
});

describe('privileged groups', () => {
  const known = [
    { dn: 'CN=Sales,OU=G,DC=x', cn: 'Sales', adminCount: null, category: 'Security', scope: 'Global' },
    { dn: 'CN=Helpdesk Ops,OU=G,DC=x', cn: 'Helpdesk Ops', adminCount: 1, category: 'Security', scope: 'Global' },
  ];

  it('refuses by name, by protection and by the company list, and flags what it cannot confirm', () => {
    const result = classifyGroups(
      ['CN=Sales,OU=G,DC=x', 'CN=Domain Admins,CN=Users,DC=x', 'CN=Helpdesk Ops,OU=G,DC=x', 'CN=Finance,OU=G,DC=x', 'CN=Payroll,OU=G,DC=x'],
      [...known, { dn: 'CN=Payroll,OU=G,DC=x', cn: 'Payroll', adminCount: null, category: 'Security', scope: 'Global' }],
      ['cn=payroll,ou=g,dc=x'],
    );
    expect(result.privileged.map((entry) => [entry.cn, entry.why])).toEqual([['Domain Admins', 'builtin'], ['Helpdesk Ops', 'protected'], ['Payroll', 'company_list']]);
    expect(result.unverified.map((entry) => entry.cn)).toEqual(['Finance']);
  });
});

describe('the PowerShell runner', () => {
  const calls: Launch[] = [];
  const runner = (output: { code?: number | null; stdout?: string; stderr?: string; timedOut?: boolean }) => new PowerShellRunner({
    scriptsDir: folder,
    launcher: async (launch) => {
      calls.push(launch);
      return { code: output.code ?? 0, stdout: output.stdout ?? '', stderr: output.stderr ?? '', timedOut: output.timedOut ?? false };
    },
  });

  it('writes each script once with a byte order mark and sends data as base64, never as arguments', async () => {
    calls.length = 0;
    await runner({ stdout: '{"found":false}' }).run('get-user.ps1', { identity: 'josé' });
    const files = await readdir(folder);
    expect(files.some((name) => name.startsWith('get-user-'))).toBe(true);
    const text = await readFile(calls[0]!.file, 'utf8');
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(JSON.parse(Buffer.from(calls[0]!.stdin, 'base64').toString('utf8'))).toEqual({ identity: 'josé' });
    expect(calls[0]!.stdin).toMatch(/^[A-Za-z0-9+/=]+$/);
  });

  it('refuses a script that is not in the list and masks secrets in what comes back', async () => {
    await expect(runner({}).run('rm-everything.ps1' as never, {})).rejects.toThrow(/not allowed/);
    const result = await runner({ stdout: 'password hunter2 ok', stderr: 'bad hunter2' }).run('get-user.ps1', {}, ['hunter2']);
    expect(result.stdout).toBe('password [REDACTED] ok');
    expect(result.stderr).toBe('bad [REDACTED]');
  });

  it('only ever runs scripts that exist', async () => {
    const used: string[] = [];
    const ad = new ActiveDirectory(new PowerShellRunner({
      scriptsDir: folder,
      launcher: async (launch) => {
        used.push(launch.file);
        return { code: 0, stdout: '{"found":false,"items":[],"applied":[],"errors":[]}', stderr: '', timedOut: false };
      },
    }));
    await ad.findUser('a');
    await ad.searchGroups('ab');
    await ad.groupsByDn(['CN=A,DC=x']);
    await ad.listOus();
    await ad.similarUsers('Sales');
    await ad.profileScopes();
    await ad.addToGroups('a', ['CN=A,DC=x']);
    const names = used.map((file) => basename(file).replace(/-[0-9a-f]{12}[.]ps1$/, '.ps1'));
    expect(new Set(names)).toEqual(new Set(['get-user.ps1', 'search-groups.ps1', 'get-groups.ps1', 'list-ous.ps1', 'similar-users.ps1', 'profile-scopes.ps1', 'add-groups.ps1']));
    for (const file of used) expect((await readFile(file, 'utf8')).length).toBeGreaterThan(100);
  });
});

describe('Active Directory through the runner', () => {
  const directory = (output: { code?: number | null; stdout?: string; stderr?: string; timedOut?: boolean }, sent: Launch[] = []) =>
    new ActiveDirectory(new PowerShellRunner({
      scriptsDir: folder,
      launcher: async (launch) => {
        sent.push(launch);
        return { code: output.code ?? 0, stdout: output.stdout ?? '', stderr: output.stderr ?? '', timedOut: output.timedOut ?? false };
      },
    }), { server: 'dc1.example.test', credential: { username: 'svc', password: 'p@ss' } });

  it('reads similar people and the role combinations as plain lists', async () => {
    const sent: Launch[] = [];
    const people = await directory({ stdout: JSON.stringify({ truncated: true, items: [{ sam: 'a', displayName: 'A', department: 'Sales', memberOf: ['CN=G,DC=x'] }] }) }, sent).similarUsers('Sales', 10);
    expect(people).toEqual({ truncated: true, items: [{ sam: 'a', upn: '', displayName: 'A', department: 'Sales', office: '', title: '', addresses: [], memberOf: ['CN=G,DC=x'] }] });
    expect(JSON.parse(Buffer.from(sent[0]!.stdin, 'base64').toString('utf8'))).toMatchObject({ department: 'Sales', limit: 10 });
    expect(await directory({ stdout: JSON.stringify({ items: [{ department: 'Sales', office: 'HQ', title: 'Rep' }] }) }).profileScopes()).toEqual([{ department: 'Sales', office: 'HQ', title: 'Rep' }]);
  });

  it('reads a user and a missing user', async () => {
    const found = await directory({ stdout: JSON.stringify({ found: true, sam: 'jdoe', upn: 'jdoe@example.test', dn: 'CN=J,DC=x', memberOf: ['CN=A,DC=x'] }) }).findUser('jdoe');
    expect(found).toMatchObject({ sam: 'jdoe', memberOf: ['CN=A,DC=x'], department: '' });
    expect(await directory({ stdout: '{"found":false}' }).findUser('nobody')).toBeNull();
  });

  it('sends the server and the credential as data and never leaks the password into an error', async () => {
    const sent: Launch[] = [];
    await expect(directory({ code: 1, stderr: 'Access denied for p@ss' }, sent).searchGroups('sales')).rejects.toThrow('Access denied for [REDACTED]');
    const input = JSON.parse(Buffer.from(sent[0]!.stdin, 'base64').toString('utf8')) as Record<string, string>;
    expect(input).toMatchObject({ server: 'dc1.example.test', credentialUsername: 'svc', query: 'sales' });
  });

  it('checks and writes with the person\'s own account, never leaking its password', async () => {
    const sent: Launch[] = [];
    const operator = { username: 'ana-admin', password: 'Own-Secret-1' };
    expect(await directory({ stdout: '{"ok":false}' }, sent).checkCredential(operator)).toBe(false);
    await expect(directory({ code: 1, stderr: 'Refused Own-Secret-1' }, sent).addToGroups('jdoe', ['CN=A,DC=x'], operator)).rejects.toThrow('Refused [REDACTED]');
    for (const launch of sent) expect(JSON.parse(Buffer.from(launch.stdin, 'base64').toString('utf8'))).toMatchObject({ credentialUsername: 'ana-admin', credentialPassword: 'Own-Secret-1' });
  });

  it('explains through which direct groups an inherited cloud group comes, and reads one group by its id', async () => {
    const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;
    const answers: Record<string, unknown> = {
      '/users/': { id: 'u1', accountEnabled: false, assignedLicenses: [{}] },
      '/users/u1/memberOf': { value: [{ id: id(1), displayName: 'Team', securityEnabled: true }] },
      '/users/u1/transitiveMemberOf': { value: [{ id: id(1), displayName: 'Team', securityEnabled: true }, { id: id(2), displayName: 'All', securityEnabled: true }] },
      [`/groups/${id(1)}/transitiveMemberOf`]: { value: [{ id: id(2) }] },
      [`/groups/${id(3)}`]: { id: id(3), displayName: 'Room', groupTypes: ['Unified'] },
    };
    const fetch = (async (url: string) => {
      const path = new URL(url).pathname.replace('/v1.0', '');
      if (path.includes('/oauth2/')) return new Response(JSON.stringify({ access_token: 't', expires_in: 3600 }));
      const key = Object.keys(answers).filter((entry) => path.startsWith(entry)).sort((a, b) => b.length - a.length)[0];
      return key ? new Response(JSON.stringify(answers[key])) : new Response('{}', { status: 404 });
    }) as typeof globalThis.fetch;
    const graph = new GraphClient({ tenantId: 't', clientId: 'c', clientSecret: 's', fetch });
    expect((await graph.memberships('a@example.com'))!.through).toEqual({});
    expect(await graph.memberships('a@example.com', { explain: true })).toMatchObject({ enabled: false, licenses: 1, direct: [id(1)], through: { [id(2)]: [id(1)] } });
    expect(await graph.group(id(3))).toMatchObject({ name: 'Room', type: 'M365Group' });
    expect(await graph.group(id(4))).toBeNull();
  });

  it.skipIf(process.platform !== 'win32')('asks Exchange what it allows without ever running a command that writes', async () => {
    // The real script against stand-ins: no module is loaded and nothing is contacted. A write would say so on stderr.
    const writes = ['Set-Mailbox', 'Add-DistributionGroupMember', 'Add-MailboxPermission', 'Add-RecipientPermission'];
    const stand = [
      'function Import-Module { }',
      'function Connect-ExchangeOnline { }',
      'function Disconnect-ExchangeOnline { }',
      "function Get-Recipient { 'x' }",
      "function Get-DistributionGroup { throw 'Access denied for this application' }",
      "function Get-EXOMailbox { 'x' }",
      ...writes.map((name) => `function ${name} { [Console]::Error.WriteLine('WROTE ${name}') }`),
    ].join('\n');
    const folder = await mkdtemp(join(tmpdir(), 'probe-'));
    try {
      const file = join(folder, 'probe.ps1');
      await writeFile(file, `${stand}\n${SCRIPTS['probe-exchange.ps1']}`);
      const input = Buffer.from(JSON.stringify({ appId: 'a', organization: 'example.onmicrosoft.com', thumbprint: 'A'.repeat(40) })).toString('base64');
      const run = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { input, encoding: 'utf8' });
      expect(run.stderr).toBe('');
      expect(JSON.parse(run.stdout)).toMatchObject({
        reads: { recipient: true, distributionGroup: false, mailbox: true }, error: 'Access denied for this application',
        commands: { 'Set-Mailbox': true, 'Add-MailboxPermission': true, 'Get-MailboxPermission': false }, certificate: { found: false },
      });
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  }, 60_000);

  it.skipIf(process.platform !== 'win32')('reads one Exchange recipient without running a command that writes', async () => {
    // The real script against stand-ins: no module is loaded and nothing is contacted.
    const stand = [
      'function Import-Module { }', 'function Connect-ExchangeOnline { }', 'function Disconnect-ExchangeOnline { }',
      "function Get-Recipient { param($Identity) if ($Identity -eq 'new@example.test') { return $null }; [pscustomobject]@{ RecipientTypeDetails = 'UserMailbox'; HiddenFromAddressListsEnabled = $false } }",
      "function Get-Mailbox { param($Identity) [pscustomobject]@{ Name = 'x' } }",
      ...['Set-Mailbox', 'Add-DistributionGroupMember', 'Add-MailboxPermission', 'Add-RecipientPermission'].map((name) => `function ${name} { [Console]::Error.WriteLine('WROTE ${name}') }`),
    ].join('\n');
    const folder = await mkdtemp(join(tmpdir(), 'recipient-'));
    try {
      const file = join(folder, 'recipient.ps1');
      await writeFile(file, `${stand}\n${SCRIPTS['read-recipient.ps1']}`);
      const ask = (user: string) => spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], {
        input: Buffer.from(JSON.stringify({ appId: 'a', organization: 'example.onmicrosoft.com', thumbprint: 'A'.repeat(40), user })).toString('base64'), encoding: 'utf8',
      });
      const known = ask('ready@example.test');
      expect(known.stderr).toBe('');
      expect(JSON.parse(known.stdout)).toEqual({ found: true, mailbox: true, type: 'UserMailbox', hidden: false });
      expect(JSON.parse(ask('new@example.test').stdout)).toEqual({ found: false, mailbox: false, type: '', hidden: false });
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  }, 60_000);

  it.skipIf(process.platform !== 'win32')('lists computers with their dates as text, asking only for enabled ones', async () => {
    // The real script against a stand-in: no module is loaded. The server name does not exist, so even without it nothing would answer.
    const stand = [
      'function Import-Module { }',
      'function Get-ADComputer {',
      '  param($LDAPFilter, $Properties, $ResultPageSize, $ResultSetSize, $SearchBase, $Server, $Credential)',
      "  if ($LDAPFilter -notmatch 'userAccountControl:1.2.840.113556.1.4.803:=2' -or $SearchBase -ne 'OU=PCs,DC=example,DC=test') { throw 'wrong question' }",
      "  [pscustomobject]@{ Name = 'LPT-1'; DNSHostName = 'lpt-1.example.test'; OperatingSystem = 'Windows 11 Pro'; lastLogonTimestamp = [DateTime]::new(2026, 12, 1, 10, 0, 0, [DateTimeKind]::Utc).ToFileTimeUtc(); whenChanged = [DateTime]::new(2026, 12, 2, 0, 0, 0, [DateTimeKind]::Utc); Description = 'Recepci\u00f3n' }",
      "  [pscustomobject]@{ Name = 'NEW-1'; DNSHostName = $null; OperatingSystem = $null; lastLogonTimestamp = 0; whenChanged = $null; Description = $null }",
      '}',
    ].join('\n');
    const folder = await mkdtemp(join(tmpdir(), 'computers-'));
    try {
      const file = join(folder, 'computers.ps1');
      await writeFile(file, `\uFEFF${stand}\n${SCRIPTS['list-computers.ps1']}`);
      const input = Buffer.from(JSON.stringify({ baseDn: 'OU=PCs,DC=example,DC=test', server: 'nowhere.invalid', credentialUsername: '', credentialPassword: '' })).toString('base64');
      const run = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { input, encoding: 'utf8' });
      expect(run.stderr).toBe('');
      expect(JSON.parse(run.stdout).items).toEqual([
        { name: 'LPT-1', dnsHostName: 'lpt-1.example.test', operatingSystem: 'Windows 11 Pro', lastLogon: '2026-12-01T10:00:00Z', whenChanged: '2026-12-02T00:00:00Z', description: 'Recepci\u00f3n' },
        { name: 'NEW-1', dnsHostName: '', operatingSystem: '', lastLogon: '', whenChanged: '', description: '' },
      ]);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  }, 60_000);

  it('says it timed out instead of showing a script error', async () => {
    const error = await directory({ timedOut: true, code: null }).listOus().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(DirectoryError);
    expect((error as DirectoryError).code).toBe('timeout');
  });

  it('counts an account as created as soon as the script says so, even if the read-back fails', async () => {
    const user = { sam: 'jdoe', upn: 'jdoe@example.test', displayName: 'J Doe', givenName: 'J', surname: 'Doe', targetOu: 'OU=U,DC=x', department: '', office: '', title: '', company: '', description: '', password: 'Secret1!', proxyAddresses: [] };
    expect(await directory({ stdout: 'CUH_ACCOUNT_CREATED\n{"sam":"jdoe","upn":"jdoe@example.test","dn":"CN=J Doe,OU=U,DC=x"}' }).createUser(user)).toMatchObject({ dn: 'CN=J Doe,OU=U,DC=x' });
    expect(await directory({ code: 1, stdout: 'CUH_ACCOUNT_CREATED\n', stderr: 'timeout reading back' }).createUser(user)).toEqual({ sam: 'jdoe', upn: 'jdoe@example.test', dn: '' });
    await expect(directory({ code: 1, stderr: 'The specified account already exists' }).createUser(user)).rejects.toMatchObject({ code: 'refused' });
  });
});

describe('dry run', () => {
  it('reads from the real directory but changes nothing', async () => {
    const real = new FakeDirectory().addUser({ sam: 'template' }).addGroup('CN=Sales,OU=G,DC=x');
    const dry = new DryRunDirectory(real);
    expect(dry.simulated).toBe(true);
    expect((await dry.findUser('template'))?.sam).toBe('template');
    const made = await dry.createUser({ sam: 'new', upn: 'new@x', displayName: 'New One', givenName: 'New', surname: 'One', targetOu: 'OU=U,DC=x', department: '', office: '', title: '', company: '', description: '', password: 'x', proxyAddresses: [] });
    expect(made.dn).toBe('CN=New One,OU=U,DC=x');
    expect(await dry.addToGroups('new', ['CN=Sales,OU=G,DC=x'])).toEqual({ applied: ['CN=Sales,OU=G,DC=x'], errors: [] });
    expect(real.created).toHaveLength(0);
    expect(real.added).toHaveLength(0);
  });

  it('explains that reading needs the connection to be set up', async () => {
    await expect(new DryRunDirectory(null).findUser('x')).rejects.toThrow(/not set up/);
  });
});

describe('Microsoft Graph', () => {
  const client = (answers: { status: number; body?: unknown }[], seen: string[] = []) => {
    const queue = [{ status: 200, body: { access_token: 't', expires_in: 3600 } }, ...answers];
    return new GraphClient({
      tenantId: 'tenant', clientId: 'id', clientSecret: 's3cret',
      fetch: (async (url: string) => {
        seen.push(String(url));
        const next = queue.shift()!;
        return new Response(next.status === 204 ? null : JSON.stringify(next.body ?? {}), { status: next.status });
      }) as unknown as typeof fetch,
    });
  };
  const GROUP = '11111111-2222-3333-4444-555555555555';

  it('adds a member, tells apart "already there" and waits when the account is not in the cloud yet', async () => {
    expect(await client([{ status: 200, body: { id: 'u1' } }, { status: 204 }]).addMember('a@x.test', GROUP)).toEqual({ result: 'added' });
    expect(await client([{ status: 200, body: { id: 'u1' } }, { status: 400, body: { error: { message: 'One or more added object references already exist' } } }]).addMember('a@x.test', GROUP)).toEqual({ result: 'already' });
    expect((await client([{ status: 404 }]).addMember('a@x.test', GROUP)).result).toBe('wait');
    expect((await client([{ status: 200, body: { id: 'u1' } }, { status: 403, body: { error: { message: 'Insufficient privileges' } } }]).addMember('a@x.test', GROUP)).result).toBe('refused');
  });

  it('refuses a group without a real identifier before calling anything', async () => {
    const seen: string[] = [];
    expect((await client([], seen).addMember('a@x.test', 'not-a-guid')).result).toBe('refused');
    expect(seen).toHaveLength(0);
  });
});

describe('Microsoft Graph memberships', () => {
  const GROUP_A = '11111111-2222-3333-4444-555555555555';
  const GROUP_B = '66666666-7777-8888-9999-000000000000';
  const answering = (answers: { status: number; body?: unknown }[], seen: { method: string; url: string }[] = []) => {
    const queue = [{ status: 200, body: { access_token: 't', expires_in: 3600 } }, ...answers];
    return new GraphClient({
      tenantId: 'tenant', clientId: 'id', clientSecret: 's',
      fetch: (async (url: string, init?: RequestInit) => {
        seen.push({ method: init?.method ?? 'GET', url: String(url) });
        const next = queue.shift()!;
        return new Response(next.status === 204 ? null : JSON.stringify(next.body ?? {}), { status: next.status });
      }) as unknown as typeof fetch,
    });
  };

  it('reads direct and inherited groups, follows pages and knows which cannot be changed one by one', async () => {
    const client = answering([
      { status: 200, body: { id: 'u1' } },
      { status: 200, body: { value: [{ id: GROUP_A, displayName: 'Staff', securityEnabled: true }], '@odata.nextLink': 'https://graph.microsoft.com/v1.0/next-page' } },
      { status: 200, body: { value: [{ id: GROUP_B, displayName: 'Everyone', groupTypes: ['Unified', 'DynamicMembership'], membershipRule: 'user.x', onPremisesSyncEnabled: true }] } },
      { status: 200, body: { value: [{ id: GROUP_A, displayName: 'Staff', securityEnabled: true }, { id: GROUP_B, displayName: 'Everyone', groupTypes: ['Unified'], membershipRule: 'user.x', onPremisesSyncEnabled: true }] } },
    ]);
    const found = (await client.memberships('a@x.test'))!;
    expect(found.direct).toEqual([GROUP_A, GROUP_B]);
    expect(found.groups.map((group) => [group.name, group.type, group.dynamic, group.syncedFromAd])).toEqual([['Staff', 'CloudSecurityGroup', false, false], ['Everyone', 'M365Group', true, true]]);
  });

  it('treats the dynamic marker as dynamic even without a rule', async () => {
    const client = answering([
      { status: 200, body: { id: 'u1' } },
      { status: 200, body: { value: [{ id: GROUP_A, displayName: 'D', groupTypes: ['Unified', 'DynamicMembership'] }] } },
      { status: 200, body: { value: [{ id: GROUP_A, displayName: 'D', groupTypes: ['Unified', 'DynamicMembership'] }] } },
    ]);
    expect((await client.memberships('a@x.test'))!.groups[0]!.dynamic).toBe(true);
  });

  it('says there is no such user, and fails loudly instead of answering with half a list', async () => {
    expect(await answering([{ status: 404 }]).memberships('a@x.test')).toBeNull();
    await expect(answering([{ status: 200, body: { id: 'u1' } }, { status: 500 }, { status: 200, body: { value: [] } }]).memberships('a@x.test')).rejects.toThrow(/could not list/);
  });

  it('fails instead of returning a partial list past the page limit', async () => {
    const page = { status: 200, body: { value: [], '@odata.nextLink': 'https://graph.microsoft.com/v1.0/more' } };
    await expect(answering([{ status: 200, body: { id: 'u1' } }, ...Array.from({ length: 10 }, () => page)]).memberships('a@x.test')).rejects.toThrow(/more groups/);
  });

  it('removes a member, treats a person who was not a member as done, and waits on throttling', async () => {
    const seen: { method: string; url: string }[] = [];
    expect(await answering([{ status: 200, body: { id: 'u1' } }, { status: 204 }], seen).removeMember('a@x.test', GROUP_A)).toEqual({ result: 'added' });
    expect(seen.at(-1)).toEqual({ method: 'DELETE', url: `https://graph.microsoft.com/v1.0/groups/${GROUP_A}/members/u1/$ref` });
    expect(await answering([{ status: 200, body: { id: 'u1' } }, { status: 404 }]).removeMember('a@x.test', GROUP_A)).toEqual({ result: 'already' });
    expect((await answering([{ status: 200, body: { id: 'u1' } }, { status: 429 }]).removeMember('a@x.test', GROUP_A)).result).toBe('wait');
    expect((await answering([{ status: 200, body: { id: 'u1' } }, { status: 403, body: { error: { message: 'No' } } }]).removeMember('a@x.test', GROUP_A)).result).toBe('refused');
  });
});
