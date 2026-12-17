import { EventEmitter } from 'node:events';
import type { connect } from 'node:tls';
import { describe, expect, it } from 'vitest';
import { CONNECTOR_DEFAULTS, CONNECTOR_SCHEMAS } from '../src/connector-model.js';
import { validCa } from '../src/connectors-api.js';
import { answerComplete, connectGmp, type GmpConnect, readGreenbone, testGreenbone } from '../src/connectors/greenbone.js';
import { connectSsh, hostKeyHex, hostKeyText } from '../src/connectors/greenbone-ssh.js';
import { ConnectorError, type Http, type HttpRequest } from '../src/connectors/http.js';
import { locationLogic, requestUrl } from '../src/connectors/location-logic.js';
import { manageEngine } from '../src/connectors/manage-engine.js';
import { countsForDefender, defender, exclusions, intune, lookupDefender } from '../src/connectors/microsoft.js';
import { sophos } from '../src/connectors/sophos.js';

/** Answers by the address asked, and remembers what was asked. Nothing leaves this process. */
function fake(answer: (call: HttpRequest, url: URL) => unknown) {
  const calls: HttpRequest[] = [];
  const http: Http = async (call) => {
    calls.push(call);
    const found = answer(call, new URL(call.url)) as { status?: number; body?: unknown } | undefined;
    if (typeof found?.status === 'number') return { status: found.status, body: JSON.stringify(found.body ?? {}) };
    return { status: 200, body: JSON.stringify(found) };
  };
  return { http, calls };
}
const failure = async (work: Promise<unknown>) => work.then(() => { throw new Error('it did not fail'); }, (error: unknown) => {
  expect(error).toBeInstanceOf(ConnectorError);
  return (error as Error).message;
});

describe('Sophos Central', () => {
  const settings = { ...CONNECTOR_DEFAULTS.sophos, enabled: true, clientId: 'client' };
  const endpoint = (id: string, type = 'computer') => ({ id, type, hostname: `PC-${id}`, os: { name: 'Windows 11' }, ipv4Addresses: ['10.0.0.5'], lastSeenAt: '2026-12-01T10:00:00Z', health: { overall: 'good' } });
  const central = (list: (url: URL) => unknown, host = 'https://api-us01.central.sophos.com') => fake((_call, url) => {
    if (url.host === 'id.sophos.com') return { access_token: 'token-1' };
    if (url.pathname.startsWith('/whoami')) return { id: 'tenant-1', idType: 'tenant', apiHosts: { dataRegion: host } };
    return list(url);
  });

  it('signs in, finds the tenant and follows every page', async () => {
    const { http, calls } = central((url) => (url.searchParams.get('pageFromKey') ? { items: [endpoint('2', 'server')], pages: {} } : { items: [endpoint('1'), endpoint('x', 'other')], pages: { nextKey: 'k2' } }));
    const rows = await sophos(settings, 'the-secret', http);
    expect(rows).toEqual([
      { Name: 'PC-1', 'Operating System': 'Windows 11', 'IP address': '10.0.0.5', 'Last active': '2026-12-01T10:00:00Z' },
      { Name: 'PC-2', 'Operating System': 'Windows 11', 'IP address': '10.0.0.5', 'Last active': '2026-12-01T10:00:00Z' },
    ]);
    expect(calls.at(-1)!.headers).toMatchObject({ authorization: 'Bearer token-1', 'x-tenant-id': 'tenant-1' });
  });

  it('never sends the token outside Sophos, and refuses a list it cannot finish', async () => {
    const elsewhere = central(() => ({ items: [] }), 'https://sophos.example.test');
    const empty = central(() => ({}));
    expect(await failure(sophos(settings, 's', empty.http))).toContain('without the list');
    expect(await failure(sophos(settings, 's', elsewhere.http))).toContain('where this tenant is');
    expect(elsewhere.calls.filter((call) => call.url.includes('example.test'))).toEqual([]);
    const stuck = central(() => ({ items: [endpoint('1')], pages: { current: 1, total: 3 } }));
    expect(await failure(sophos(settings, 's', stuck.http))).toContain('incomplete');
    const refused = fake(() => ({ status: 401, body: { error: 'x', client_secret: 'the-secret' } }));
    expect(await failure(sophos(settings, 'the-secret', refused.http))).not.toContain('the-secret');
  });
});

