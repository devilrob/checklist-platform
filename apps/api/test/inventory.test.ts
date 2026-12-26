import { useConnections } from '@modules/inventory/connections';
import { job } from '@modules/inventory/job';
import { daily } from '@modules/inventory/tasks';
import { SecretStore } from '@platform/core';
import { connect, organizations } from '@platform/db';
import { type DirectoryComputer, DirectoryError } from '@platform/directory';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startPlatform } from './harness.js';

type Platform = Awaited<ReturnType<typeof startPlatform>>;
type Client = ReturnType<Platform['client']>;

let platform: Platform;
let admin: Client;
let operator: Client;
let viewer: Client;
let database: ReturnType<typeof connect>;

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
  platform = await startPlatform();
  admin = platform.client();
  const code = await platform.setupCode();
  await admin.call('POST', '/api/setup', { organizationName: 'Example Co', displayName: 'Admin', email: 'admin@example.com', password: PASSWORD, code });
  await admin.signIn('admin@example.com');
  operator = await platform.account(admin, 'operator', 'operator@example.com');
  viewer = await platform.account(admin, 'viewer', 'viewer@example.com');
  database = connect(platform.config.DATABASE_URL);
});

afterAll(async () => {
  database.close();
  await platform.stop();
});

const upload = (source: string, text: string, name = 'export.csv', client: Client = admin) => client.upload(`/api/inventory/snapshots?source=${source}`, name, Buffer.from(text, 'utf8'));
const AD = 'Name,DNS Host Name,Operating System,IPv4 Address\nLPT-1,lpt-1.example.test,Windows 11 Pro,10.0.0.1\nSRV-1,srv-1.example.test,Windows Server 2022,10.0.0.9\nMYSTERY,,,\n';
const LL = 'Asset / Device Name,Type,IP Address 1,Employee Full Name\nLPT-1,Laptop,10.0.0.100,Ana Lopez\nFW-1,Firewall,10.0.0.254,\n';

describe('uploading', () => {
  it('lets operators upload and viewers do nothing', async () => {
    expect((await upload('ad', AD, 'ad.csv', viewer)).status).toBe(403);
    expect((await viewer.call('GET', '/api/inventory/assets')).status).toBe(403);
    expect((await upload('ad', AD, 'ad.csv', operator)).status).toBe(201);
  });

  it('keeps the file, counts what it dropped, and answers with what it read', async () => {
    const done = await upload('ad', `${AD},,,,\n,Windows 10,,\n`, 'ad-2.csv');
    expect(done.body).toMatchObject({ source: 'ad', fileName: 'ad-2.csv', uploadedBy: 'admin@example.com', rowsRead: 5, kept: 3, dropped: 1 });
    expect(done.body.warnings).toContain('rows_without_name');
  });

  it('refuses a wrong export, an empty one, an unknown source, a missing file and an oversized one', async () => {
    expect((await upload('intune', AD)).body).toMatchObject({ error: 'wrong_columns', expected: ['device name'] });
    expect((await upload('ad', 'Name,Operating System\n')).body.error).toBe('no_devices');
    expect((await upload('ad', 'Name,Operating System\n,Windows\n')).body.error).toBe('no_devices');
    expect((await upload('nope', AD)).body.error).toBe('unknown_source');
    expect((await admin.upload('/api/inventory/snapshots?source=ad', 'big.csv', Buffer.alloc(26 * 1024 * 1024))).status).toBe(413);
    expect((await admin.upload('/api/inventory/snapshots?source=ad', 'old.xls', Buffer.from('x'))).body.error).toBe('unreadable');
    expect((await admin.upload('/api/inventory/snapshots?source=ad', 'bin.csv', Buffer.from('Name,OS\nPC,x\n', 'utf16le'))).body.error).toBe('encoding');
  });

  it('shows each source, what it needs and when it was last uploaded', async () => {
    const sources = (await admin.call('GET', '/api/inventory/sources')).body as { source: string; current: { fileName: string } | null; required: string[]; stale: boolean }[];
    expect(sources.map((entry) => entry.source)).toEqual(['ad', 'locationLogic', 'manageEngine', 'intune', 'sophos', 'defender']);
    expect(sources[0]).toMatchObject({ current: { fileName: 'ad-2.csv' }, stale: false });
    expect(sources[1]).toMatchObject({ current: null, required: expect.arrayContaining(['asset / device name']) });
    // A company that does not use Greenbone is not told that it is missing.
    expect((await admin.call('GET', '/api/inventory/scanner')).body).toMatchObject({ scanner: null });
    // The month of the report is the company's: at the same moment these two zones, 26 hours apart, are on different days.
    const [before] = await sql('select timezone from organizations');
    for (const zone of ['Pacific/Kiritimati', 'Etc/GMT+12']) {
      await sql('update organizations set timezone = $1', [zone]);
      const month = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit' }).format(new Date());
      expect((await admin.call('GET', '/api/inventory/scanner')).body).toEqual({ scanner: null, month, zone });
    }
    await sql('update organizations set timezone = $1', [before!.timezone]);
    expect((await viewer.call('GET', '/api/inventory/scanner')).status).toBe(403);
  });

  it('takes back an upload made by mistake, and the one before it is current again', async () => {
    const history = (await admin.call('GET', '/api/inventory/snapshots')).body as { id: string; fileName: string }[];
    expect(history.map((entry) => entry.fileName)).toEqual(['ad-2.csv', 'ad.csv']);
    expect((await operator.call('DELETE', `/api/inventory/snapshots/${history[0]!.id}`)).status).toBe(200);
    expect((await admin.call('DELETE', `/api/inventory/snapshots/${history[0]!.id}`)).status).toBe(404);
    const sources = (await admin.call('GET', '/api/inventory/sources')).body as { current: { fileName: string } }[];
    expect(sources[0]!.current.fileName).toBe('ad.csv');
    expect(JSON.stringify(await sql('select * from audit_events'))).toContain('inventory.upload.removed');
  });
});

