import { candidatesFor } from '../src/coverage-candidates.js';
import { excludeInfrastructure, groupState, requireAllManaged, setGroup } from '../src/matrix-groups.js';
import { exportWarnings } from '../src/export-warnings.js';
import { DEFAULT_EXPECTATIONS } from '../src/model.js';
import { matchesCombination } from '../src/note-filter.js';
import { isClosed, scannerTransition, userTransition } from '../src/lifecycle.js';
import { describe, expect, it } from 'vitest';
import { activityOf } from '../src/coverage.js';
import type { Asset } from '../src/model.js';
import { placeholderReason } from '../src/note-quality.js';
import { actionFor, healthOf, median, scopeOf } from '../src/scanner-health.js';
import { coverageSheet, exceptionsSheet } from '../src/coverage-sheets.js';
import type { Analytics } from '../src/analytics.js';
import { analysisCsv, classHealth, executiveSummary, observations } from '../src/insights.js';
import { categoryOf, DEFAULT_EXCEPTION_POLICY, effective, exceptionPolicySchema, materialOf, preflight, quickAction } from '../src/exception-policy.js';
import { letterMail } from '@platform/contracts';
import { reportLetter } from '../src/report-mail.js';
import { matchHost } from '../src/reconcile.js';
import { monthlyName } from '../src/report-name.js';
import { scanMonthOf } from '../src/scan-month.js';
import { detectSource } from '../src/source-detector.js';
import { suggestNote } from '../src/suggest-note.js';
import { traceOf } from '../src/trace.js';

describe('source detection', () => {
  it('knows a source by its columns and gives the file name a small say', () => {
    const intune = detectSource(['Device name', 'OS', 'OS version', 'Primary user UPN', 'Last check-in', 'Serial number'], 'export.csv');
    expect(intune.best?.source).toBe('intune');
    expect(intune.ambiguous).toBe(false);
    const named = detectSource(['Name', 'Operating System', 'IP address', 'Last active'], 'sophos_endpoints.csv');
    expect(named.best?.source).toBe('sophos');
  });

  it('proposes nothing when nothing looks right, and keeps the other candidates when it does', () => {
    expect(detectSource(['Colour', 'Size'], 'shirts.csv').best).toBeNull();
    // One bare column fits no source well enough to be proposed.
    expect(detectSource(['Device name'], 'devices.csv').best).toBeNull();
    const sophos = detectSource(['Name', 'Operating System', 'IP address', 'Last active'], 'x.csv');
    expect(sophos.candidates.map((entry) => entry.source)).toContain('ad');
    expect(sophos.best?.source).toBe('sophos');
  });
});

describe('a note to start from', () => {
  it('says only what the data shows, and ends where the reason begins', () => {
    const text = suggestNote({ name: 'PC-1', missing: ['intune', 'mdr'], hasIp: false, presence: { ad: { stale: false } }, staleIn: ['ad'], possibleSophos: 'PC-1.' });
    expect(text).toContain('PC-1 is missing from Intune, Sophos or Defender but appears in Active Directory');
    expect(text).toContain('Not seen recently in Active Directory.');
    expect(text).toContain('No valid IP');
    expect(text.endsWith('Reason:')).toBe(true);
    expect(suggestNote({ name: 'x', missing: [], hasIp: true, presence: {}, staleIn: [], possibleSophos: '' })).toBe('');
  });
});

describe('the trace of a device', () => {
  it('tells present, stale, missing and not expected apart', () => {
    const asset = {
      expected: ['ad', 'intune', 'mdr'], matrixKey: 'laptop',
      presence: { ad: { lastSeen: '2026-01-02T00:00:00.000Z', stale: true }, manageEngine: { lastSeen: '2026-01-03T00:00:00.000Z', stale: false }, sophos: { lastSeen: '2026-01-04T00:00:00.000Z', stale: false } },
    } as unknown as Asset;
    const states = Object.fromEntries(traceOf(asset).rows.map((row) => [row.system, row.state]));
    expect(states).toEqual({ ad: 'stale', locationLogic: 'not_expected', manageEngine: 'present_not_expected', intune: 'missing', mdr: 'present' });
  });
});