describe('Intune and Defender', () => {
  const app = { tenantId: 'tenant', clientId: 'client' };
  const graph = (answer: (url: URL) => unknown) => fake((_call, url) => (url.host === 'login.microsoftonline.com' ? { access_token: 't' } : answer(url)));

  it('reads managed devices of the platforms chosen, following links only on Graph', async () => {
    const windows = { deviceName: 'LPT-1', operatingSystem: 'Windows', osVersion: '10.0.26100', lastSyncDateTime: '2026-12-01T00:00:00Z', serialNumber: 'S1' };
    const { http, calls } = graph((url) => (url.searchParams.has('$skiptoken') ? { value: [windows] } : { value: [{ deviceName: 'PHONE', operatingSystem: 'iOS' }], '@odata.nextLink': 'https://graph.microsoft.com/v1.0/x?$skiptoken=2' }));
    expect((await intune({ ...CONNECTOR_DEFAULTS.intune, ...app }, 's', http)).map((row) => row['Device name'])).toEqual(['LPT-1']);
    expect(calls[0]!.body).toContain('scope=https%3A%2F%2Fgraph.microsoft.com%2F.default');
    const elsewhere = graph(() => ({ value: [], '@odata.nextLink': 'https://graph.example.test/next' }));
    expect(await failure(intune({ ...CONNECTOR_DEFAULTS.intune, ...app }, 's', elsewhere.http))).toContain('somewhere else');
    expect(elsewhere.calls).toHaveLength(2);
    const denied = graph(() => ({ status: 401, body: { error: { code: 'Forbidden', message: 'no' } } }));
    expect(await failure(intune({ ...CONNECTOR_DEFAULTS.intune, ...app }, 's', denied.http))).toContain('DeviceManagementManagedDevices.Read.All');
  });

  it('counts as protected only what passes the Defender filters, and knows Linux by its distribution', async () => {
    const filters = CONNECTOR_DEFAULTS.defender;
    const now = Date.parse('2026-12-16T00:00:00Z');
    const machine = { computerDnsName: 'lpt-1', onboardingStatus: 'Onboarded', osPlatform: 'Windows11', healthStatus: 'Active', lastSeen: '2026-12-10T00:00:00Z' };
    expect(countsForDefender(machine, filters, now)).toBe(true);
    for (const change of [{ onboardingStatus: 'CanBeOnboarded' }, { onboardingStatus: '' }, { osPlatform: 'WindowsServer2022' }, { healthStatus: 'Inactive' }, { lastSeen: '2026-10-01T00:00:00Z' }]) {
      expect(countsForDefender({ ...machine, ...change }, filters, now)).toBe(false);
    }
    expect(countsForDefender({ ...machine, osPlatform: 'Ubuntu' }, { ...filters, osPlatforms: ['linux'] }, now)).toBe(true);
    expect(countsForDefender({ ...machine, machineTags: ['retired'] }, { ...filters, excludeTags: ['retired'] }, now)).toBe(false);

    const full = Array.from({ length: 999 }, (_, index) => ({ ...machine, id: String(index), computerDnsName: `pc-${index}`, lastSeen: new Date().toISOString() }));
    const { http } = graph((url) => ({ value: url.searchParams.get('$skip') ? [{ ...machine, id: 'last', lastSeen: new Date().toISOString() }] : full }));
    expect(await defender({ ...filters, ...app }, 's', http)).toHaveLength(1000);
  });
});