describe('the consolidated inventory', () => {
  it('joins the uploads, and says which sources nobody uploaded', async () => {
    await upload('locationLogic', LL, 'll.csv');
    const page = (await admin.call('GET', '/api/inventory/assets')).body;
    expect(page).toMatchObject({ total: 4, page: 1, pageSize: 50, empty: ['manageEngine', 'intune', 'sophos', 'defender'] });
    expect(page.summary).toMatchObject({ devices: 4, bySource: { ad: 3, locationLogic: 2 }, byClass: { endpoint: 1, server: 1, network: 1, unknown: 1 } });
    const laptop = page.items.find((asset: { name: string }) => asset.name === 'LPT-1');
    expect(laptop).toMatchObject({ user: 'Ana Lopez', ip: '10.0.0.1', ipSource: 'ad', assetClass: 'endpoint', missing: ['manageEngine', 'mdr'] });
  });

  it('filters by text, source, kind, gap and issue, and pages', async () => {
    const find = async (query: string) => ((await admin.call('GET', `/api/inventory/assets?${query}`)).body.items as { name: string }[]).map((asset) => asset.name);
    expect(await find('q=ana')).toEqual(['LPT-1']);
    expect(await find('q=10.0.0.9')).toEqual(['SRV-1']);
    expect(await find('source=locationLogic')).toEqual(['LPT-1', 'FW-1']);
    expect(await find('kind=server')).toEqual(['SRV-1']);
    expect(await find('issue=any')).toEqual(expect.arrayContaining(['LPT-1', 'MYSTERY']));
    expect(await find('issue=any')).not.toContain('FW-1');
    // The count of each kind follows the other filters, and not the kind chosen.
    const { byKind, total } = (await admin.call('GET', '/api/inventory/assets?source=locationLogic&kind=laptop')).body;
    expect(total).toBe(1);
    expect(byKind).toEqual({ laptop: 1, workstation: 0, server: 0, pos: 0, network: 1, printer: 0, unknown: 0 });
    expect(await find('missing=mdr')).toEqual(['LPT-1']);
    expect(await find('issue=unknownClass')).toEqual(['MYSTERY']);
    expect((await admin.call('GET', '/api/inventory/assets?page=2')).body).toMatchObject({ items: [], total: 4, page: 2 });
  });

  it('shows each system\'s own record for one device', async () => {
    const detail = (await admin.call('GET', '/api/inventory/assets/LPT-1')).body;
    expect(detail.issues).toEqual(['missing']);
    expect(detail.records.map((entry: { source: string }) => entry.source)).toEqual(['ad', 'locationLogic']);
    expect((await admin.call('GET', '/api/inventory/assets/NOPE')).status).toBe(404);
  });

  it('reading changes nothing', async () => {
    const before = JSON.stringify(await sql('select id from inventory_snapshots order by id'));
    const events = (await sql('select 1 from audit_events')).length;
    await admin.call('GET', '/api/inventory/assets');
    await admin.call('GET', '/api/inventory/assets/LPT-1');
    expect(JSON.stringify(await sql('select id from inventory_snapshots order by id'))).toBe(before);
    expect((await sql('select 1 from audit_events')).length).toBe(events);
  });
});

describe('notes and approved exceptions', () => {
  interface Item { key: string; device: string; status: string; note: string; required: boolean }
  const read = async (client: Client = operator) => (await client.call('GET', '/api/inventory/notes')).body as { items: Item[]; resolved: unknown[]; missingRequired: number; blocksReport: boolean };
  const write = (client: Client, entries: { key: string; status: string; note: string }[]) => client.call('POST', '/api/inventory/notes', { entries });
  const itemOf = async (device: string) => (await read()).items.find((item) => item.device === device)!;

  it('holds the report back while a required note is missing', async () => {
    expect(await read()).toMatchObject({ blocksReport: true });
    expect((await admin.download('/api/inventory/export.xlsx?confirm=1')).status).toBe(400);
    expect((await viewer.call('GET', '/api/inventory/notes')).status).toBe(403);
  });

  it('lets an operator write a note but not approve an exception', async () => {
    const laptop = await itemOf('LPT-1');
    const done = await write(operator, [{ key: laptop.key, status: 'Approved Exception', note: 'No licence until May' }]);
    expect(done.body).toMatchObject({ changed: 1, awaitingApproval: [laptop.key] });
    expect(await itemOf('LPT-1')).toMatchObject({ status: 'Needs Review', note: 'No licence until May' });

    expect((await write(admin, [{ key: laptop.key, status: 'Approved Exception', note: 'No licence until May' }])).body).toMatchObject({ changed: 1, awaitingApproval: [] });
    // Sending the same approval back keeps it; changing its text sends it back to review.
    expect((await write(operator, [{ key: laptop.key, status: 'Approved Exception', note: 'No licence until May' }])).body).toMatchObject({ changed: 0, awaitingApproval: [] });
    expect((await itemOf('LPT-1')).status).toBe('Approved Exception');
    await write(operator, [{ key: laptop.key, status: 'Approved Exception', note: 'No licence until June' }]);
    expect(await itemOf('LPT-1')).toMatchObject({ status: 'Needs Review', note: 'No licence until June' });

    const history = (await operator.call('GET', `/api/inventory/notes/history?key=${encodeURIComponent(laptop.key)}`)).body as { revision: number; status: string }[];
    expect(history.map((entry) => [entry.revision, entry.status])).toEqual([[2, 'Approved Exception'], [1, 'Needs Review']]);
  });

  it('refuses an empty note and a gap that does not exist', async () => {
    const laptop = await itemOf('LPT-1');
    expect((await write(operator, [{ key: laptop.key, status: 'Needs Review', note: '  ' }])).status).toBe(400);
    expect((await write(operator, [{ key: 'NOPE|GROUP|MDR', status: 'Needs Review', note: 'x' }])).body).toMatchObject({ changed: 0, unknown: ['NOPE|GROUP|MDR'] });
    expect((await viewer.call('POST', '/api/inventory/notes', { entries: [] })).status).toBe(403);
  });

  it('refuses a note that says nothing, and names why', async () => {
    const laptop = await itemOf('LPT-1');
    const refused = await write(operator, [{ key: laptop.key, status: 'Needs Review', note: 'n/a' }]);
    expect(refused.status).toBe(400);
    expect(refused.body).toMatchObject({ error: 'note_not_meaningful', reason: 'placeholder', key: laptop.key });
  });

  it('gives the report once every required note is written, with the notes in it', async () => {
    const pending = (await read()).items.filter((item) => item.required && !item.note);
    if (pending.length) await write(admin, pending.map((item) => ({ key: item.key, status: 'Needs Review', note: 'Being fixed' })));
    expect(await read()).toMatchObject({ missingRequired: 0, blocksReport: false });
    const book = new ExcelJS.Workbook();
    await book.xlsx.load((await admin.download('/api/inventory/export.xlsx?confirm=1')).content as unknown as ArrayBuffer);
    const cells: string[] = [];
    book.getWorksheet('WS VM SRV LPT POS Devices')!.eachRow((row) => row.eachCell((cell) => cells.push(String(cell.value))));
    expect(cells).toContain('No licence until June');
  });
});