describe('names and notes that say something', () => {
  it('names the workbook by its month, and falls back to now when the date is not a date', () => {
    expect(monthlyName(new Date('2026-12-17T10:00:00Z'))).toBe('Monthly Inventory - December 2026.xlsx');
    // The evening of the 31st in New York is already January in UTC.
    expect(monthlyName(new Date('2027-01-01T02:00:00Z'), new Date(), 'America/New_York')).toBe('Monthly Inventory - December 2026.xlsx');
    expect(monthlyName('nonsense', new Date('2027-03-02T00:00:00Z'))).toBe('Monthly Inventory - March 2027.xlsx');
  });

  it('refuses a note that is empty, a placeholder, only symbols, too short or the state again', () => {
    expect(placeholderReason('   ')).toBe('empty');
    expect(placeholderReason('N/A')).toBe('placeholder');
    expect(placeholderReason('test.')).toBe('placeholder');
    expect(placeholderReason('Needs Review', 'Needs Review')).toBe('repeats_status');
    expect(placeholderReason('!!! ???')).toBe('symbols');
    expect(placeholderReason('printer')).toBe('too_short');
    expect(placeholderReason('Device is a kiosk managed by the vendor')).toBeNull();
  });
});

describe('scanner health', () => {
  const policy = { dropPercent: 50, dropHosts: 25, history: 5 };
  it('trusts a report of the usual size, doubts a smaller one and rejects one far smaller', () => {
    expect(healthOf(100, true, [100, 110, 90], policy).state).toBe('healthy');
    expect(healthOf(70, true, [100, 100, 100], policy)).toMatchObject({ state: 'degraded', usual: 100 });
    expect(healthOf(40, true, [100, 100, 100], policy).state).toBe('incomplete');
    // Few hosts to begin with: losing half of ten is not a failure of the scanner.
    expect(healthOf(5, true, [10, 10], policy).state).toBe('degraded');
  });

  it('never calls a report healthy without something to compare with, and a report that did not list all its hosts is incomplete', () => {
    expect(healthOf(100, true, [], policy).state).toBe('unknown');
    expect(healthOf(100, false, [100, 100], policy).state).toBe('incomplete');
  });

  it('uses the middle of the last reports, not the oldest', () => {
    expect(median([1, 100, 3])).toBe(3);
    expect(median([2, 4])).toBe(3);
    expect(median([])).toBeNull();
    expect(healthOf(50, true, [100, 100, 100, 10, 10, 10, 10], { ...policy, history: 3 }).state).toBe('incomplete');
  });

  it('tells each kind of device and what to do about it', () => {
    expect(scopeOf('virtual_server')).toBe('server');
    expect(scopeOf('laptop')).toBe('workstation');
    expect(scopeOf('ups_pdu')).toBe('network');
    expect(actionFor('not_scanned', true)).toBe('add_to_scan');
    expect(actionFor('not_scanned', false)).toBe('fix_address');
    expect(actionFor('unknown', true)).toBe('check_scanner');
    expect(actionFor('clean', true)).toBe('none');
  });
});

describe('the month a scan counts in', () => {
  const at = (text: string) => new Date(text);

  it('is the calendar month of the company, not the one of UTC', () => {
    const december = scanMonthOf(at('2026-12-15T12:00:00Z'), 'America/New_York');
    expect(december.month).toBe('2026-12');
    expect(december.scanned(at('2027-01-01T04:59:00Z'))).toBe(true);
    expect(december.scanned(at('2027-01-01T05:00:00Z'))).toBe(false);
    expect(december.scanned(at('2026-12-01T04:59:00Z'))).toBe(false);
    expect(december.scanned(at('2025-12-15T12:00:00Z'))).toBe(false);
  });

  it('counts a finding a scan of the month looked for, however old it is, and no other', () => {
    const scan = (scanEnd: string, taskId = 't1', ip = '10.0.0.1') => ({ taskId, scanEnd: at(scanEnd), hosts: [{ ip, hostname: '', key: `ip:${ip}` }] });
    const december = scanMonthOf(at('2026-12-15T12:00:00Z'), 'UTC', [scan('2026-12-05T00:00:00Z')]);
    const finding = (firstSeen: string, lastReportAt: string) => ({ firstSeen: at(firstSeen), lastReportAt: at(lastReportAt), taskId: 't1', ip: '10.0.0.1', assetKey: 'SRV-1' });
    expect(december.counts(finding('2026-03-01T00:00:00Z', '2026-12-02T00:00:00Z'))).toBe(true);
    expect(december.counts(finding('2026-03-01T00:00:00Z', '2026-11-30T23:59:00Z'))).toBe(false);
    // Seen from January, a December report still has the finding later scans went on seeing, but not one that came after.
    expect(december.counts(finding('2026-12-02T00:00:00Z', '2027-01-09T00:00:00Z'))).toBe(true);
    expect(december.counts(finding('2027-01-02T00:00:00Z', '2027-01-09T00:00:00Z'))).toBe(false);
    // Seen before and after proves nothing by itself: a scan of December, of its task, must have looked at its device.
    for (const reports of [[], [scan('2026-11-05T00:00:00Z')], [scan('2026-12-05T00:00:00Z', 't2')], [scan('2026-12-05T00:00:00Z', 't1', '10.0.0.2')]]) {
      expect(scanMonthOf(at('2026-12-15T12:00:00Z'), 'UTC', reports).counts(finding('2026-11-02T00:00:00Z', '2027-01-09T00:00:00Z'))).toBe(false);
    }
  });
});