describe('Location Logic', () => {
  const settings = { ...CONNECTOR_DEFAULTS.locationLogic, enabled: true, accountId: 'acct', typeFilters: ['Laptop', 'Firewall'] };

  it('asks for the types and states chosen, and reads the list', async () => {
    const url = new URL(requestUrl(settings, 'k/ey'));
    expect(url.pathname).toBe('/secure/api/v2/acct/k%2Fey/Hardware%20Asset/API/select.json');
    expect(url.searchParams.get('filter')).toBe('In([Type], "Laptop", "Firewall") and [Status]="In Active Use"');
    const { http } = fake(() => ({ records: [{ Name: 'LPT-1', Type: 'Laptop', Owner: 'Ana', 'IP Address': '10.0.0.1' }] }));
    expect(await locationLogic(settings, 'key', http)).toMatchObject([{ 'Asset / Device Name': 'LPT-1', Type: 'Laptop', 'IP Address 1': '10.0.0.1', 'Employee Full Name': 'Ana' }]);
  });

  it('never shows the key, and does not take an unknown answer for an empty list', async () => {
    expect(await failure(locationLogic(settings, 'the-key', fake(() => ({ status: 500, body: {} })).http))).not.toContain('the-key');
    expect(await failure(locationLogic(settings, 'the-key', fake(() => ({ something: [] })).http))).toContain('not recognised');
    expect(await failure(Promise.resolve().then(() => requestUrl({ ...settings, operationPath: '../../../../x' }, 'the-key')))).toContain('operation path');
    expect(CONNECTOR_SCHEMAS.locationLogic.safeParse({ ...settings, typeFilters: ['a" or 1=1'] }).success).toBe(false);
  });
});

describe('ManageEngine', () => {
  const settings = { ...CONNECTOR_DEFAULTS.manageEngine, enabled: true, baseUrl: 'https://me.example.test:8383', verifyTls: false };
  const answer = (list: string, rows: unknown[]) => ({ status: 'success', message_response: { [list]: rows, total: rows.length } });

  it('joins the managed and scanned computers into one row each', async () => {
    const { http, calls } = fake((_call, url) => (url.pathname.endsWith('som/computers')
      ? answer('computers', [{ resource_id: 1, resource_name: 'SRV-1', os_name: 'Windows Server 2022' }, { resource_id: 2, resource_name: 'PC-2' }])
      : answer('scancomputers', [{ resource_id: 1, resource_name: 'SRV-1', ip_address: '10.0.0.9', last_successful_scan: 1_796_000_000 }])));
    const rows = await manageEngine(settings, 'api-token', http);
    expect(rows).toMatchObject([{ 'Computer Name': 'SRV-1', 'Operating System': 'Windows Server 2022', 'IP Address': '10.0.0.9' }, { 'Computer Name': 'PC-2' }]);
    expect(rows[0]!['Last Successful Scan']).toMatch(/^2026-/);
    expect(calls[0]).toMatchObject({ headers: { authorization: 'api-token' }, verifyTls: false });
    expect(calls[0]!.url).toContain('https://me.example.test:8383/api/1.4/som/computers?installstatusfilter=22');
  });

  it('gives no list when either query fails, and says why without the token', async () => {
    const half = fake((_call, url) => (url.pathname.endsWith('som/computers')
      ? { status: 'error', error_code: '1010', error_description: 'api-token is not authorized' }
      : answer('scancomputers', [{ resource_name: 'X' }])));
    const message = await failure(manageEngine(settings, 'api-token', half.http));
    expect(message).toContain('error 1010');
    expect(message).not.toContain('api-token');
  });
});