describe('settings and retention', () => {
  it('reads settings for operators and changes them only for administrators, refusing a bad pattern', async () => {
    const settings = (await operator.call('GET', '/api/inventory/settings')).body;
    expect(settings).toMatchObject({ staleDays: 30, includeIntuneOnly: true });
    expect((await operator.call('PUT', '/api/inventory/settings', settings)).status).toBe(403);
    expect((await admin.call('PUT', '/api/inventory/settings', { ...settings, hostnamePatterns: { ...settings.hostnamePatterns, laptop: ['('] } })).body).toMatchObject({ error: 'invalid_pattern' });
    expect((await admin.call('PUT', '/api/inventory/settings', { ...settings, staleDays: 0 })).status).toBe(400);
  });

  it('applies what the company expects of each kind of device', async () => {
    const settings = (await admin.call('GET', '/api/inventory/settings')).body;
    const changed = { ...settings, expectations: { ...settings.expectations, physical_server: { ...settings.expectations.physical_server, mdr: true } } };
    expect((await admin.call('PUT', '/api/inventory/settings', changed)).status).toBe(200);
    const server = (await admin.call('GET', '/api/inventory/assets?kind=server')).body.items[0];
    expect(server).toMatchObject({ expected: ['locationLogic', 'ad', 'mdr'], missing: ['locationLogic', 'mdr'] });
    await admin.call('PUT', '/api/inventory/settings', settings);
  });

  it('removes old uploads but never the newest of a source', async () => {
    await upload('ad', AD, 'ad-3.csv');
    await sql("update inventory_snapshots set created_at = now() - interval '400 days'");
    const [org] = await database.db.select().from(organizations);
    await daily.run({ db: database.db, orgId: org!.id, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY), sendMail: async () => true });
    const left = await sql<{ file_name: string }>('select file_name from inventory_snapshots order by file_name');
    expect(left.map((row) => row.file_name)).toEqual(['ad-3.csv', 'll.csv']);
  });
});