describe('the coverage sheets', () => {
  const row = (name: string, scope: 'server' | 'workstation', state: 'clean' | 'findings' | 'stale' | 'not_scanned' | 'unknown', ip = '10.0.0.1') => ({
    key: name, name, ip, assetClass: 'endpoint', state, scannedAt: state === 'not_scanned' ? null : '2026-12-01T00:00:00.000Z', activeFindings: 0,
    bySeverity: { critical: 1, high: 0, medium: 0, low: 0 }, scope, action: actionFor(state, Boolean(ip)), task: '', reportHost: '', activeIn: [], attention: false, candidates: [], scannedThisMonth: true,
  });
  const scanners = [{ taskId: 't1', taskName: 'Servers', scope: 'server' as const, state: 'incomplete' as const, hosts: 3, usual: 40, scanEnd: '2026-12-01T00:00:00.000Z' }];

  it('counts how many devices have a valid scan, overall and by kind, and carries the scanner health', () => {
    const { metrics, devices } = coverageSheet([row('A', 'server', 'clean'), row('B', 'server', 'not_scanned'), row('C', 'workstation', 'findings'), row('D', 'workstation', 'stale')], scanners);
    expect(metrics.rows[0]).toEqual(['All devices', 4, 2, '50.0%', '']);
    expect(metrics.rows).toContainEqual(['Servers', 2, 1, '50.0%', 'Incomplete']);
    expect(metrics.rows).toContainEqual(['Workstations', 2, 1, '50.0%', 'No earlier report']);
    expect(devices.rows[0]!.slice(0, 5)).toEqual(['A', 'Servers', '10.0.0.1', 'Scanned, clean', '2026-12-01T00:00:00.000Z']);
    expect(devices.rows[0]!.slice(5, 9)).toEqual([1, 0, 0, 0]);
  });

  it('lists only the devices nobody can vouch for, by why, with what to do', () => {
    const { rows } = exceptionsSheet([row('A', 'server', 'clean'), row('B', 'server', 'not_scanned'), row('C', 'workstation', 'unknown'), row('D', 'workstation', 'stale'), row('E', 'server', 'not_scanned', '')]);
    expect(rows.map((entry) => [entry[0], entry[1]])).toEqual([['No evidence in any report', 'B'], ['No evidence in any report', 'E'], ['Old evidence', 'D'], ['Report incomplete', 'C']]);
    expect(rows.find((entry) => entry[1] === 'E')![7]).toBe('It has no address: fix it first');
  });
});