describe('Greenbone', () => {
  const settings = { ...CONNECTOR_DEFAULTS.greenbone, enabled: true, host: 'scanner', username: 'reader' };
  const id = '11111111-2222-3333-4444-555555555555';
  const tasks = `<get_tasks_response status="200"><task id="t1"><name>Weekly</name><last_report><report id="${id}"><scan_end>2026-12-01T10:00:00Z</scan_end></report></last_report></task><task id="t2"><name>Never run</name></task><task_count>2<filtered>2</filtered></task_count></get_tasks_response>`;
  const result = (n: number) => `<result id="r${n}"><host>10.0.0.1</host><port>22/tcp</port><nvt oid="1.${n}"><name>N${n}</name></nvt><severity>5</severity></result>`;
  const report = (results: string) => `<get_reports_response status="200"><report id="${id}"><report id="${id}"><scan_run_status>Done</scan_run_status><task id="t1"><name>Weekly</name></task><scan_end>2026-12-01T10:00:00Z</scan_end><hosts><count>1</count></hosts><host><ip>10.0.0.1</ip></host><results>${results}</results><result_count><filtered>3</filtered></result_count></report></report></get_reports_response>`;
  const keys = (password: string) => ({ password, ssh: '', passphrase: '' });
  const scanner = (answer: (command: string) => string) => {
    const sent: string[] = [];
    let closed = false;
    const open: GmpConnect = async () => ({ send: async (command) => { sent.push(command); return answer(command); }, close: () => { closed = true; } });
    return { open, sent, closed: () => closed };
  };
  const answer = (command: string) => {
    if (command.startsWith('<authenticate')) return '<authenticate_response status="200"/>';
    if (command.startsWith('<get_tasks')) return tasks;
    return report(command.includes('first=1 ') ? result(1) + result(2) : result(3));
  };

  it('reads the latest report of each task, page by page, with read commands only', async () => {
    const fake = scanner(answer);
    const read = await readGreenbone(settings, keys('p<&w'), () => false, fake.open);
    expect(read.failed).toEqual([]);
    expect(read.reports.map((entry) => [entry.taskName, entry.results.length, entry.resultsRaw])).toEqual([['Weekly', 3, 3]]);
    expect(fake.sent[0]).toContain('<password>p&lt;&amp;w</password>');
    expect(fake.sent.map((command) => command.split(/[ >]/)[0])).toEqual(['<authenticate', '<get_tasks', '<get_reports', '<get_reports']);
    expect(fake.sent[3]).toContain('first=3 ');
    expect(fake.closed()).toBe(true);
  });

  it('does not fetch a report it already has, and reports a wrong password or a short task list', async () => {
    const known = scanner(answer);
    expect((await readGreenbone(settings, keys('p'), (task) => task === 't1', known.open)).reports).toEqual([]);
    expect(known.sent).toHaveLength(2);
    const wrong = scanner(() => '<authenticate_response status="400" status_text="Authentication failed"/>');
    expect(await failure(readGreenbone(settings, keys('secret-word'), () => false, wrong.open))).toBe('Greenbone did not accept the user and password.');
    expect(wrong.closed()).toBe(true);
    const short = scanner((command) => (command.startsWith('<get_tasks') ? tasks.replace('<filtered>2', '<filtered>9') : answer(command)));
    expect(await failure(readGreenbone(settings, keys('p'), () => false, short.open))).toContain('2 of 9 tasks');
  });

  it('does not keep a report whose pages stop short', async () => {
    const stuck = scanner((command) => (command.startsWith('<get_reports') ? report(result(1) + result(2)) : answer(command)));
    const read = await readGreenbone(settings, keys('p'), () => false, stuck.open);
    expect(read.reports).toEqual([]);
    expect(read.failed).toEqual([{ taskName: 'Weekly', reason: 'Only 2 of 3 results could be read.' }]);
  });

  it('knows when an answer is whole', () => {
    expect(answerComplete('<get_version_response status="200"/>')).toBe(true);
    expect(answerComplete('<get_reports_response status="200"><report></report>')).toBe(false);
    expect(answerComplete('<get_reports_response status_text="a>b"></get_reports_response>\n')).toBe(true);
  });
});

describe('an answer that is not the whole list', () => {
  it('is never taken as one', async () => {
    const me = fake((_call, url) => (url.pathname.endsWith('som/computers') ? { status: 'success', message_response: { computers: [{ resource_name: 'A' }] } } : { status: 'success', message_response: {} }));
    expect(await failure(manageEngine({ ...CONNECTOR_DEFAULTS.manageEngine, baseUrl: 'https://me.example.test' }, 't', me.http))).toContain('without the scancomputers list');

    const app = { tenantId: 'tenant', clientId: 'client' };
    const page = Array.from({ length: 999 }, (_, index) => ({ id: String(index) }));
    const repeated = fake((_call, url) => (url.host === 'login.microsoftonline.com' ? { access_token: 't' } : { value: page }));
    expect(await failure(defender({ ...CONNECTOR_DEFAULTS.defender, ...app }, 's', repeated.http))).toContain('repeated a page');
    const nothing = fake((_call, url) => (url.host === 'login.microsoftonline.com' ? { access_token: 't' } : {}));
    expect(await failure(intune({ ...CONNECTOR_DEFAULTS.intune, ...app }, 's', nothing.http))).toContain('without a list');
  });
});