describe('reading Active Directory automatically', () => {
  const base = '/api/inventory/connectors/ad';
  const off = { enabled: false, server: '', baseDn: '', credentialUsername: '' };
  const asked: { server: string; password: string | null }[] = [];
  let answer: () => Promise<DirectoryComputer[]>;
  const computer = (name: string): DirectoryComputer => ({ name, dnsHostName: `${name}.example.test`, operatingSystem: 'Windows 11 Pro', lastLogon: '2026-12-01T10:00:00Z', whenChanged: '', description: '' });
  const read = async () => {
    const [org] = await database.db.select().from(organizations);
    await job.run({ db: database.db, orgId: org!.id, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY), sendMail: async () => true }, { connector: 'ad' }, 'test');
  };
  const current = async () => ((await admin.call('GET', '/api/inventory/sources')).body as { source: string; current: { fileName: string; kept: number; uploadedBy: string }; automatic?: { state: string; error: string } | null }[])[0]!;

  beforeAll(() => {
    useConnections({ greenbone: async () => { throw new Error('not used'); }, http: async () => { throw new Error('not used'); }, activeDirectory: (settings, password) => ({ computers: () => { asked.push({ server: settings.server, password }); return answer(); } }) });
  });
  afterAll(async () => {
    useConnections();
    await admin.call('PUT', base, off);
  });

  it('is off until an administrator switches it on, and only an administrator can', async () => {
    expect((await admin.call('GET', base)).body).toEqual({ settings: off, status: null, hasSecret: false, secrets: [] });
    expect((await admin.call('POST', `${base}/run`, {})).body).toMatchObject({ error: 'connector_off' });
    await read();
    expect(asked).toEqual([]);
    expect((await operator.call('GET', base)).status).toBe(403);
    expect((await operator.call('PUT', base, { ...off, enabled: true })).status).toBe(403);
    expect((await operator.call('POST', `${base}/run`, {})).status).toBe(403);
    expect((await admin.call('POST', '/api/inventory/sync', {})).body).toMatchObject({ error: 'no_connectors' });
    expect((await operator.call('POST', '/api/inventory/sync', {})).status).toBe(403);
  });

  it('asks the worker to read, and keeps what it answers as the newest Active Directory data', async () => {
    const on = { ...off, enabled: true, server: 'dc1.example.test', credentialUsername: 'EXAMPLE\\reader' };
    expect((await admin.call('PUT', base, on)).status).toBe(200);
    expect((await admin.call('PUT', `${base}/secrets/password`, { value: 'not-a-real-password' })).status).toBe(200);
    const shown = (await admin.call('GET', base)).body;
    expect(shown.hasSecret).toBe(true);
    expect(JSON.stringify(shown)).not.toContain('not-a-real-password');
    expect((await admin.call('POST', `${base}/run`, {})).status).toBe(200);
    expect((await admin.call('GET', base)).body.status.state).toBe('queued');

    answer = async () => [computer('AUTO-1'), computer('AUTO-2')];
    await read();
    expect(asked.at(-1)).toEqual({ server: 'dc1.example.test', password: 'not-a-real-password' });
    expect(await current()).toMatchObject({ current: { fileName: 'Active Directory', kept: 2, uploadedBy: 'automatic' }, automatic: { state: 'ok', count: 2 } });
    expect((await admin.call('GET', '/api/inventory/assets?q=auto-1')).body.total).toBe(1);
  });

  it('keeps the last good data when a read fails or finds nothing, and says why', async () => {
    answer = async () => { throw new DirectoryError('The server has rejected the client credentials.'); };
    await read();
    expect(await current()).toMatchObject({ current: { kept: 2 }, automatic: { state: 'failed', error: 'The server has rejected the client credentials.' } });
    answer = async () => [];
    await read();
    expect(await current()).toMatchObject({ current: { kept: 2 }, automatic: { state: 'failed', error: 'no_devices' } });
    expect(JSON.stringify(await sql('select * from audit_events'))).not.toContain('not-a-real-password');
  });

  it('reads every system that is switched on with one press, and marks each as waiting for the worker', async () => {
    expect((await admin.call('POST', '/api/inventory/sync', {})).body).toEqual({ asked: ['ad'] });
    expect((await admin.call('GET', base)).body.status.state).toBe('queued');
    answer = async () => [computer('SYNC-ALL-1')];
    await read();
    expect((await admin.call('GET', '/api/inventory/assets?q=sync-all-1')).body.total).toBe(1);
  });

  it('is read again when a report is asked for, so the report is of the systems as they are now', async () => {
    answer = async () => [computer('REPORT-1')];
    expect((await admin.call('GET', '/api/inventory/assets?q=report-1')).body.total).toBe(0);
    expect((await admin.call('POST', '/api/inventory/report-runs', { send: false })).status).toBe(202);
    const [queued] = (await admin.call('GET', '/api/inventory/report-runs')).body as { id: string }[];
    const [org] = await database.db.select().from(organizations);
    await job.run({ db: database.db, orgId: org!.id, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY), sendMail: async () => true }, { report: queued!.id, send: false }, 'test');
    expect((await admin.call('GET', '/api/inventory/assets?q=report-1')).body.total).toBe(1);
    // A system that does not answer keeps its earlier data and does not stop the report.
    answer = async () => { throw new DirectoryError('The server has rejected the client credentials.'); };
    await admin.call('POST', '/api/inventory/report-runs', { send: false });
    const [again] = (await admin.call('GET', '/api/inventory/report-runs')).body as { id: string }[];
    await job.run({ db: database.db, orgId: org!.id, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY), sendMail: async () => true }, { report: again!.id, send: false }, 'test');
    expect((await admin.call('GET', '/api/inventory/assets?q=report-1')).body.total).toBe(1);
    expect((await current()).automatic).toMatchObject({ state: 'failed' });
  });

  it('forgets the password when the account or server changes', async () => {
    const settings = (await admin.call('GET', base)).body.settings;
    await admin.call('PUT', base, { ...settings, server: 'dc2.example.test' });
    expect((await admin.call('GET', base)).body.hasSecret).toBe(false);
    const before = asked.length;
    await read();
    expect(asked).toHaveLength(before);
    expect((await current()).automatic).toMatchObject({ state: 'failed', error: 'The password of the account is missing.' });
    expect((await admin.call('PUT', base, { ...settings, baseDn: 'not a place' })).status).toBe(400);
  });
});