describe('which device a scanned host is', () => {
  const devices = [
    { key: 'A', ip: '10.0.0.1', ips: ['10.0.0.1', '10.0.0.101'] }, { key: 'B', ip: '10.0.0.2', ips: ['10.0.0.2'] },
    { key: 'C', ip: '10.0.0.3', ips: ['10.0.0.3', '10.0.5.5'] }, { key: 'D', ip: '10.0.0.4', ips: ['10.0.0.4', '10.0.5.5'] }, { key: 'E', ip: '10.0.0.9', ips: ['10.0.0.9'] }, { key: 'F', ip: '10.0.0.9', ips: ['10.0.0.9'] },
  ];
  const match = matchHost(devices);

  it('goes by name, then by an address one device holds, then by an address it holds as another of its own', () => {
    expect(match('10.9.9.9', 'a')).toEqual({ key: 'A', method: 'name' });
    expect(match('10.0.0.2', 'other')).toEqual({ key: 'B', method: 'address' });
    expect(match('10.0.0.101', '')).toEqual({ key: 'A', method: 'alias' });
    expect(match('10.8.8.8', 'zzz')).toEqual({ key: 'ip:10.8.8.8', method: 'none' });
  });

  it('asks for a review instead of guessing when two devices could be it', () => {
    expect(match('10.0.0.9', '')).toEqual({ key: 'ip:10.0.0.9', method: 'review' });
    expect(match('10.0.5.5', '')).toEqual({ key: 'ip:10.0.5.5', method: 'review' });
    // A name still settles it.
    expect(match('10.0.0.9', 'e')).toEqual({ key: 'E', method: 'name' });
  });
});

describe('the executive reading', () => {
  const row = (scope: 'server' | 'workstation', state: 'clean' | 'stale' | 'not_scanned') => ({
    key: Math.random().toString(), name: 'x', ip: '1', assetClass: 'endpoint', state, scannedAt: null, activeFindings: 0, bySeverity: { critical: 0, high: 0, medium: 0, low: 0 }, scope, action: 'none' as const, task: '', reportHost: '', activeIn: [], attention: false, candidates: [], scannedThisMonth: true,
  });
  const none = { critical: 0, high: 0, medium: 0, low: 0 };
  const analytics = { trend: [], aging: { upTo30: 0, upTo90: 0, upTo180: 0, over180: 0 }, sla: {}, remediation: { critical: { count: 0, meanDays: 3, withinTerm: 0 }, high: { count: 0, meanDays: null, withinTerm: 0 }, medium: { count: 0, meanDays: null, withinTerm: 0 }, low: { count: 0, meanDays: null, withinTerm: 0 } }, reopen: { fixed: 4, reopened: 1, rate: 25, hosts: [{ name: 'h', count: 1 }], oids: [] }, riskCalendar: { overdue: 1, within7: 0, within30: 2, within60: 0, later: 0, pending: 0 } } as unknown as Analytics;
  void none;

  it('calls a kind of device critical when something serious is past its term, and healthy only when nothing needs a look', () => {
    const rows = [row('server', 'clean'), row('server', 'clean'), row('workstation', 'clean'), row('workstation', 'stale')];
    const states = Object.fromEntries(classHealth(rows, [], [{ scope: 'server', bucket: 'critical', overdue: true }]).map((entry) => [entry.scope, entry.state]));
    expect(states).toEqual({ workstation: 'attention', server: 'critical' });
    expect(classHealth([row('server', 'clean')], [], [])[0]!.state).toBe('healthy');
    expect(classHealth([row('server', 'clean')], [{ taskId: 't', taskName: 't', scope: 'server', state: 'incomplete', hosts: 1, usual: 9, scanEnd: '' }], [])[0]!.state).toBe('attention');
    expect(classHealth([row('server', 'clean')], [], [{ scope: 'server', bucket: 'low', overdue: false }])[0]!.state).toBe('healthy');
  });

  it('says only facts the numbers carry, and writes the analysis as a CSV that cannot run as a formula', () => {
    const trend = { days: 30, points: [{ at: '2026-12-01T00:00:00Z', percent: 80, byScope: {} }], change: -6, warning: true };
    const classes = classHealth([row('server', 'clean')], [], []);
    const codes = observations(analytics, trend, classes, 3, 2, { scans: 1, earlierOpen: 0 }).map((entry) => entry.code);
    expect(codes).toEqual(['coverage_down', 'critical_open', 'overdue', 'risks_ending', 'reopened']);
    expect(observations(analytics, { ...trend, change: 0 }, classes, 0, 0, { scans: 1, earlierOpen: 0 }).map((entry) => entry.code)).toEqual(['risks_ending', 'reopened']);
    // A month without scans must never read as a clean one.
    expect(observations(analytics, { ...trend, change: 0 }, classes, 0, 0, { scans: 0, earlierOpen: 4 })).toEqual(expect.arrayContaining([{ code: 'no_scans', value: 0 }, { code: 'earlier_open', value: 4 }]));
    const summary = executiveSummary([row('server', 'clean'), row('server', 'not_scanned')], analytics, 3, 2);
    expect(summary).toMatchObject({ coverage: 50, openCriticalHigh: 3, overdue: 2, risksEndingIn30: 3, reopenRate: 25 });
    const csv = analysisCsv(summary, [{ ...classes[0]!, scope: '=bad' as 'server' }], analytics, trend);
    expect(csv).toContain('"Scan coverage (%)","50"');
    expect(csv).toContain("\"'=bad\"");
  });
});

