import { expireRisks } from '@modules/inventory/tasks';
import { connect, organizations } from '@platform/db';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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
  const ad = 'Name,DNS Host Name,Operating System,IPv4 Address\nLPT-1,lpt-1.example.test,Windows 11 Pro,10.0.0.1\nSRV-1,srv-1.example.test,Windows Server 2022,10.0.0.9\nSRV-2,srv-2.example.test,Windows Server 2022,10.0.0.10\n';
  expect((await admin.upload('/api/inventory/snapshots?source=ad', 'ad.csv', Buffer.from(ad, 'utf8'))).status).toBe(201);
});

afterAll(async () => {
  database.close();
  await platform.stop();
});

interface Result { id: string; host: string; hostname?: string; oid: string; port?: string; severity: number; qod?: number }
let resultCounter = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++resultCounter).padStart(12, '0')}`;
const hexOid = (n: number) => `1.3.6.1.4.1.25623.1.0.${n}`;

function report(options: { task?: string; end: string; hosts: string[]; expected?: number; results?: Result[]; status?: string; resultCount?: number }): Buffer {
  const hosts = options.hosts.map((entry) => { const [ip, name] = entry.split('|'); return `<host><ip>${ip}</ip>${name ? `<detail><name>hostname</name><value>${name}</value></detail>` : ''}</host>`; }).join('');
  const results = (options.results ?? []).map((result) => `<result id="${result.id}"><host>${result.host}${result.hostname ? `<hostname>${result.hostname}</hostname>` : ''}</host>`
    + `<port>${result.port ?? '443/tcp'}</port><nvt oid="${result.oid}"><name>Weakness ${result.oid}</name><cve>CVE-2020-0001</cve><solution>Patch it</solution></nvt>`
    + `<severity>${result.severity}</severity><qod><value>${result.qod ?? 80}</value></qod></result>`).join('');
  return Buffer.from(`<get_reports_response status="200"><report id="r-${options.end}"><report id="r-${options.end}"><scan_run_status>${options.status ?? 'Done'}</scan_run_status>`
    + `<task id="${options.task ?? 'task-1'}"><name>Weekly</name></task><scan_start>2026-12-01T01:00:00Z</scan_start><scan_end>${options.end}</scan_end>`
    + `<hosts><count>${options.expected ?? options.hosts.length}</count></hosts><result_count><full>${options.resultCount ?? (options.results ?? []).length}</full><filtered>${options.resultCount ?? (options.results ?? []).length}</filtered></result_count>${hosts}<results>${results}</results></report></report></get_reports_response>`, 'utf8');
}

const load = (content: Buffer, client: Client = admin) => client.upload('/api/inventory/vulnerabilities/reports', 'report.xml', content);
// The reports here have fixed dates in many months: the lists are asked for whole, and what counts by month is tried at a fixed date.
const findings = async (query = '') => (await admin.call('GET', `/api/inventory/vulnerabilities/findings${query}${query ? '&' : '?'}period=all`)).body;
/** Runs with the server's clock at a date. The open sessions are kept alive, or the jump in time would end them. */
async function on(date: string, run: () => Promise<void>) {
  await sql("update sessions set last_seen_at = '2099-01-01', expires_at = '2099-01-01'");
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(date) });
  try {
    await run();
  } finally {
    vi.useRealTimers();
    await sql("update sessions set last_seen_at = now(), expires_at = now() + interval '1 hour'");
  }
}
const byOid = async (oid: number, query = '') => {
  const list = await findings(query);
  return list.items.find((item: { oid: string }) => item.oid === hexOid(oid));
};
const act = (id: string, body: object, client: Client = admin) => client.call('POST', `/api/inventory/vulnerabilities/findings/${id}/actions`, body);

describe('loading reports', () => {
  it('lets operators load and viewers do nothing', async () => {
    const content = report({ end: '2026-12-01T10:00:00Z', hosts: ['10.0.0.1'] });
    expect((await load(content, viewer)).status).toBe(403);
    expect((await viewer.call('GET', '/api/inventory/vulnerabilities/findings')).status).toBe(403);
  });

  it('refuses what is not a finished report', async () => {
    expect((await load(Buffer.from('hello'))).body).toMatchObject({ error: 'unreadable' });
    expect((await load(Buffer.from('<other/>'))).body).toMatchObject({ error: 'not_a_report' });
    expect((await load(report({ end: '2026-12-01T10:00:00Z', hosts: ['10.0.0.1'], status: 'Running' }))).body).toMatchObject({ error: 'report_not_finished' });
    expect((await load(Buffer.from('<report><scan_run_status>Done</scan_run_status><task id="t"/></report>'))).body).toMatchObject({ error: 'no_scan_date' });
    expect((await admin.call('POST', '/api/inventory/vulnerabilities/reports', {})).status).toBeGreaterThanOrEqual(400);
  });

  it('records findings on the devices it matches, skips weak and informational results, and says what is not in the inventory', async () => {
    const done = await load(report({
      end: '2026-12-01T10:00:00Z', hosts: ['10.0.0.1', '10.0.0.9', '10.9.9.9'],
      results: [
        { id: uuid(), host: '10.0.0.1', hostname: 'lpt-1.example.test', oid: hexOid(1), severity: 9.8 },
        { id: uuid(), host: '10.0.0.9', oid: hexOid(2), severity: 5, port: 'general/tcp' },
        { id: uuid(), host: '10.0.0.9', oid: hexOid(3), severity: 7.5, qod: 40 },
        { id: uuid(), host: '10.0.0.9', oid: hexOid(4), severity: 0 },
        { id: uuid(), host: '10.9.9.9', oid: hexOid(5), severity: 3 },
      ],
    }));
    expect(done.status).toBe(201);
    expect(done.body).toMatchObject({ alreadyLoaded: false, hosts: 3, hostsComplete: true, resultCount: 5, outcome: { created: 3, belowQod: 1 } });
    const all = await findings();
    expect(all.total).toBe(3);
    expect(all.items.map((item: { oid: string }) => item.oid)).toEqual([hexOid(1), hexOid(2), hexOid(5)]);
    expect(all.items[0]).toMatchObject({ assetKey: 'LPT-1', bucket: 'critical', status: 'OPEN', inInventory: true, cves: ['CVE-2020-0001'], port: '443', protocol: 'tcp' });
    expect(all.items[1]).toMatchObject({ assetKey: 'SRV-1', bucket: 'medium', port: 'general' });
    expect(all.items[2]).toMatchObject({ assetKey: 'ip:10.9.9.9', inInventory: false });
    await on('2026-12-02T12:00:00Z', async () => {
      expect((await findings()).summary).toMatchObject({ open: 3, unassigned: 3, byBucket: { critical: 1, medium: 1, low: 1 }, earlierOpen: 0 });
    });
  });

  it('applies the same report only once', async () => {
    const again = await load(report({ end: '2026-12-01T10:00:00Z', hosts: ['10.0.0.1', '10.0.0.9', '10.9.9.9'] }));
    expect(again.body).toMatchObject({ alreadyLoaded: true });
    expect((await findings()).total).toBe(3);
  });
});

describe('following a finding from report to report', () => {
  const seen = (end: string, oids: number[], hosts = ['10.0.0.1', '10.0.0.9', '10.9.9.9'], extra: Partial<Parameters<typeof report>[0]> = {}) => report({
    end, hosts, ...extra, results: oids.map((oid) => ({ id: uuid(), host: oid === 1 ? '10.0.0.1' : oid === 5 ? '10.9.9.9' : '10.0.0.9', hostname: oid === 1 ? 'lpt-1.example.test' : undefined, oid: hexOid(oid), severity: oid === 1 ? 9.8 : oid === 2 ? 5 : 3, port: oid === 2 ? 'general/tcp' : '443/tcp' })),
  });

  it('asks for validation after one clean report and closes it after the second', async () => {
    expect((await load(seen('2026-12-08T10:00:00Z', [2, 5]))).body.outcome).toMatchObject({ pendingValidation: 1, seenAgain: 2 });
    expect((await byOid(1))).toMatchObject({ status: 'PENDING_VALIDATION' });
    expect((await load(seen('2026-12-15T10:00:00Z', [2, 5]))).body.outcome).toMatchObject({ remediated: 1 });
    expect((await byOid(1, '?status=REMEDIATED'))).toMatchObject({ status: 'REMEDIATED' });
    expect((await findings()).items.map((item: { oid: string }) => item.oid)).not.toContain(hexOid(1));
  });

  it('reopens a fixed finding that comes back, with a new clock', async () => {
    const before = await byOid(1, '?status=REMEDIATED');
    expect((await load(seen('2026-12-22T10:00:00Z', [1, 2, 5]))).body.outcome).toMatchObject({ reopened: 1 });
    const after = await byOid(1);
    expect(after).toMatchObject({ status: 'REOPENED' });
    expect(Date.parse(after.sla.dueAt)).toBeGreaterThan(Date.parse(before.sla.dueAt));
    const detail = (await admin.call('GET', `/api/inventory/vulnerabilities/findings/${after.id}`)).body;
    expect(detail.events.map((event: { rule: string }) => event.rule)).toEqual(['FINDING_FIRST_OBSERVED', 'FINDING_ABSENT_COMPLETED_SCAN', 'FINDING_ABSENT_CONSECUTIVE_SCANS', 'FINDING_REOPENED_BY_SCANNER']);
  });

  it('proves nothing from a report that left out hosts, another task, or a host it did not scan', async () => {
    // The report says it scanned 3 hosts but names 2: a finding missing from it may sit on the host it left out.
    const partial = await load(seen('2026-12-29T10:00:00Z', [], ['10.0.0.9', '10.9.9.9'], { expected: 3 }));
    expect(partial.body).toMatchObject({ hostsComplete: false, outcome: { pendingValidation: 0, remediated: 0 } });
    expect(await byOid(2)).toMatchObject({ status: 'OPEN' });
    // Another task never looked at these hosts the way the first one did.
    expect((await load(seen('2027-01-05T10:00:00Z', [], ['10.0.0.9'], { task: 'task-2' }))).body.outcome).toMatchObject({ pendingValidation: 0 });
    // Same task, complete, but the host of the finding is not among the hosts it scanned.
    expect((await load(seen('2027-01-12T10:00:00Z', [], ['10.0.0.10']))).body.outcome).toMatchObject({ pendingValidation: 0, remediated: 0 });
    expect(await byOid(2)).toMatchObject({ status: 'OPEN' });
  });

  it('ignores a report older than what it already knows', async () => {
    const outcome = (await load(seen('2026-12-02T10:00:00Z', [1, 2, 5]))).body.outcome;
    expect(outcome).toMatchObject({ seenAgain: 0, created: 0 });
  });
});

describe('working on a finding', () => {

  it('assigns, asks for a reason to change hands, and keeps who did what', async () => {
    const finding = await byOid(2);
    const [person] = (await admin.call('GET', '/api/inventory/vulnerabilities/assignees')).body.filter((entry: { name: string }) => entry.name === 'operator');
    expect((await act(finding.id, { action: 'assign', userId: '11111111-1111-4111-8111-111111111111' })).body).toMatchObject({ error: 'assignee_invalid' });
    expect((await act(finding.id, { action: 'assign', userId: person.id }, viewer)).status).toBe(403);
    const assigned = await act(finding.id, { action: 'assign', userId: person.id });
    expect(assigned.body.finding).toMatchObject({ status: 'ASSIGNED', assigneeName: 'operator' });
    expect((await act(finding.id, { action: 'assign', userId: person.id })).body.events).toHaveLength(2);
    const [admins] = (await admin.call('GET', '/api/inventory/vulnerabilities/assignees')).body.filter((entry: { name: string }) => entry.name === 'Admin');
    expect((await act(finding.id, { action: 'assign', userId: admins.id })).body).toMatchObject({ error: 'reason_required' });
    expect((await act(finding.id, { action: 'assign', userId: admins.id, reason: 'Owner changed team' })).body.finding).toMatchObject({ assigneeName: 'Admin', status: 'ASSIGNED' });
    expect((await act(finding.id, { action: 'unassign' })).status).toBe(400);
    expect((await act(finding.id, { action: 'unassign', reason: 'Back to the pool' })).body.finding).toMatchObject({ assigneeId: null, status: 'OPEN' });
  });

  it('needs an owner to start, evidence to close, and refuses actions that do not fit', async () => {
    const finding = await byOid(2);
    expect((await act(finding.id, { action: 'start_remediation' })).body).toMatchObject({ error: 'assignee_required' });
    expect((await act(finding.id, { action: 'record_evidence', details: 'Patched the host', ticket: 'CHG-1' })).body).toMatchObject({ error: 'invalid_transition' });
    const [person] = (await admin.call('GET', '/api/inventory/vulnerabilities/assignees')).body.filter((entry: { name: string }) => entry.name === 'operator');
    await act(finding.id, { action: 'assign', userId: person.id });
    expect((await act(finding.id, { action: 'start_remediation' })).body.finding.status).toBe('IN_REMEDIATION');
    expect((await act(finding.id, { action: 'record_evidence', details: 'x', ticket: '' })).status).toBe(400);
    const recorded = await act(finding.id, { action: 'record_evidence', details: 'Patched the host', ticket: 'CHG-1' });
    expect(recorded.body.finding.evidence).toEqual([expect.objectContaining({ ticket: 'CHG-1', by: 'admin@example.com' })]);
  });

  it('does the same thing once when the same click arrives twice', async () => {
    const finding = await byOid(5);
    const clientId = '22222222-2222-4222-8222-222222222222';
    const [person] = (await admin.call('GET', '/api/inventory/vulnerabilities/assignees')).body.filter((entry: { name: string }) => entry.name === 'operator');
    await act(finding.id, { action: 'assign', userId: person.id, clientId });
    const second = await act(finding.id, { action: 'assign', userId: person.id, clientId });
    expect(second.body.events).toHaveLength(2);
  });
});

describe('accepting a risk', () => {
  const request = (id: string, days = 30, client: Client = operator) => act(id, {
    action: 'request_risk', justification: 'The host is isolated until the replacement', controls: 'Firewall rule blocks the port', expiresAt: new Date(Date.now() + days * 86_400_000).toISOString(),
  }, client);

  it('needs a future date inside the longest term, and a second person to approve', async () => {
    const finding = await byOid(5);
    expect((await request(finding.id, -1)).body).toMatchObject({ error: 'risk_expiry_invalid' });
    expect((await request(finding.id, 4000)).status).toBe(400);
    const asked = await request(finding.id);
    expect(asked.body.finding).toMatchObject({ status: expect.any(String), risk: { status: 'pending', requestedBy: 'operator@example.com' } });
    expect((await request(finding.id)).body).toMatchObject({ error: 'risk_already_pending' });
    expect((await operator.call('POST', `/api/inventory/vulnerabilities/findings/${finding.id}/risk/approve`, {})).status).toBe(403);
    const approved = await admin.call('POST', `/api/inventory/vulnerabilities/findings/${finding.id}/risk/approve`, {});
    expect(approved.body.finding).toMatchObject({ status: 'RISK_ACCEPTED', risk: { status: 'approved', approvedBy: 'admin@example.com' }, sla: { state: 'paused' } });
    expect((await admin.call('POST', `/api/inventory/vulnerabilities/findings/${finding.id}/risk/approve`, {})).body).toMatchObject({ error: 'no_pending_risk' });
  });

  it('never lets the person who asked decide, and a rejection needs a reason', async () => {
    const finding = await byOid(2);
    await request(finding.id, 30, admin);
    expect((await admin.call('POST', `/api/inventory/vulnerabilities/findings/${finding.id}/risk/approve`, {})).body).toMatchObject({ error: 'own_request' });
    expect((await admin.call('POST', `/api/inventory/vulnerabilities/findings/${finding.id}/risk/reject`, {})).body).toMatchObject({ error: 'reason_required' });
  });

  it('keeps an accepted finding accepted while it is absent, and reopens it when the term ends', async () => {
    const finding = await byOid(5);
    await load(report({ end: '2027-01-19T10:00:00Z', hosts: ['10.0.0.9', '10.9.9.9'], results: [] }));
    expect(await byOid(5)).toMatchObject({ status: 'RISK_ACCEPTED' });
    await sql("update inventory_findings set risk = jsonb_set(risk, '{expiresAt}', to_jsonb(now() - interval '1 day')) where id = $1", [finding.id]);
    expect((await byOid(5)).sla.state).not.toBe('paused');
    const [org] = await database.db.select().from(organizations);
    expect(await expireRisks(database.db, org!.id)).toBe(1);
    expect(await byOid(5)).toMatchObject({ status: 'OPEN', risk: null });
    expect(await expireRisks(database.db, org!.id)).toBe(0);
  });
});

describe('due dates', () => {
  it('counts the days from the first sighting and shows what is late', async () => {
    const fresh = await byOid(2);
    expect(fresh.sla.state).toBe('on_track');
    await sql("update inventory_findings set clock_start = now() - interval '200 days' where id = $1", [fresh.id]);
    const finding = await byOid(2);
    expect(finding.sla.state).toBe('overdue');
    expect((await findings('?sla=overdue')).items.map((item: { id: string }) => item.id)).toContain(finding.id);
    expect((await findings('?bucket=critical')).items.every((item: { bucket: string }) => item.bucket === 'critical')).toBe(true);
    expect((await findings('?assignee=none')).items.every((item: { assigneeId: string | null }) => item.assigneeId === null)).toBe(true);
  });
});

describe('coverage', () => {
  const coverage = async (query = '') => (await admin.call('GET', `/api/inventory/vulnerabilities/coverage${query}`)).body;
  const named = (view: { items: { name: string }[] }, name: string) => view.items.find((item) => item.name === name) as Record<string, unknown> & { reportHost: string; action: string };
  const taskIds = (list: { taskId: string }[]) => list.map((entry) => entry.taskId).sort();

  it('says which devices the newest reports of the month looked at, and which nobody scanned', () => on('2027-01-20T12:00:00Z', async () => {
    const view = await coverage();
    expect(view).toMatchObject({ month: '2027-01', reports: 2, leftOut: [] });
    expect(named(view, 'SRV-2').state).toBe('not_scanned');
    expect(named(view, 'LPT-1').state).toBe('not_scanned');
    expect(named(view, 'SRV-1')).toMatchObject({ state: 'findings', scannedThisMonth: true });
    expect(view.unmatched).toEqual([expect.objectContaining({ ip: '10.9.9.9' })]);
    expect((await coverage('?state=not_scanned')).items.map((item: { name: string }) => item.name)).toEqual(['LPT-1', 'SRV-2']);
    expect((await viewer.call('GET', '/api/inventory/vulnerabilities/coverage')).status).toBe(403);
  }));

  it('does not call a device unscanned when a report left its host list incomplete', async () => {
    await load(report({ task: 'task-3', end: '2027-01-26T10:00:00Z', hosts: ['10.0.0.9'], expected: 2 }));
    await on('2027-01-27T12:00:00Z', async () => {
      const view = await coverage();
      expect(named(view, 'SRV-2').state).toBe('unknown');
      expect(taskIds(view.scanners)).toEqual(['task-1', 'task-2', 'task-3']);
      // task-3 listed 1 host of the 2 it expected: its report is not to be trusted.
      expect(view.scanners.find((scanner: { taskId: string }) => scanner.taskId === 'task-3').state).toBe('incomplete');
    });
  });

  it('judges how old a scan of the month may be by the kind of device', () => on('2027-01-30T12:00:00Z', async () => {
    expect(named(await coverage(), 'SRV-1').state).toBe('findings');
    const settings = (await admin.call('GET', '/api/inventory/settings')).body;
    const shorter = { ...settings, vulnerabilities: { ...settings.vulnerabilities, evidenceDays: { ...settings.vulnerabilities.evidenceDays, server: 2 } } };
    expect((await admin.call('PUT', '/api/inventory/settings', shorter)).status).toBe(200);
    expect(named(await coverage(), 'SRV-1')).toMatchObject({ state: 'stale', scannedThisMonth: true });
    await admin.call('PUT', '/api/inventory/settings', settings);
  }));

  it('counts nothing from the scans of another month: it says when they were, and never calls a device clean', () => on('2027-02-01T00:30:00Z', async () => {
    const view = await coverage();
    expect(view).toMatchObject({ month: '2027-02', reports: 0, scanners: [], unmatched: [], summary: { clean: 0, findings: 0 }, latestScan: '2027-01-26T10:00:00.000Z' });
    expect(taskIds(view.leftOut)).toEqual(['task-1', 'task-2', 'task-3']);
    expect(named(view, 'SRV-1')).toMatchObject({ state: 'stale', scannedThisMonth: false, scannedAt: '2027-01-26T10:00:00.000Z', activeFindings: 0, scope: 'server', action: 'rescan', task: 'Weekly', activeIn: expect.any(Array), attention: expect.any(Boolean) });
    expect(named(view, 'SRV-1').reportHost).not.toBe('');
    expect(named(view, 'LPT-1')).toMatchObject({ task: '', reportHost: '' });
    expect(named(view, 'LPT-1').action).toMatch(/add_to_scan|fix_address|check_scanner/);

    const month = (await admin.call('GET', '/api/inventory/vulnerabilities/findings')).body;
    expect(month).toMatchObject({ month: '2027-02', total: 0, summary: { open: 0, overdue: 0, unassigned: 0 } });
    expect(month.summary.earlierOpen).toBeGreaterThan(0);
    const earlier = (await admin.call('GET', '/api/inventory/vulnerabilities/findings?period=earlier')).body;
    expect(earlier.total).toBe(month.summary.earlierOpen);

    const executive = (await admin.call('GET', '/api/inventory/vulnerabilities/summary')).body;
    expect(executive.summary).toMatchObject({ coverage: 0, openCriticalHigh: 0 });
    expect(executive.classes.every((entry: { state: string }) => entry.state !== 'healthy')).toBe(true);
    expect(executive.observations.map((entry: { code: string }) => entry.code)).toEqual(expect.arrayContaining(['no_scans', 'earlier_open']));
    const mail = (await admin.call('POST', '/api/inventory/report-runs/email-preview')).body as { body: string };
    expect(mail.body).toContain('No Greenbone scan has ended this month yet');
  }));

  it('takes the coverage as of the date of the report, so one loaded late does not count with today', async () => {
    const point = async (task: string) => (await sql<{ at: Date; covered: number }>('select s.at, s.covered from inventory_coverage_snapshots s join inventory_scan_reports r on r.id = s.report_id where r.task_id = $1 order by s.at desc limit 1', [task]))[0]!;
    await load(report({ task: 'task-late', end: '2026-06-10T10:00:00Z', hosts: ['10.0.0.9'] }));
    // In June only this report existed, whatever was scanned afterwards.
    expect(await point('task-late')).toMatchObject({ at: new Date('2026-06-10T10:00:00Z'), covered: 1 });
    await sql("delete from inventory_scan_reports where task_id = 'task-late'");
  });
});

describe('coverage over time', () => {
  it('writes one snapshot per loaded report and reads them back over a range', async () => {
    const rows = await sql<{ n: string }>('select count(*) as n from inventory_coverage_snapshots');
    expect(Number(rows[0]!.n)).toBeGreaterThan(0);
    const trend = (await admin.call('GET', '/api/inventory/vulnerabilities/coverage-trend?days=9999')).body;
    expect(trend.days).toBe(400);
    expect(Array.isArray(trend.points)).toBe(true);
    const short = (await admin.call('GET', '/api/inventory/vulnerabilities/coverage-trend?days=7')).body;
    expect(short.days).toBe(7);
    expect((await viewer.call('GET', '/api/inventory/vulnerabilities/coverage-trend')).status).toBe(403);
  });
});

describe('the executive reading', () => {
  it('summarises coverage, findings and each kind of device, and gives the analysis as CSV', async () => {
    const view = (await admin.call('GET', '/api/inventory/vulnerabilities/summary')).body;
    expect(view.summary).toHaveProperty('coverage');
    expect(Array.isArray(view.classes)).toBe(true);
    expect(view.classes.every((entry: { state: string }) => ['healthy', 'attention', 'critical'].includes(entry.state))).toBe(true);
    const csv = await admin.download('/api/inventory/vulnerabilities/analysis.csv');
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(Buffer.from(csv.content as unknown as ArrayBuffer).toString('utf8')).toContain('Scan coverage (%)');
    expect((await viewer.call('GET', '/api/inventory/vulnerabilities/summary')).status).toBe(403);
    expect((await viewer.download('/api/inventory/vulnerabilities/analysis.csv')).status).toBe(403);
  });
});

describe('keeping the evidence honest', () => {
  const one = (end: string, oid: number, severity: number, qod = 80, hosts = ['10.0.0.10']) => report({
    task: 'task-9', end, hosts, results: severity ? [{ id: uuid(), host: '10.0.0.10', oid: hexOid(oid), severity, qod }] : [],
  });
  const state = async (oid: number) => (await byOid(oid, '?status=')) ?? (await byOid(oid, '?status=PENDING_VALIDATION')) ?? (await byOid(oid, '?status=REMEDIATED')) ?? (await byOid(oid, '?status=EXCLUDED_BY_POLICY'));

  it('sets a finding aside when a weak result shows it no longer meets the rules, and clean reports then leave it there', async () => {
    await load(one('2027-02-01T10:00:00Z', 20, 5));
    await load(one('2027-02-08T10:00:00Z', 20, 0));
    expect((await state(20)).status).toBe('PENDING_VALIDATION');
    await load(one('2027-02-15T10:00:00Z', 20, 5, 40));
    expect((await state(20)).status).toBe('EXCLUDED_BY_POLICY');
    await load(one('2027-02-22T10:00:00Z', 20, 0));
    await load(one('2027-03-01T10:00:00Z', 20, 0));
    expect((await state(20)).status).toBe('EXCLUDED_BY_POLICY');
  });

  it('records a change of severity in the history', async () => {
    await load(one('2027-03-08T10:00:00Z', 21, 5));
    await load(one('2027-03-15T10:00:00Z', 21, 9.5));
    const finding = await byOid(21);
    expect(finding.bucket).toBe('critical');
    const detail = (await admin.call('GET', `/api/inventory/vulnerabilities/findings/${finding.id}`)).body;
    expect(detail.events.map((event: { rule: string }) => event.rule)).toContain('FINDING_SEVERITY_CHANGED');
  });

  it('does not close a finding with a scan of whoever holds its old address now', async () => {
    await load(one('2027-03-22T10:00:00Z', 22, 5));
    for (const end of ['2027-03-29T10:00:00Z', '2027-04-05T10:00:00Z', '2027-04-12T10:00:00Z']) await load(one(end, 22, 0, 80, ['10.0.0.10|srv-1.example.test']));
    expect((await byOid(22)).status).toBe('OPEN');
  });

  it('gives back the accepted time too when a clean report arrives before the daily task', async () => {
    await load(one('2027-05-10T10:00:00Z', 50, 5));
    const finding = await byOid(50);
    await act(finding.id, { action: 'request_risk', justification: 'Isolated until the replacement', controls: 'Firewall rule blocks it', expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString() }, operator);
    await admin.call('POST', `/api/inventory/vulnerabilities/findings/${finding.id}/risk/approve`, {});
    await sql("update inventory_findings set clock_start = now() - interval '20 days', risk = jsonb_set(jsonb_set(risk, '{approvedAt}', to_jsonb(now() - interval '10 days')), '{expiresAt}', to_jsonb(now() - interval '1 day')) where id = $1", [finding.id]);
    await load(one('2027-05-17T10:00:00Z', 50, 0));
    const [row] = await sql<{ days: number; status: string }>("select extract(epoch from (now() - clock_start)) / 86400 as days, status from inventory_findings where id = $1", [finding.id]);
    expect(row!.status).toBe('PENDING_VALIDATION');
    expect(Number(row!.days)).toBeGreaterThan(10.9);
    expect(Number(row!.days)).toBeLessThan(11.1);
  });

  it('lets a device that joins the inventory adopt the findings recorded under its address', async () => {
    await load(report({ task: 'task-11', end: '2027-06-01T10:00:00Z', hosts: ['10.88.8.8|newbox.example.test'], results: [{ id: uuid(), host: '10.88.8.8', hostname: 'newbox.example.test', oid: hexOid(60), severity: 5 }] }));
    const first = await byOid(60);
    expect(first.assetKey).toBe('ip:10.88.8.8');
    const ad = 'Name,DNS Host Name,Operating System,IPv4 Address\nNEWBOX,newbox.example.test,Windows Server 2022,10.88.8.8\nLPT-1,lpt-1.example.test,Windows 11 Pro,10.0.0.1\nSRV-1,srv-1.example.test,Windows Server 2022,10.0.0.9\nSRV-2,srv-2.example.test,Windows Server 2022,10.0.0.10\n';
    await admin.upload('/api/inventory/snapshots?source=ad', 'ad2.csv', Buffer.from(ad, 'utf8'));
    await load(report({ task: 'task-11', end: '2027-06-08T10:00:00Z', hosts: ['10.88.8.8|newbox.example.test'], results: [{ id: uuid(), host: '10.88.8.8', hostname: 'newbox.example.test', oid: hexOid(60), severity: 5 }] }));
    const after = await findings('?q=newbox');
    expect(after.items).toHaveLength(1);
    expect(after.items[0]).toMatchObject({ id: first.id, assetKey: 'NEWBOX', inInventory: true });
  });

  it('closes nothing from a report that holds fewer results than it counted', async () => {
    await load(one('2027-07-01T10:00:00Z', 70, 5));
    await load(report({ task: 'task-9', end: '2027-07-08T10:00:00Z', hosts: ['10.0.0.10'], results: [], resultCount: 40 }));
    await load(report({ task: 'task-9', end: '2027-07-15T10:00:00Z', hosts: ['10.0.0.10'], results: [], resultCount: 40 }));
    expect((await byOid(70)).status).toBe('OPEN');
  });

  it('will not approve a request whose date has passed', async () => {
    await load(one('2027-08-01T10:00:00Z', 80, 5));
    const finding = await byOid(80);
    await act(finding.id, { action: 'request_risk', justification: 'Isolated until the replacement', controls: 'Firewall rule blocks it', expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString() }, operator);
    await sql("update inventory_findings set risk = jsonb_set(risk, '{expiresAt}', to_jsonb(now() - interval '1 day')) where id = $1", [finding.id]);
    expect((await admin.call('POST', `/api/inventory/vulnerabilities/findings/${finding.id}/risk/approve`, {})).body).toMatchObject({ error: 'risk_request_expired' });
    expect((await admin.call('POST', `/api/inventory/vulnerabilities/findings/${finding.id}/risk/reject`, { reason: 'Too late' })).body.finding.risk).toBeNull();
  });

  it('gives a result the device its host is named after when the result carries no name', async () => {
    await load(report({ task: 'task-10', end: '2027-05-03T10:00:00Z', hosts: ['10.77.7.7|srv-1.example.test'], results: [{ id: uuid(), host: '10.77.7.7', oid: hexOid(40), severity: 5 }] }));
    expect(await byOid(40)).toMatchObject({ assetKey: 'SRV-1', inInventory: true });
  });

  it('gives back the time a risk was accepted when it ends', async () => {
    await load(one('2027-04-19T10:00:00Z', 30, 5));
    const finding = await byOid(30);
    await act(finding.id, { action: 'request_risk', justification: 'Isolated until the replacement', controls: 'Firewall rule blocks it', expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString() }, operator);
    await admin.call('POST', `/api/inventory/vulnerabilities/findings/${finding.id}/risk/approve`, {});
    await sql("update inventory_findings set clock_start = now() - interval '20 days', risk = jsonb_set(jsonb_set(risk, '{approvedAt}', to_jsonb(now() - interval '10 days')), '{expiresAt}', to_jsonb(now() - interval '1 day')) where id = $1", [finding.id]);
    const [org] = await database.db.select().from(organizations);
    expect(await expireRisks(database.db, org!.id)).toBe(1);
    const [row] = await sql<{ days: number }>("select extract(epoch from (now() - clock_start)) / 86400 as days from inventory_findings where id = $1", [finding.id]);
    expect(Number(row!.days)).toBeGreaterThan(10.9);
    expect(Number(row!.days)).toBeLessThan(11.1);
  });
});

describe('a device whose name is now spelled differently', () => {
  it('keeps its findings, owner and history instead of starting new ones', async () => {
    const devices = (name: string) => admin.upload('/api/inventory/snapshots?source=ad', 'ad.csv', Buffer.from(`Name,Operating System,IPv4 Address\n${name},Windows 11 Pro,10.0.0.30\n`, 'utf8'));
    const scan = (end: string) => load(report({ task: 'task-desk', end, hosts: ['10.0.0.30'], results: [{ id: uuid(), host: '10.0.0.30', oid: hexOid(900), severity: 9 }] }));
    await devices('DESK-30');
    await scan('2027-03-01T10:00:00Z');
    const before = await byOid(900);
    // "DESK 30" used to be joined as DESK-30 and is DESK30 now.
    await devices('DESK 30');
    expect((await scan('2027-03-02T10:00:00Z')).body.outcome).toMatchObject({ created: 0, seenAgain: 1 });
    expect(await byOid(900)).toMatchObject({ id: before.id, assetKey: 'DESK30', firstSeen: before.firstSeen });
  });
});

describe('two old spellings that could be one device', () => {
  it('leaves both alone instead of moving or closing them while the weakness is still there', async () => {
    const devices = (rows: string) => admin.upload('/api/inventory/snapshots?source=ad', 'ad.csv', Buffer.from(`Name,Operating System,IPv4 Address\n${rows}`, 'utf8'));
    const scan = (end: string, ips: string[]) => load(report({ task: 'task-two', end, hosts: ips, results: ips.map((ip) => ({ id: uuid(), host: ip, oid: hexOid(901), severity: 9 })) }));
    await devices('Q-R-31,Windows 11 Pro,10.0.0.31\nQR-31,Windows 11 Pro,10.0.0.32\n');
    await scan('2027-04-01T10:00:00Z', ['10.0.0.31', '10.0.0.32']);
    await devices('QR31,Windows 11 Pro,10.0.0.31\n');
    expect((await scan('2027-04-02T10:00:00Z', ['10.0.0.31'])).body.outcome).toMatchObject({ created: 1, pendingValidation: 0, remediated: 0 });
    const rows = (await findings()).items.filter((item: { oid: string }) => item.oid === hexOid(901));
    const states = async () => (await findings()).items.filter((item: { oid: string }) => item.oid === hexOid(901)).map((item: { assetKey: string; status: string }) => `${item.assetKey} ${item.status}`).sort();
    expect(rows.length).toBe(3);
    expect(await states()).toEqual(['Q-R-31 OPEN', 'QR-31 OPEN', 'QR31 OPEN']);
    // A clean report puts them in doubt; seeing the weakness again takes the doubt away, for the old ones too.
    await admin.call('PUT', '/api/inventory/settings', { ...(await admin.call('GET', '/api/inventory/settings')).body, vulnerabilities: { ...(await admin.call('GET', '/api/inventory/settings')).body.vulnerabilities, confirmations: 2 } });
    const clean = (end: string) => load(report({ task: 'task-two', end, hosts: ['10.0.0.31'] }));
    await clean('2027-04-03T10:00:00Z');
    await scan('2027-04-04T10:00:00Z', ['10.0.0.31']);
    await clean('2027-04-05T10:00:00Z');
    expect((await states()).filter((state: string) => state.endsWith('REMEDIATED'))).toEqual([]);
  });
});

describe('settings', () => {
  it('carries the rules of this module and refuses nonsense', async () => {
    const current = (await admin.call('GET', '/api/inventory/settings')).body;
    expect(current.vulnerabilities).toMatchObject({ minQod: 70, confirmations: 2, slaDays: { critical: 7, high: 30, medium: 90, low: 180 } });
    expect((await admin.call('PUT', '/api/inventory/settings', { ...current, vulnerabilities: { ...current.vulnerabilities, minQod: 101 } })).status).toBe(400);
    const saved = await admin.call('PUT', '/api/inventory/settings', { ...current, vulnerabilities: { ...current.vulnerabilities, confirmations: 1 } });
    expect(saved.status).toBe(200);
    expect((await admin.call('GET', '/api/inventory/settings')).body.vulnerabilities.confirmations).toBe(1);
  });
});

describe('rules for devices the scanner did not cover', () => {
  const base = '/api/inventory/vulnerabilities/exception-policy';
  const read = async () => (await admin.call('GET', base)).body;

  it('counts the devices by how they were not covered, and starts with the defaults', async () => {
    const view = await read();
    const coverage = (await admin.call('GET', '/api/inventory/vulnerabilities/coverage?pageSize=200')).body.items as { state: string }[];
    expect(view.policy.policyVersion).toBe(1);
    expect(view.counts.STALE).toBe(coverage.filter((row) => row.state === 'stale').length);
    expect(view.counts.NO_REPORT_HOST_EVIDENCE).toBe(coverage.filter((row) => row.state === 'not_scanned').length);
    expect(view.counts.SCAN_INCOMPLETE).toBe(coverage.filter((row) => row.state === 'unknown').length);
    expect(view.capabilities.categories).toHaveLength(4);
    expect((await viewer.call('GET', base)).status).toBe(403);
  });

  it('refuses a rule that asks for a note nobody could write, and raises the version only when the report would change', async () => {
    const { policy } = await read();
    const bad = { ...policy, categories: { ...policy.categories, STALE: { ...policy.categories.STALE, generationBehavior: 'require_meaningful_note', requiredNotesMode: 'required', noteScope: 'disabled' } } };
    expect((await admin.call('PUT', base, bad)).status).toBe(400);
    expect((await operator.call('PUT', base, policy)).status).toBe(403);
    expect((await admin.call('PUT', base, policy)).body.policyVersion).toBe(1);
    const changed = { ...policy, categories: { ...policy.categories, NO_REPORT_HOST_EVIDENCE: { ...policy.categories.NO_REPORT_HOST_EVIDENCE, generationBehavior: 'informational' } } };
    expect((await admin.call('PUT', base, changed)).body.policyVersion).toBe(2);
    expect((await admin.call('POST', `${base}/quick/reset`)).body.policyVersion).toBe(3);
    expect((await admin.call('POST', `${base}/quick/nonsense`)).status).toBe(400);
    expect((await read()).policy.categories.NO_REPORT_HOST_EVIDENCE.generationBehavior).toBe('warn');
    expect((await read()).hasPrevious).toBe(true);
    const before = (await read()).policy.categories.NO_REPORT_HOST_EVIDENCE.generationBehavior;
    await admin.call('PUT', base, { ...policy, categories: { ...policy.categories, NO_REPORT_HOST_EVIDENCE: { ...policy.categories.NO_REPORT_HOST_EVIDENCE, generationBehavior: 'no_action' } } });
    expect((await admin.call('POST', `${base}/restore-previous`)).body.categories.NO_REPORT_HOST_EVIDENCE.generationBehavior).toBe(before);
    expect((await operator.call('POST', `${base}/restore-previous`)).status).toBe(403);
  });

  it('keeps the rules when the general settings are saved again', async () => {
    const settings = (await admin.call('GET', '/api/inventory/settings')).body;
    await admin.call('POST', `${base}/quick/hide_summary`);
    const version = (await read()).policy.policyVersion;
    await admin.call('PUT', '/api/inventory/settings', settings);
    expect((await read()).policy).toMatchObject({ policyVersion: version, categories: { STALE: { showInSummary: false } } });
    await admin.call('POST', `${base}/quick/reset`);
  });

  it('holds the report back until the devices that need a meaningful note have one, and asks for a yes when it only warns', async () => {
    await sql("update inventory_scan_reports set scan_end = scan_end - interval '400 days'");
    const general = (await admin.call('GET', '/api/inventory/settings')).body;
    await admin.call('PUT', '/api/inventory/settings', { ...general, notes: { ...general.notes, requireBeforeReport: false } });
    const { policy } = await read();
    const strict = { ...policy, categories: { ...policy.categories, STALE: { ...policy.categories.STALE, generationBehavior: 'require_meaningful_note', requiredNotesMode: 'required', noteScope: 'individual_assets' } } };
    expect((await admin.call('PUT', base, strict)).status).toBe(200);
    const notes = (await admin.call('GET', `${base}/notes`)).body;
    const stale = notes.items.filter((item: { category: string }) => item.category === 'STALE');
    expect(stale.length).toBeGreaterThan(0);
    expect(notes.check.allowed).toBe(false);
    const held = await admin.call('GET', '/api/inventory/export.xlsx');
    expect(held.status).toBe(409);
    expect(held.body.error).toBe('coverage_notes_required');
    expect((await admin.call('PUT', `${base}/notes`, { entries: [{ key: stale[0].key, note: 'n/a' }] })).status).toBe(400);
    expect((await admin.call('PUT', `${base}/notes`, { entries: [{ key: 'COV|STALE|nobody', note: 'A reason that explains it' }] })).status).toBe(400);
    expect((await viewer.call('PUT', `${base}/notes`, { entries: [{ key: stale[0].key, note: 'A reason that explains it' }] })).status).toBe(403);
    const entries = stale.map((item: { key: string }) => ({ key: item.key, note: 'Scanner credentials expired; rescan booked for next week' }));
    expect((await admin.call('PUT', `${base}/notes`, { entries })).status).toBe(200);
    expect((await admin.call('GET', `${base}/notes`)).body.check.allowed).toBe(true);
    expect((await admin.download('/api/inventory/export.xlsx')).status).toBe(200);
    expect((await admin.call('PUT', base, { ...policy, categories: { ...policy.categories, STALE: { ...policy.categories.STALE, generationBehavior: 'warn' } } })).status).toBe(200);
    const warned = await admin.call('GET', '/api/inventory/export.xlsx');
    expect(warned.status).toBe(409);
    expect(warned.body.error).toBe('confirmation_required');
    expect((await admin.download('/api/inventory/export.xlsx?confirm=1')).status).toBe(200);
    await admin.call('POST', `${base}/quick/reset`);
    await admin.call('PUT', `${base}/notes`, { entries: entries.map((entry: { key: string }) => ({ key: entry.key, note: '' })) });
  });
});

describe('reports with their duration and severity, and devices that keep coming back', () => {
  it('lists how long each scan took and how many results it gave of each severity', async () => {
    await load(report({ task: 'task-dur', end: '2027-02-01T03:00:00Z', hosts: ['10.0.0.1'], results: [
      { id: 'a', host: '10.0.0.1', oid: 901, severity: 9.8 }, { id: 'b', host: '10.0.0.1', oid: 902, severity: 5 }, { id: 'c', host: '10.0.0.1', oid: 903, severity: 0 },
    ] }));
    const reports = (await admin.call('GET', '/api/inventory/vulnerabilities/reports')).body as { taskId: string; durationSeconds: number | null; severity: Record<string, number>; resultCount: number }[];
    const mine = reports.find((entry) => entry.taskId === 'task-dur')!;
    expect(mine.durationSeconds).toBe(62 * 86400 + 2 * 3600);
    expect(mine.severity).toEqual({ critical: 1, high: 0, medium: 1, low: 0, log: 1 });
  });

  it('finds the devices uncovered the same way in three or more reports, and how often each scanner could be trusted', async () => {
    const [org] = await sql<{ id: string }>('select id from organizations limit 1');
    await sql('delete from inventory_coverage_snapshots');
    for (let day = 0; day < 4; day += 1) {
      const uncovered = [{ key: 'SRV-9', name: 'SRV-9', category: 'NO_REPORT_HOST_EVIDENCE' }, ...(day < 2 ? [{ key: 'LPT-9', name: 'LPT-9', category: 'STALE' }] : [])];
      await sql("insert into inventory_coverage_snapshots (org_id, at, total, covered, by_scope, uncovered, health) values ($1, now() - ($2 || ' days')::interval, 10, 8, '{}', $3, $4)", [org!.id, String(3 - day), JSON.stringify(uncovered), JSON.stringify({ server: day === 3 ? 'incomplete' : 'healthy' })]);
    }
    const rows = (await admin.call('GET', '/api/inventory/vulnerabilities/recurring-exceptions?days=30')).body as { name: string; count: number; stillUncovered: boolean }[];
    expect(rows).toEqual([expect.objectContaining({ name: 'SRV-9', count: 4, stillUncovered: true })]);
    const history = (await admin.call('GET', '/api/inventory/vulnerabilities/scanner-history?days=30')).body;
    expect(history.scopes).toEqual([{ scope: 'server', snapshots: 4, healthy: 3, degraded: 0, incomplete: 1, unknown: 0 }]);
    expect((await viewer.call('GET', '/api/inventory/vulnerabilities/recurring-exceptions')).status).toBe(403);
  });
});

describe('findings the rules no longer record', () => {
  const result = (qod: number) => ({ id: 'q', host: '10.0.0.1', oid: hexOid(950), severity: 8, qod });

  it('sets a followed finding aside when its quality of detection falls below the minimum, and brings it back as it was', async () => {
    await load(report({ task: 'task-q', end: '2027-03-01T00:00:00Z', hosts: ['10.0.0.1'], results: [result(90)] }));
    const first = await byOid(950);
    expect(first.status).toBe('OPEN');
    const [person] = (await admin.call('GET', '/api/inventory/vulnerabilities/assignees')).body.filter((entry: { name: string }) => entry.name === 'operator');
    await act(first.id, { action: 'assign', userId: person.id });
    expect((await act(first.id, { action: 'start_remediation' })).body.finding.status).toBe('IN_REMEDIATION');
    const working = await byOid(950);
    const weak = (await load(report({ task: 'task-q', end: '2027-03-02T00:00:00Z', hosts: ['10.0.0.1'], results: [result(40)] }))).body;
    expect(weak.outcome).toMatchObject({ excluded: 1 });
    expect((await byOid(950, '?status=EXCLUDED_BY_POLICY')).status).toBe('EXCLUDED_BY_POLICY');
    expect((await findings()).items.map((item: { id: string }) => item.id)).not.toContain(first.id);
    expect((await findings('?status=EXCLUDED_BY_POLICY')).items.map((item: { id: string }) => item.id)).toContain(first.id);
    await load(report({ task: 'task-q', end: '2027-03-03T00:00:00Z', hosts: ['10.0.0.1'], results: [] }));
    expect((await byOid(950, '?status=EXCLUDED_BY_POLICY')).status).toBe('EXCLUDED_BY_POLICY');
    await load(report({ task: 'task-q', end: '2027-03-04T00:00:00Z', hosts: ['10.0.0.1'], results: [result(90)] }));
    expect((await byOid(950)).status).toBe(working.status);
  });
});

describe('the coverage by kind of device, why a device stands where it does, and moving the classification rules', () => {
  const coverage = async (query = '') => (await admin.call('GET', `/api/inventory/vulnerabilities/coverage${query}`)).body;

  it('filters by kind of device, scanner health and whether the device needs a look', async () => {
    const all = await coverage();
    const scope = all.items[0].scope as string;
    const mine = await coverage(`?scope=${scope}`);
    expect(mine.items.length).toBeGreaterThan(0);
    expect(mine.items.every((row: { scope: string }) => row.scope === scope)).toBe(true);
    expect((await coverage('?scope=nowhere')).total).toBe(0);
    expect(all.byScope.reduce((sum: number, row: { devices: number }) => sum + row.devices, 0)).toBe(all.total);
    expect(all.byScope.every((row: { scanned: number; devices: number }) => row.scanned <= row.devices)).toBe(true);
    expect(typeof all.latestScan === 'string' || all.latestScan === null).toBe(true);
    expect(all.items.every((row: { candidates: unknown }) => Array.isArray(row.candidates))).toBe(true);
    const healths = new Set((await coverage('?health=incomplete')).items.map((row: { scope: string }) => row.scope));
    for (const scope of healths) expect(all.scanners.filter((scanner: { scope: string }) => scanner.scope === scope).some((scanner: { state: string }) => scanner.state === 'incomplete')).toBe(true);
    expect((await coverage('?attention=1')).items.every((row: { attention: boolean }) => row.attention)).toBe(true);
    expect((await coverage('?q=weekly')).items.every((row: { task: string }) => row.task.toLowerCase().includes('weekly'))).toBe(true);
  });

  it('says why a device stands where it does, and refuses a device that is not listed', async () => {
    const [row] = (await coverage()).items;
    const why = (await admin.call('GET', `/api/inventory/vulnerabilities/coverage/device?key=${encodeURIComponent(row.key)}`)).body;
    expect(why).toMatchObject({ row: { key: row.key }, evidenceDays: expect.any(Number), findings: expect.any(Array), tasks: expect.any(Array) });
    expect((await admin.call('GET', '/api/inventory/vulnerabilities/coverage/device?key=nobody')).status).toBe(404);
    expect((await viewer.call('GET', `/api/inventory/vulnerabilities/coverage/device?key=${encodeURIComponent(row.key)}`)).status).toBe(403);
  });

  it('saves the classification rules to a file and loads them back, refusing a file that does not fit', async () => {
    const file = (await admin.call('GET', '/api/inventory/settings/classification.json')).body;
    expect(file).toMatchObject({ schema: 1, hostnamePatterns: expect.any(Object), expectations: expect.any(Object) });
    const changed = { ...file, hostnamePatterns: { ...file.hostnamePatterns, server: ['^NEW-'] } };
    expect((await admin.call('POST', '/api/inventory/settings/classification/import', changed)).status).toBe(200);
    expect((await admin.call('GET', '/api/inventory/settings')).body.hostnamePatterns.server).toEqual(['^NEW-']);
    expect((await admin.call('POST', '/api/inventory/settings/classification/import', { ...file, schema: 2 })).status).toBe(400);
    expect((await admin.call('POST', '/api/inventory/settings/classification/import', { ...file, hostnamePatterns: { ...file.hostnamePatterns, pos: ['('] } })).status).toBe(400);
    expect((await operator.call('GET', '/api/inventory/settings/classification.json')).status).toBe(403);
    expect((await admin.call('POST', '/api/inventory/settings/classification/import', file)).status).toBe(200);
  });
});

describe('pinning a scan task to a kind of device', () => {
  it('uses the kind that was set instead of guessing from its hosts, and refuses an unknown kind', async () => {
    const current = (await admin.call('GET', '/api/inventory/settings')).body;
    const put = (taskScopes: object) => admin.call('PUT', '/api/inventory/settings', { ...current, vulnerabilities: { ...current.vulnerabilities, taskScopes } });
    // A task that was not scanned this month can be told its kind too.
    const tasks = async () => { const view = (await admin.call('GET', '/api/inventory/vulnerabilities/coverage')).body; return [...view.scanners, ...view.leftOut] as { taskId: string; scope: string }[]; };
    const [task] = await tasks();
    const other = task!.scope === 'pos' ? 'network' : 'pos';
    expect((await put({ [task!.taskId]: other })).status).toBe(200);
    const after = await tasks();
    expect(after.find((row) => row.taskId === task!.taskId)!.scope).toBe(other);
    expect((await put({ [task!.taskId]: 'moon' })).status).toBe(400);
    expect((await put({})).status).toBe(200);
    expect((await tasks()).find((row) => row.taskId === task!.taskId)!.scope).toBe(task!.scope);
  });
});

describe('judging one device as another kind', () => {
  it('needs a reason, changes the age limit it is judged by, can be cleared, and is only for managers', async () => {
    const [row] = (await admin.call('GET', '/api/inventory/vulnerabilities/coverage')).body.items as { key: string; scope: string }[];
    const other = row!.scope === 'pos' ? 'network' : 'pos';
    const pin = (body: object) => admin.call('PUT', '/api/inventory/vulnerabilities/coverage/device/scope', { key: row!.key, ...body });
    const device = async () => (await admin.call('GET', `/api/inventory/vulnerabilities/coverage/device?key=${encodeURIComponent(row!.key)}`)).body;
    expect((await pin({ scope: other })).status).toBe(400);
    expect((await pin({ scope: other, reason: 'It is a till' })).status).toBe(200);
    const pinned = await device();
    expect(pinned.row.scope).toBe(other);
    expect(pinned.pin).toEqual({ scope: other, reason: 'It is a till' });
    expect((await admin.call('PUT', '/api/inventory/vulnerabilities/coverage/device/scope', { key: 'nobody', scope: other, reason: 'because' })).status).toBe(404);
    expect((await operator.call('PUT', '/api/inventory/vulnerabilities/coverage/device/scope', { key: row!.key, scope: other, reason: 'because' })).status).toBe(403);
    expect((await pin({ scope: null })).status).toBe(200);
    const cleared = await device();
    expect(cleared.row.scope).toBe(row!.scope);
    expect(cleared.pin).toBeNull();
  });
});