describe('reading the other systems automatically', () => {
  const base = (source: string) => `/api/inventory/connectors/${source}`;
  const secrets: string[] = [];
  const read = async (source: string) => {
    const [org] = await database.db.select().from(organizations);
    await job.run({ db: database.db, orgId: org!.id, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY), sendMail: async () => true }, { connector: source }, 'test');
    return (await admin.call('GET', base(source))).body.status as { state: string; count: number; error: string };
  };
  const settingsOf = async (source: string) => (await admin.call('GET', base(source))).body.settings;
  const switchOn = async (source: string, changes: Record<string, unknown>, secret = '') => {
    expect((await admin.call('PUT', base(source), { ...await settingsOf(source), enabled: true, ...changes })).status).toBe(200);
    if (secret) await admin.call('PUT', `${base(source)}/secrets/password`, { value: secret });
  };

  beforeAll(() => {
    useConnections({
      greenbone: async () => { throw new Error('not used'); },
      activeDirectory: () => ({ computers: async () => [] }),
      http: async (call) => {
        const url = new URL(call.url);
        if (url.host === 'login.microsoftonline.com') {
          secrets.push(new URLSearchParams(call.body).get('client_secret')!);
          return { status: 200, body: '{"access_token":"t"}' };
        }
        if (url.host === 'graph.microsoft.com') return { status: 200, body: JSON.stringify({ value: [{ deviceName: 'INT-1', operatingSystem: 'Windows' }] }) };
        return { status: 200, body: JSON.stringify({ value: [{ id: '1', computerDnsName: 'def-1.example.test', onboardingStatus: 'Onboarded', osPlatform: 'Windows11', healthStatus: 'Active', lastSeen: new Date().toISOString() }] }) };
      },
    });
  });
  afterAll(async () => {
    useConnections();
    for (const source of ['intune', 'defender']) await admin.call('PUT', base(source), { ...await settingsOf(source), enabled: false });
  });

  it('keeps what Intune answers, and lets Defender sign in with the same application', async () => {
    await switchOn('intune', { tenantId: 'tenant', clientId: 'app' }, 'not-a-real-secret');
    expect(await read('intune')).toMatchObject({ state: 'ok', count: 1 });
    await switchOn('defender', {});
    expect(await read('defender')).toMatchObject({ state: 'ok', count: 1 });
    expect(secrets).toEqual(['not-a-real-secret', 'not-a-real-secret']);
    expect((await admin.call('GET', '/api/inventory/assets?q=def-1')).body.total).toBe(1);
    expect(JSON.stringify(await sql('select * from audit_events'))).not.toContain('not-a-real-secret');
  });

  it('loads Greenbone reports by itself, once', async () => {
    const id = '11111111-2222-3333-4444-555555555555';
    const end = new Date().toISOString();
    const scanner = async () => (await operator.call('GET', '/api/inventory/scanner')).body.scanner;
    useConnections({
      activeDirectory: () => ({ computers: async () => [] }),
      http: async () => { throw new Error('not used'); },
      greenbone: async () => ({
        close: () => {},
        send: async (command) => {
          if (command.startsWith('<authenticate')) return '<authenticate_response status="200"/>';
          if (command.startsWith('<get_tasks')) return `<get_tasks_response status="200"><task id="auto"><name>Automatic</name><last_report><report id="${id}"><scan_end>${end}</scan_end></report></last_report></task></get_tasks_response>`;
          return `<get_reports_response status="200"><report id="${id}"><report id="${id}"><scan_run_status>Done</scan_run_status><task id="auto"><name>Automatic</name></task><scan_end>${end}</scan_end><hosts><count>1</count></hosts><host><ip>10.9.9.9</ip></host><results/><result_count><filtered>0</filtered></result_count></report></report></get_reports_response>`;
        },
      }),
    });
    await switchOn('greenbone', { host: 'scanner.example.test', username: 'reader' }, 'not-a-real-secret');
    expect(await scanner()).toMatchObject({ state: 'empty', enabled: true, latestScan: null });
    expect(await read('greenbone')).toMatchObject({ state: 'ok', count: 1 });
    expect(await scanner()).toMatchObject({ state: 'ok', counted: 1, latestScan: end, automatic: { state: 'ok' } });
    expect(await read('greenbone')).toMatchObject({ state: 'ok', count: 0 });
    expect((await admin.call('GET', '/api/inventory/vulnerabilities/reports')).body).toContainEqual(expect.objectContaining({ taskName: 'Automatic', uploadedBy: 'automatic' }));

    // Read well, but nothing ended this month: the people who see the inventory are told.
    await sql("update inventory_scan_reports set scan_end = scan_end - interval '60 days' where task_id = 'auto'");
    expect(await scanner()).toMatchObject({ state: 'stale', counted: 0, automatic: { state: 'ok' } });
    await sql("update inventory_scan_reports set scan_end = $1 where task_id = 'auto'", [end]);

    // A read that fails shows here too, not only in Settings, and what was loaded stays.
    useConnections({ activeDirectory: () => ({ computers: async () => [] }), http: async () => { throw new Error('not used'); }, greenbone: async () => { throw new Error('unreachable'); } });
    expect(await read('greenbone')).toMatchObject({ state: 'failed' });
    expect(await scanner()).toMatchObject({ state: 'failed', counted: 1, latestScan: end, automatic: { state: 'failed', error: expect.stringMatching(/./) } });
  });

  it('says a secret is missing, and refuses an address that is not a server', async () => {
    await switchOn('sophos', { clientId: 'client' });
    expect(await read('sophos')).toMatchObject({ state: 'failed', error: 'The secret is missing: type it again and save.' });
    await admin.call('PUT', base('sophos'), { ...await settingsOf('sophos'), enabled: false });
    const me = await settingsOf('manageEngine');
    for (const baseUrl of ['http://me.example.test', 'https://user@me.example.test', 'https://me.example.test/path?x=1']) {
      expect((await admin.call('PUT', base('manageEngine'), { ...me, baseUrl })).status).toBe(400);
    }
    expect((await admin.call('GET', base('nothing'))).status).toBe(404);
    expect((await operator.call('GET', base('intune'))).status).toBe(403);
  });
});