describe('a Greenbone connection that drops', () => {
  it('fails what was waiting and everything sent afterwards, instead of hanging', async () => {
    const socket = Object.assign(new EventEmitter(), { setEncoding: () => {}, setTimeout: () => {}, destroy: () => {}, write: () => { queueMicrotask(() => socket.emit('close')); return true; } });
    const open = (() => { queueMicrotask(() => socket.emit('secureConnect')); return socket; }) as unknown as typeof connect;
    const session = await connectGmp({ ...CONNECTOR_DEFAULTS.greenbone, host: 'scanner' }, undefined, open);
    expect(await failure(session.send('<get_tasks/>'))).toContain('closed the connection');
    expect(await failure(session.send('<get_tasks/>'))).toContain('closed the connection');
  });
});

describe('what a read says about what it found', () => {
  const app = { tenantId: 'tenant', clientId: 'client' };
  const machine = (name: string, platform: string) => ({ id: name, computerDnsName: name, osPlatform: platform, onboardingStatus: 'Onboarded', healthStatus: 'Active', lastSeen: new Date().toISOString() });

  it('counts Defender machines kept and left out, and names the platforms left out', async () => {
    const found = fake((_call, url) => (url.host === 'login.microsoftonline.com' ? { access_token: 't' } : { value: [machine('A', 'Windows11'), machine('B', 'Ubuntu'), machine('C', 'Ubuntu')] }));
    const notes: Record<string, number> = {};
    const rows = await defender({ ...CONNECTOR_DEFAULTS.defender, ...app, osPlatforms: ['windowsClient'] }, 's', found.http, { note: (key, count) => { notes[key] = count; } });
    expect(rows.map((row) => row['Device name'])).toEqual(['A']);
    expect(notes).toEqual({ received: 3, kept: 1, 'excluded:osPlatform': 2, 'platform:Ubuntu': 2 });
  });

  it('explains one machine: every filter that leaves it out, in the words an administrator reads', () => {
    const old = { ...machine('D', 'macOS'), onboardingStatus: 'InsufficientInfo', lastSeen: '2020-01-01T00:00:00Z' };
    expect(exclusions(old, { ...CONNECTOR_DEFAULTS.defender, ...app, osPlatforms: ['windowsClient'], lastSeenDays: 30 }, Date.parse('2026-12-01'))).toEqual([
      'onboardingStatus=InsufficientInfo', 'osPlatform=macOS', 'lastSeen=2020-01-01T00:00:00Z (older than 30 days)',
    ]);
  });

  it('discards what a failing next page leaves incomplete, and says how much', async () => {
    const page = Array.from({ length: 999 }, (_, index) => ({ id: String(index), computerDnsName: `PC-${index}` }));
    let asked = 0;
    const failing = fake((_call, url) => {
      if (url.host === 'login.microsoftonline.com') return { access_token: 't' };
      asked += 1;
      return asked === 1 ? { value: page, '@odata.nextLink': 'https://api.securitycenter.microsoft.com/api/machines?$skip=999' } : { status: 500, body: {} };
    });
    expect(await failure(defender({ ...CONNECTOR_DEFAULTS.defender, ...app }, 's', failing.http))).toContain('999 devices over 1 page(s) were discarded');
  });

  it('asks Sophos for the first page only when testing, and reads a name however it is sent', async () => {
    const calls: string[] = [];
    const central = fake((_call, url) => {
      calls.push(url.pathname);
      if (url.host === 'id.sophos.com') return { access_token: 'x' };
      if (url.pathname.startsWith('/whoami')) return { id: 'tenant-1', idType: 'tenant', apiHosts: { dataRegion: 'https://api-eu01.central.sophos.com' } };
      return { endpoints: [{ id: '1', type: 'server', hostName: 'SRV-1', health: 'good', lastSeenAt: '2026-12-01T10:00:00Z' }], pages: { nextKey: 'more' } };
    });
    const notes: Record<string, number> = {};
    const rows = await sophos({ ...CONNECTOR_DEFAULTS.sophos, clientId: 'c' }, 's', central.http, { firstPageOnly: true, note: (key, count) => { notes[key] = count; } });
    expect(rows.map((row) => row.Name)).toEqual(['SRV-1']);
    expect(calls.filter((path) => path.endsWith('/endpoints'))).toHaveLength(1);
    expect(notes).toMatchObject({ received: 1, kept: 1, servers: 1, computers: 0 });
  });

  it('refuses a Sophos list that repeats a next-page key', async () => {
    const central = fake((_call, url) => {
      if (url.host === 'id.sophos.com') return { access_token: 'x' };
      if (url.pathname.startsWith('/whoami')) return { id: 'tenant-1', idType: 'tenant', apiHosts: { dataRegion: 'https://api-eu01.central.sophos.com' } };
      const from = url.searchParams.get('pageFromKey') ?? '0';
      return { items: [{ id: `id-${from}`, type: 'computer', hostname: from }], pages: { nextKey: 'same' } };
    });
    expect(await failure(sophos({ ...CONNECTOR_DEFAULTS.sophos, clientId: 'c' }, 's', central.http))).toContain('same next-page key');
  });

  it('looks one Defender device up and says which filter leaves it out', async () => {
    const found = fake((_call, url) => (url.host === 'login.microsoftonline.com' ? { access_token: 't' } : { value: [machine('SRV-1', 'Ubuntu')] }));
    const [match] = await lookupDefender({ ...CONNECTOR_DEFAULTS.defender, ...app, osPlatforms: ['windowsClient'] }, 's', found.http, 'srv');
    expect(match).toMatchObject({ name: 'SRV-1', included: false, excludedBecause: ['osPlatform=Ubuntu'] });
    expect(await failure(lookupDefender({ ...CONNECTOR_DEFAULTS.defender, ...app }, 's', found.http, "x'; drop"))).toContain('2 to 63');
  });
});

