import { EventEmitter } from 'node:events';
import type { connect } from 'node:tls';
import { describe, expect, it } from 'vitest';
import { CONNECTOR_DEFAULTS, CONNECTOR_SCHEMAS } from '../src/connector-model.js';
import { answerComplete, connectGmp, type GmpConnect, readGreenbone } from '../src/connectors/greenbone.js';
import { ConnectorError, type Http, type HttpRequest } from '../src/connectors/http.js';
import { locationLogic, requestUrl } from '../src/connectors/location-logic.js';
import { manageEngine } from '../src/connectors/manage-engine.js';
import { countsForDefender, defender, intune } from '../src/connectors/microsoft.js';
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
    const read = await readGreenbone(settings, 'p<&w', () => false, fake.open);
    expect(read.failed).toEqual([]);
    expect(read.reports.map((entry) => [entry.taskName, entry.results.length, entry.resultsRaw])).toEqual([['Weekly', 3, 3]]);
    expect(fake.sent[0]).toContain('<password>p&lt;&amp;w</password>');
    expect(fake.sent.map((command) => command.split(/[ >]/)[0])).toEqual(['<authenticate', '<get_tasks', '<get_reports', '<get_reports']);
    expect(fake.sent[3]).toContain('first=3 ');
    expect(fake.closed()).toBe(true);
  });

  it('does not fetch a report it already has, and reports a wrong password or a short task list', async () => {
    const known = scanner(answer);
    expect((await readGreenbone(settings, 'p', (task) => task === 't1', known.open)).reports).toEqual([]);
    expect(known.sent).toHaveLength(2);
    const wrong = scanner(() => '<authenticate_response status="400" status_text="Authentication failed"/>');
    expect(await failure(readGreenbone(settings, 'secret-word', () => false, wrong.open))).toBe('Greenbone did not accept the user and password.');
    expect(wrong.closed()).toBe(true);
    const short = scanner((command) => (command.startsWith('<get_tasks') ? tasks.replace('<filtered>2', '<filtered>9') : answer(command)));
    expect(await failure(readGreenbone(settings, 'p', () => false, short.open))).toContain('2 of 9 tasks');
  });

  it('does not keep a report whose pages stop short', async () => {
    const stuck = scanner((command) => (command.startsWith('<get_reports') ? report(result(1) + result(2)) : answer(command)));
    const read = await readGreenbone(settings, 'p', () => false, stuck.open);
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
    const session = await connectGmp({ ...CONNECTOR_DEFAULTS.greenbone, host: 'scanner' }, open);
    expect(await failure(session.send('<get_tasks/>'))).toContain('closed the connection');
    expect(await failure(session.send('<get_tasks/>'))).toContain('closed the connection');
  });
});