describe('the message of the report', () => {
  const facts = {
    month: 'December', year: 2026, observations: [{ code: 'overdue' as const, value: 2 }], classes: [], actions: [{ problem: 'Intune', devices: 3 }], approvedExceptions: 1,
    summary: { coverage: 80, openCriticalHigh: 4, overdue: 2, risksEndingIn30: 1, reopenRate: null, meanDaysToFix: {} },
    topOpen: [{ device: 'srv-1', title: 'Old TLS', bucket: 'critical', overdue: true }],
  };
  const all = { summary: true, actions: true, coverage: true, exceptions: true, health: true, topOpen: true };

  const renderBody = (...given: Parameters<typeof reportLetter>) => letterMail(reportLetter(...given)).text;

  it('tells only the parts chosen, and says how to get the workbook when it is not attached', () => {
    const body = renderBody(facts, all, true, '');
    expect(reportLetter(facts, all, true, '')).toMatchObject({ title: 'Monthly Inventory - December 2026', tone: 'attention' });
    expect(body).toContain('The workbook is attached.');
    expect(body).toContain('Past their term: 2');
    expect(body).toContain('- critical (past term): Old TLS on srv-1');
    const short = renderBody(facts, { ...all, summary: false, actions: false, topOpen: false }, false, 'Download the workbook from the report history.');
    expect(short).not.toContain('Past their term');
    expect(short).toContain('Approved exceptions: 1');
    expect(short).toContain('Download the workbook from the report history.');
  });
});