describe('Greenbone over SSH', () => {
  const settings = { ...CONNECTOR_DEFAULTS.greenbone, transport: 'ssh' as const, host: 'scanner', username: 'gmp', sshUsername: 'reader', hostKey: `SHA256:${'A'.repeat(43)}` };
  const keys = { password: 'gmp-secret', ssh: 'linux-secret', passphrase: '' };
  type Handlers = Record<string, (...args: never[]) => void>;

  /** An SSH client that never touches the network: it checks the host key as the real one does, then runs fake commands. */
  function client(options: { presented: string; run?: (line: string, input: string) => { out?: string; err?: string; code: number } }) {
    const handlers: Handlers = {};
    const used: { connect?: Record<string, unknown>; lines: string[]; inputs: string[] } = { lines: [], inputs: [] };
    const fakeClient = {
      on(name: string, handler: (...args: never[]) => void) { handlers[name] = handler; return fakeClient; },
      once(name: string, handler: (...args: never[]) => void) { handlers[name] = handler; return fakeClient; },
      connect(config: Record<string, unknown>) {
        used.connect = config;
        queueMicrotask(() => {
          const trusted = (config.hostVerifier as (hash: string) => boolean)(options.presented);
          if (trusted) (handlers.ready as () => void)();
          else (handlers.error as (error: Error) => void)(new Error('Handshake failed'));
        });
        return fakeClient;
      },
      exec(line: string, callback: (error: Error | undefined, stream: unknown) => void) {
        used.lines.push(line);
        const stream = Object.assign(new EventEmitter(), { stderr: new EventEmitter(), close: () => {}, stdin: { write: (value: string) => { used.inputs.push(value); }, end: () => {
          const result = options.run?.(line, used.inputs.join('')) ?? { out: '<get_version_response status="200"><version>22.4</version></get_version_response>', code: 0 };
          queueMicrotask(() => {
            if (result.out) stream.emit('data', Buffer.from(result.out));
            if (result.err) stream.stderr.emit('data', Buffer.from(result.err));
            stream.emit('close', result.code);
          });
        } } });
        callback(undefined, stream);
        return true;
      },
      end() {},
    };
    return { make: () => fakeClient as never, used };
  }
  const hex = Buffer.from(Buffer.alloc(32, 0)).toString('hex');
  const pinned = { ...settings, hostKey: hex };

  it('runs gvm-cli with the password on its input, never in the command line', async () => {
    const fake = client({ presented: hex });
    const session = await connectSsh(pinned, keys, fake.make);
    expect(await session.send('<authenticate><credentials/></authenticate>')).toContain('status="200"');
    expect(await session.send('<get_version/>')).toContain('22.4');
    expect(fake.used.lines).toHaveLength(1);
    expect(fake.used.lines[0]).toContain('--timeout 30 ');
    expect(fake.used.lines[0]).toContain("'--xml' '<get_version/>'".replace(/'--xml'/, '--xml'));
    expect(fake.used.lines[0]).not.toContain('gmp-secret');
    expect(fake.used.inputs).toEqual(['gmp-secret\n']);
    expect(fake.used.connect).toMatchObject({ host: 'scanner', username: 'reader', password: 'linux-secret' });
  });

  it('uses the private key and its passphrase when asked to', async () => {
    const fake = client({ presented: hex });
    await connectSsh({ ...pinned, sshAuth: 'key' }, { ...keys, ssh: 'KEY', passphrase: 'phrase' }, fake.make);
    expect(fake.used.connect).toMatchObject({ privateKey: 'KEY', passphrase: 'phrase' });
    expect(fake.used.connect).not.toHaveProperty('password');
  });

  it('trusts no server whose key was not saved, and shows the key it presented', async () => {
    const other = Buffer.alloc(32, 7).toString('hex');
    expect(await failure(connectSsh(pinned, keys, client({ presented: other }).make))).toBe('The Greenbone server key is not the one saved.');
    const message = await failure(connectSsh({ ...pinned, hostKey: '' }, keys, client({ presented: other }).make));
    expect(message).toContain(hostKeyText(other));
    expect(hostKeyHex(hostKeyText(other))).toBe(other);
    expect(hostKeyHex('not a key')).toBe('');
  });

  it('says why gvm-cli failed without repeating what it printed', async () => {
    const say = (err: string, code = 1) => client({ presented: hex, run: () => ({ err, code }) });
    const ask = async (err: string, code?: number) => failure((await connectSsh(pinned, keys, say(err, code).make)).send('<get_tasks/>'));
    expect(await ask('bash: gvm-cli: command not found', 127)).toContain('not found at the configured path');
    expect(await ask('Permission denied: /run/gvmd/gvmd.sock')).toContain('cannot use the gvmd socket');
    expect(await ask('Authentication failed for gmp-secret')).toBe('Greenbone did not accept the user and password.');
    expect(await ask('boom gmp-secret')).toBe('gvm-cli failed (exit 1).');
  });
});