describe('rules and helpers', () => {
  it('suggests which source a file is from without storing anything', async () => {
    const before = ((await admin.call('GET', '/api/inventory/snapshots')).body as unknown[]).length;
    const found = await admin.upload('/api/inventory/snapshots/detect', 'any.csv', Buffer.from(AD, 'utf8'));
    expect(found.status).toBe(200);
    expect(found.body.best.source).toBe('ad');
    expect(((await admin.call('GET', '/api/inventory/snapshots')).body as unknown[]).length).toBe(before);
    expect((await viewer.upload('/api/inventory/snapshots/detect', 'any.csv', Buffer.from(AD, 'utf8'))).status).toBe(403);
    expect((await admin.upload('/api/inventory/snapshots/detect', 'old.xls', Buffer.from('x'))).body.error).toBe('unreadable');
  });

  it('explains each system of a device, and starts a note from the data', async () => {
    await upload('ad', AD);
    await upload('locationLogic', LL);
    const detail = (await admin.call('GET', `/api/inventory/assets/${encodeURIComponent('LPT-1')}`)).body as { trace: { rows: { system: string; state: string }[] } };
    expect(detail.trace.rows.map((row) => row.system)).toEqual(['locationLogic', 'ad', 'manageEngine', 'intune', 'mdr'].sort((a, b) => detail.trace.rows.findIndex((r) => r.system === a) - detail.trace.rows.findIndex((r) => r.system === b)));
    expect(detail.trace.rows.find((row) => row.system === 'ad')!.state).toBe('present');
    const notes = (await operator.call('GET', '/api/inventory/notes')).body as { items: { device: string; suggestion: string }[] };
    expect(notes.items.find((item) => item.device === 'LPT-1')!.suggestion).toMatch(/^LPT-1 is missing from .*Reason:$/);
  });

  it('puts one part of the settings back to the factory values, and tests how a device is treated', async () => {
    const settings = (await admin.call('GET', '/api/inventory/settings')).body;
    await admin.call('PUT', '/api/inventory/settings', { ...settings, hostnamePatterns: { laptop: ['^ZZ'], workstation: [], server: [], pos: [] }, staleDays: 45 });
    expect((await operator.call('POST', '/api/inventory/settings/reset', { part: 'classification' })).status).toBe(403);
    expect((await admin.call('POST', '/api/inventory/settings/reset', { part: 'nope' })).status).toBe(400);
    const reset = await admin.call('POST', '/api/inventory/settings/reset', { part: 'classification' });
    expect(reset.body.hostnamePatterns.laptop).toEqual(['^LPT', '^LT-']);
    // Only that part: the rest of what was saved stays.
    expect(reset.body.staleDays).toBe(45);
    const tested = await operator.call('POST', '/api/inventory/settings/test-classification', { type: '', os: '', name: 'LPT-77' });
    expect(tested.body).toMatchObject({ matrixKey: 'laptop' });
    expect(tested.body.expected).toContain('intune');
    expect((await viewer.call('POST', '/api/inventory/settings/test-classification', { type: '', os: '', name: 'x' })).status).toBe(403);
  });
});