describe('rules for devices the scanner did not cover', () => {
  const policy = (changes: Record<string, Record<string, unknown>> = {}) => ({
    ...DEFAULT_EXCEPTION_POLICY, categories: Object.fromEntries(Object.entries(DEFAULT_EXCEPTION_POLICY.categories).map(([key, row]) => [key, { ...row, ...changes[key] }])) as typeof DEFAULT_EXCEPTION_POLICY.categories,
  });
  const none = { NO_REPORT_HOST_EVIDENCE: 0, MATCH_REVIEW: 0, SCAN_INCOMPLETE: 0, STALE: 0 };
  const item = (category: 'STALE' | 'MATCH_REVIEW', note: string) => ({ key: `k-${note}`, category, scope: 'asset' as const, label: 'SRV-1', devices: ['SRV-1'], note, updatedBy: '', updatedAt: '' });

  it('sorts a device by how it was not covered', () => {
    expect(categoryOf({ state: 'not_scanned' })).toBe('NO_REPORT_HOST_EVIDENCE');
    expect(categoryOf({ state: 'unknown' })).toBe('SCAN_INCOMPLETE');
    expect(categoryOf({ state: 'stale' })).toBe('STALE');
    expect(categoryOf({ state: 'clean' })).toBeNull();
  });

  it('never treats old evidence more lightly than no evidence, and a category switched off asks for nothing', () => {
    const strict = policy({ NO_REPORT_HOST_EVIDENCE: { generationBehavior: 'require_meaningful_note', requiredNotesMode: 'required' } });
    expect(effective(strict, 'STALE')).toMatchObject({ generationBehavior: 'require_meaningful_note', requiredNotesMode: 'required', noteScope: 'individual_assets' });
    expect(effective(policy({ MATCH_REVIEW: { enabled: false } }), 'MATCH_REVIEW')).toMatchObject({ generationBehavior: 'no_action', requiredNotesMode: 'disabled', showInSummary: false });
    expect(exceptionPolicySchema.safeParse(policy({ STALE: { generationBehavior: 'require_meaningful_note', requiredNotesMode: 'optional', noteScope: 'individual_assets' } })).success).toBe(false);
    expect(exceptionPolicySchema.safeParse(policy({ MATCH_REVIEW: { noteScope: 'grouped_scope' } })).success).toBe(false);
  });

  it('blocks on a missing or empty note, asks for a yes on a warning, and only tells for information', () => {
    const counts = { ...none, MATCH_REVIEW: 2, STALE: 1 };
    const held = preflight(counts, [item('MATCH_REVIEW', 'n/a')], policy());
    expect(held).toMatchObject({ allowed: false, blockers: [{ category: 'MATCH_REVIEW', count: 1, items: [{ reason: 'placeholder' }] }] });
    expect(held.warnings).toEqual([{ category: 'STALE', count: 1 }]);
    expect(preflight({ ...none, STALE: 1 }, [], policy({ NO_REPORT_HOST_EVIDENCE: { generationBehavior: 'informational' } })).information).toEqual([{ category: 'STALE', count: 1 }]);
    const done = preflight({ ...none, MATCH_REVIEW: 1 }, [item('MATCH_REVIEW', 'Two machines answer to this name; checking the asset tag')], policy());
    expect(done).toMatchObject({ allowed: true, requiresConfirmation: false, blockers: [] });
    const warned = preflight({ ...none, NO_REPORT_HOST_EVIDENCE: 3 }, [], policy());
    expect(warned).toMatchObject({ allowed: true, requiresConfirmation: true });
  });

  it('handles the shortcuts and changes the version only for what changes the report', () => {
    const reporting = quickAction(policy(), 'reporting_only');
    expect(Object.values(reporting.categories).every((row) => row.generationBehavior === 'no_action' && row.requiredNotesMode === 'disabled')).toBe(true);
    expect(quickAction(policy(), 'reset').categories).toEqual(DEFAULT_EXCEPTION_POLICY.categories);
    expect(materialOf({ ...policy(), policyVersion: 9 })).toBe(materialOf(policy()));
    expect(materialOf(reporting)).not.toBe(materialOf(policy()));
    expect(quickAction(policy({ MATCH_REVIEW: {} }), 'disable_notes').categories.MATCH_REVIEW.generationBehavior).toBe('warn');
  });
});

describe('scan duration and activity in the coverage', () => {
  const policy = { dropPercent: 50, dropHosts: 25, history: 5, durationFactor: 3 };
  it('calls a scan degraded when it took far less or far more than the task usually does', () => {
    expect(healthOf(100, true, [100, 100], policy, { seconds: 3600, earlier: [3600, 3000] }).state).toBe('healthy');
    expect(healthOf(100, true, [100, 100], policy, { seconds: 600, earlier: [3600, 3000] }).state).toBe('degraded');
    expect(healthOf(100, true, [100, 100], policy, { seconds: 20_000, earlier: [3600, 3000] }).state).toBe('degraded');
    expect(healthOf(100, true, [100, 100], policy, { seconds: null, earlier: [3600] }).state).toBe('healthy');
    expect(healthOf(100, true, [100, 100], policy).state).toBe('healthy');
  });

  it('flags a device that other sources still see but nobody scanned', () => {
    const asset = { presence: { ad: { lastSeen: '2026-12-01', stale: false }, intune: { lastSeen: '2026-12-02', stale: false }, sophos: { lastSeen: '2026-01-01', stale: true } } } as unknown as Asset;
    expect(activityOf(asset, 'not_scanned')).toEqual({ activeIn: ['ad', 'intune'], attention: true });
    expect(activityOf(asset, 'clean').attention).toBe(false);
    expect(activityOf({ presence: {} } as unknown as Asset, 'not_scanned')).toEqual({ activeIn: [], attention: false });
  });
});

describe('findings set aside by the rules', () => {
  it('stay set aside while absent, come back when seen again, and cannot be worked meanwhile', () => {
    const base = { absenceStreak: 2, riskActive: false, confirmations: 2 };
    expect(scannerTransition({ ...base, status: 'EXCLUDED_BY_POLICY', present: false })).toMatchObject({ status: 'EXCLUDED_BY_POLICY', rule: null });
    expect(scannerTransition({ ...base, status: 'EXCLUDED_BY_POLICY', present: true })).toMatchObject({ status: 'OPEN', absenceStreak: 0, rule: 'FINDING_INCLUDED_BY_POLICY' });
    expect(() => userTransition('assign', 'EXCLUDED_BY_POLICY')).toThrow();
    expect(isClosed('EXCLUDED_BY_POLICY') && isClosed('REMEDIATED') && !isClosed('OPEN')).toBe(true);
  });
});