describe('the Greenbone test', () => {
  it('signs in and counts the tasks, without reading any report', async () => {
    const sent: string[] = [];
    const open: GmpConnect = async () => ({
      send: async (command) => {
        sent.push(command);
        if (command.startsWith('<authenticate')) return '<authenticate_response status="200"/>';
        if (command.startsWith('<get_version')) return '<get_version_response status="200"><version>22.4</version></get_version_response>';
        return '<get_tasks_response status="200"><task id="t1"><name>Weekly</name></task><task_count>1<filtered>1</filtered></task_count></get_tasks_response>';
      },
      close: () => {},
    });
    expect(await testGreenbone({ ...CONNECTOR_DEFAULTS.greenbone, host: 'scanner', username: 'gmp' }, { password: 'p', ssh: '', passphrase: '' }, open)).toEqual({ version: '22.4', tasks: 1 });
    expect(sent.some((command) => command.startsWith('<get_reports'))).toBe(false);
  });

  it('needs the Linux account secret over SSH', async () => {
    const open: GmpConnect = async () => { throw new Error('must not connect'); };
    expect(await failure(testGreenbone({ ...CONNECTOR_DEFAULTS.greenbone, transport: 'ssh', host: 's', username: 'g', sshUsername: 'r' }, { password: 'p', ssh: '', passphrase: '' }, open))).toContain('is missing');
  });
});

describe('a trusted certificate authority', () => {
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
  it('is kept only if it is certificates in PEM blocks and each one reads', () => {
    expect(validCa('')).toBe(true);
    expect(validCa(CA)).toBe(true);
    expect(validCa(`${CA}\n${CA}`)).toBe(true);
    expect(validCa('not a certificate')).toBe(false);
    expect(validCa(`${CA}\nextra words`)).toBe(false);
    expect(validCa('-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----')).toBe(false);
  });
});