describe('the Intune ZIP and the device list as CSV', () => {
  const INTUNE = 'Device name,OS,OS version,Primary user UPN,Last check-in,Serial number\nLPT-1,Windows,11,ana@example.com,2026-12-01,S1\n';
  const zipOf = async (files: Record<string, string>) => {
    const zip = new JSZip();
    for (const [name, text] of Object.entries(files)) zip.file(name, text);
    return zip.generateAsync({ type: 'nodebuffer' });
  };

  it('reads the CSV of devices inside the ZIP the portal gives, and nothing else', async () => {
    const done = await admin.upload('/api/inventory/snapshots?source=intune', 'AllDevices.zip', await zipOf({ 'readme.txt': 'hello', 'AllDevices.csv': INTUNE }));
    expect(done.status).toBe(201);
    expect(done.body).toMatchObject({ source: 'intune', kept: 1 });
    expect((await admin.upload('/api/inventory/snapshots?source=intune', 'two.zip', await zipOf({ 'a.csv': INTUNE, 'b.csv': INTUNE }))).body.error).toBe('unreadable');
    expect((await admin.upload('/api/inventory/snapshots?source=intune', 'none.zip', await zipOf({ 'readme.txt': 'x' }))).body.error).toBe('unreadable');
    expect((await admin.upload('/api/inventory/snapshots?source=intune', 'fake.zip', Buffer.from('not a zip'))).body.error).toBe('unreadable');
  });

  it('downloads the devices the filters leave, as text a spreadsheet cannot run', async () => {
    await upload('ad', `Name,DNS Host Name,Operating System,IPv4 Address\n=EVIL(),,Windows 11 Pro,10.0.0.77\nLPT-1,lpt-1.example.test,Windows 11 Pro,10.0.0.1\n`);
    const all = await admin.download('/api/inventory/assets/export.csv');
    expect(all.status).toBe(200);
    expect(all.headers['content-type']).toContain('text/csv');
    const text = Buffer.from(all.content as unknown as ArrayBuffer).toString('utf8');
    // Whatever the name was made into, a cell never starts as a formula.
    expect(text.split('\r\n').filter((line) => /^"[=+\-@]/.test(line))).toEqual([]);
    const filtered = await admin.download('/api/inventory/assets/export.csv?q=LPT-1');
    const lines = Buffer.from(filtered.content as unknown as ArrayBuffer).toString('utf8').trim().split('\r\n');
    expect(lines).toHaveLength(2);
    expect((await viewer.download('/api/inventory/assets/export.csv')).status).toBe(403);
  });
});

describe('the report by email, and its history', () => {
  const sent: { to: string; cc?: string; subject: string; text: string; attachments?: { filename: string }[] }[] = [];
  const runJob = async (data: Record<string, unknown>, mail: (message: never) => Promise<boolean> = async (message) => { sent.push(message as never); return true; }) => {
    const [org] = await database.db.select().from(organizations);
    await job.run({ db: database.db, orgId: org!.id, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY), sendMail: mail as never }, data, 'test');
  };
  const runs = async () => (await admin.call('GET', '/api/inventory/report-runs')).body as { id: string; status: string; fileName: string; mail: { state: string; reason: string }; error: string; requestedBy: string }[];
  const settingsWith = async (report: Record<string, unknown>) => {
    const current = (await admin.call('GET', '/api/inventory/settings')).body;
    return admin.call('PUT', '/api/inventory/settings', { ...current, notes: { ...current.notes, requireBeforeReport: false }, report: { ...current.report, ...report } });
  };

  it('keeps each report, so it can be downloaded again, and says when the email was not sent and why', async () => {
    await upload('ad', AD);
    await settingsWith({ recipients: [] });
    expect((await admin.call('POST', '/api/inventory/report-runs', { send: true })).status).toBe(202);
    const [queued] = await runs();
    expect(queued).toMatchObject({ status: 'queued' });
    await runJob({ report: queued!.id, send: true });
    const [done] = await runs();
    expect(done).toMatchObject({ status: 'ok', mail: { state: 'skipped', reason: 'no_recipients' } });
    expect(done!.fileName).toMatch(/^Monthly Inventory - [A-Z][a-z]+ \d{4}\.xlsx$/);
    const file = await admin.download(`/api/inventory/report-runs/${done!.id}/download`);
    expect(file.status).toBe(200);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(file.content as unknown as ArrayBuffer);
    expect(book.getWorksheet('Summary')).toBeDefined();
    expect(sent).toHaveLength(0);
    const zip = await JSZip.loadAsync(Buffer.from((await admin.download(`/api/inventory/report-runs/${done!.id}/sources.zip`)).content as unknown as ArrayBuffer));
    expect(Object.keys(zip.files)).toContain('sources.txt');
    const names = Object.keys(zip.files).filter((name) => name.endsWith('.csv'));
    expect(names.length).toBeGreaterThan(0);
    expect(await zip.file('sources.txt')!.async('string')).toContain('uploaded');
    expect((await zip.file(names[0]!)!.async('string')).split('\r\n')[0]).toContain('"Name"');
    expect((await admin.download('/api/inventory/report-runs/00000000-0000-4000-8000-000000000000/sources.zip')).status).toBe(404);
    expect((await viewer.download(`/api/inventory/report-runs/${done!.id}/sources.zip`)).status).toBe(403);
  });

  it('sends the message with the parts chosen and the workbook attached, and again on request', async () => {
    await settingsWith({ recipients: ['team@example.com'], attach: true, profile: 'custom', sections: { summary: true, actions: false, coverage: false, exceptions: false, health: false, topOpen: false } });
    const preview = (await admin.call('POST', '/api/inventory/report-runs/email-preview')).body as { subject: string; to: string[]; body: string };
    expect(preview.to).toEqual(['team@example.com']);
    expect(preview.body).toContain('Past their term');
    expect(preview.body).not.toContain('Main open findings');
    await admin.call('POST', '/api/inventory/report-runs', { send: true });
    const [queued] = await runs();
    await runJob({ report: queued!.id, send: true });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: 'team@example.com', subject: preview.subject });
    expect(sent[0]!.attachments![0]!.filename).toMatch(/^Monthly Inventory/);
    expect((await runs())[0]!.mail.state).toBe('sent');
    await runJob({ sendReport: queued!.id });
    expect(sent).toHaveLength(2);
  });

  it('counts in the email the scans the workbook counts, also when the report is of a month already over', async () => {
    const open = () => /Open critical and high findings: (\d+)/.exec(sent.at(-1)!.text)![1];
    await sql('delete from inventory_findings');
    await sql('delete from inventory_scan_reports');
    await admin.call('POST', '/api/inventory/report-runs', { send: true });
    const [queued] = await runs();
    // The scan ends while the report waits its turn.
    const end = new Date().toISOString();
    const xml = `<get_reports_response><report id="late"><report id="late"><scan_run_status>Done</scan_run_status><task id="late"><name>Late</name></task><scan_end>${end}</scan_end><hosts><count>1</count></hosts><result_count><full>1</full><filtered>1</filtered></result_count><host><ip>10.0.0.9</ip></host><results><result id="00000000-0000-4000-8000-0000000000a1"><host>10.0.0.9</host><port>443/tcp</port><nvt oid="1.2.3"><name>Weak TLS</name></nvt><severity>9.5</severity><qod><value>90</value></qod></result></results></report></report></get_reports_response>`;
    expect((await admin.upload('/api/inventory/vulnerabilities/reports', 'r.xml', Buffer.from(xml, 'utf8'))).body.outcome).toMatchObject({ created: 1 });
    await runJob({ report: queued!.id, send: true });
    expect(open()).toBe('1');
    expect(sent.at(-1)!.text).not.toContain('No Greenbone scan has ended this month');

    // The same report, of a month between two scans that saw the finding.
    await sql("update inventory_report_runs set created_at = now() - interval '40 days', finished_at = now() - interval '40 days' where id = $1", [queued!.id]);
    await sql("update inventory_findings set first_seen = now() - interval '100 days'");
    await runJob({ sendReport: queued!.id });
    expect(open()).toBe('0');
    expect(sent.at(-1)!.text).toContain('No Greenbone scan has ended this month');
    // A scan of that month that looked at the device makes it count.
    await sql("insert into inventory_scan_reports (org_id, external_id, task_id, task_name, scan_end, file_name, uploaded_by, hosts, hosts_complete, result_count, outcome) select org_id, 'then', task_id, task_name, (select finished_at from inventory_report_runs where id = $1), file_name, uploaded_by, hosts, hosts_complete, result_count, outcome from inventory_scan_reports", [queued!.id]);
    await runJob({ sendReport: queued!.id });
    expect(open()).toBe('1');
    await sql('delete from inventory_findings');
    await sql('delete from inventory_scan_reports');
    sent.length = 0;
  });

  it('uses the subject, copy, profile, limit and link that were set, and says nothing about a link when the address is missing', async () => {
    await settingsWith({ recipients: ['team@example.com'], cc: ['boss@example.com'], subject: 'Inventory {month}/{year}', profile: 'executive', topOpenLimit: 2, link: true, publicBaseUrl: 'https://inventory.example.com/', attach: false });
    const preview = (await admin.call('POST', '/api/inventory/report-runs/email-preview')).body as { subject: string; cc: string[]; body: string };
    expect(preview.subject).toMatch(/^Inventory [A-Z][a-z]+\/\d{4}$/);
    expect(preview.cc).toEqual(['boss@example.com']);
    expect(preview.body).toContain('https://inventory.example.com/inventory');
    expect(preview.body).not.toContain('Health by kind of device');
    await settingsWith({ profile: 'audit' });
    expect(((await admin.call('POST', '/api/inventory/report-runs/email-preview')).body as { body: string }).body).toContain('Health by kind of device');
    await settingsWith({ publicBaseUrl: '' });
    expect(((await admin.call('POST', '/api/inventory/report-runs/email-preview')).body as { body: string }).body).not.toContain('The reports, with the workbook');
    expect((await settingsWith({ publicBaseUrl: 'not a url' })).status).toBe(400);
    sent.length = 0;
    await admin.call('POST', '/api/inventory/report-runs', { send: true });
    const [queued] = await runs();
    await runJob({ report: queued!.id, send: true });
    expect(sent[0]).toMatchObject({ cc: 'boss@example.com', attachments: [] });
    await settingsWith({ cc: [], subject: '', profile: 'executive', topOpenLimit: 5, link: false, attach: true });
  });

  it('says so when mail is not set up or the server refuses, and when the notes hold the report back', async () => {
    const [latest] = await runs();
    await runJob({ sendReport: latest!.id }, async () => false);
    expect((await runs())[0]!.mail).toMatchObject({ state: 'skipped', reason: 'mail_not_configured' });
    await runJob({ sendReport: latest!.id }, async () => { throw new Error('refused'); });
    expect((await runs())[0]!.mail).toMatchObject({ state: 'failed', reason: 'send_failed' });
    const current = (await admin.call('GET', '/api/inventory/settings')).body;
    await admin.call('PUT', '/api/inventory/settings', { ...current, notes: { ...current.notes, requireBeforeReport: true, required: ['Missing Intune', 'Missing MDR', 'Missing ManageEngine', 'Missing AD', 'Missing Location Logic', 'No Valid IP'] } });
    await admin.call('POST', '/api/inventory/report-runs', { send: false });
    const [blocked] = await runs();
    await runJob({ report: blocked!.id, send: false });
    expect((await runs())[0]).toMatchObject({ status: 'failed' });
    expect((await runs())[0]!.error).toMatch(/^notes_required:/);
    await admin.call('PUT', '/api/inventory/settings', current);
  });

  it('lets only managers send, delete and try the mail, and a viewer sees nothing', async () => {
    expect((await operator.call('POST', '/api/inventory/report-runs', { send: true })).status).toBe(400);
    expect((await viewer.call('GET', '/api/inventory/report-runs')).status).toBe(403);
    expect((await operator.call('POST', '/api/inventory/report-runs/test-email', { to: 'a@example.com' })).status).toBe(403);
    expect((await admin.call('POST', '/api/inventory/report-runs/test-email', { to: 'not an address' })).status).toBe(400);
    await runJob({ testEmail: 'a@example.com' });
    expect(sent.at(-1)).toMatchObject({ to: 'a@example.com' });
    const [one] = await runs();
    expect((await operator.call('DELETE', `/api/inventory/report-runs/${one!.id}`)).status).toBe(403);
    expect((await admin.call('DELETE', `/api/inventory/report-runs/${one!.id}`)).status).toBe(200);
    expect((await admin.download(`/api/inventory/report-runs/${one!.id}/download`)).status).toBe(404);
  });
  it('builds and sends a report by itself once a month when asked, and keeps the newest twelve', async () => {
    await settingsWith({ recipients: ['team@example.com'], autoSend: true, dayOfMonth: 1 });
    await sql('delete from inventory_report_runs');
    const [org] = await database.db.select().from(organizations);
    const queued: Record<string, unknown>[] = [];
    const context = { db: database.db, orgId: org!.id, secrets: new SecretStore(database.db, platform.config.APP_MASTER_KEY), sendMail: async () => true, queueLong: async (_id: string, data: Record<string, unknown>) => { queued.push(data); } };
    await daily.run(context);
    expect(queued).toHaveLength(1);
    expect(queued[0]).toMatchObject({ send: true });
    expect((await runs())[0]).toMatchObject({ requestedBy: 'automatic', status: 'queued' });
    await daily.run(context);
    expect(queued).toHaveLength(1);
    await settingsWith({ autoSend: false });
    await sql("insert into inventory_report_runs (org_id, requested_by, status, created_at) select $1, 'x', 'ok', now() - interval '400 days' - (n || ' days')::interval from generate_series(0, 13) as n", [org!.id]);
    await daily.run(context);
    expect((await runs()).length).toBe(12);
  });
});