describe('filtering notes by the systems a device is missing from', () => {
  it('matches any, all, or exactly the chosen systems', () => {
    const missing = ['Missing Intune', 'Missing MDR'] as const;
    expect(matchesCombination(missing, [], 'exact')).toBe(true);
    expect(matchesCombination(missing, ['Missing MDR', 'Missing AD'], 'any')).toBe(true);
    expect(matchesCombination(missing, ['Missing MDR', 'Missing AD'], 'all')).toBe(false);
    expect(matchesCombination(missing, ['Missing MDR'], 'all')).toBe(true);
    expect(matchesCombination(missing, ['Missing MDR'], 'exact')).toBe(false);
    expect(matchesCombination(missing, ['Missing MDR', 'Missing Intune'], 'exact')).toBe(true);
  });
});

describe('the simple view of what each kind of device is expected to be in', () => {
  it('shows a group on only when every kind in it is on, and sets the whole group at once', () => {
    expect(groupState(DEFAULT_EXPECTATIONS, 'managedEndpoints', 'ad')).toBe(true);
    expect(groupState(DEFAULT_EXPECTATIONS, 'managedEndpoints', 'mdr')).toBe(true);
    expect(groupState(DEFAULT_EXPECTATIONS, 'managedEndpoints', 'intune')).toBe(false);
    const off = setGroup(DEFAULT_EXPECTATIONS, 'managedServers', 'ad', false);
    expect(off.physical_server.ad).toBe(false);
    expect(off.virtual_server.ad).toBe(false);
    expect(off.virtual_server.locationLogic).toBe(true);
    expect(off.laptop).toBe(DEFAULT_EXPECTATIONS.laptop);
    expect(DEFAULT_EXPECTATIONS.physical_server.ad).toBe(true);
  });
});

describe('report hosts nobody claimed that might be a device', () => {
  it('suggests the same name first, then the same network, never more than the limit', () => {
    const hosts = [{ ip: '10.0.5.9', hostname: 'other' }, { ip: '10.1.1.1', hostname: 'PC-1.corp.example.com' }, { ip: '10.0.5.20', hostname: '' }];
    expect(candidatesFor({ name: 'pc-1', ip: '10.0.5.4' }, hosts)).toEqual(['10.1.1.1 / PC-1.corp.example.com (same name)', '10.0.5.20 (same network)', '10.0.5.9 / other (same network)']);
    expect(candidatesFor({ name: 'pc-1', ip: '10.0.5.4' }, hosts, 1)).toHaveLength(1);
    expect(candidatesFor({ name: '', ip: '' }, hosts)).toEqual([]);
  });
});

describe('the shortcuts of the simple matrix', () => {
  it('expects every managed device everywhere, and infrastructure only in the location tool', () => {
    const all = requireAllManaged(DEFAULT_EXPECTATIONS);
    for (const key of ['laptop', 'workstation', 'pos', 'physical_server', 'virtual_server'] as const) expect([all[key].ad, all[key].manageEngine, all[key].mdr]).toEqual([true, true, true]);
    expect(all.physical_server.intune).toBe(false);
    const bare = excludeInfrastructure(DEFAULT_EXPECTATIONS);
    expect(bare.esxi_appliance).toEqual({ locationLogic: true, ad: false, manageEngine: false, intune: false, mdr: false });
    expect(bare.laptop).toBe(DEFAULT_EXPECTATIONS.laptop);
  });
});

describe('warning before a file is made from old data', () => {
  it('names the sources whose last read failed or whose upload is too old', () => {
    const failed = { state: 'failed', at: '', count: 0, error: 'x' } as const;
    expect(exportWarnings([{ source: 'ad', stale: false }, { source: 'intune', stale: true }, { source: 'sophos', stale: true, automatic: failed }, { source: 'defender', stale: false, automatic: { ...failed, state: 'ok' } }]))
      .toEqual([{ source: 'intune', reason: 'stale' }, { source: 'sophos', reason: 'failed' }]);
  });
});
