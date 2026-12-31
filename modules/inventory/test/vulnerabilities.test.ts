import { respellings } from '../src/reconcile.js';
import { describe, expect, it } from 'vitest';
import { hostsComplete, parseReport, reportComplete, splitCves, splitPort } from '../src/greenbone.js';
import { bucketOf, InvalidTransition, scannerTransition, slaOf, stableKey, userTransition } from '../src/lifecycle.js';
import { hostMatcher } from '../src/reconcile.js';

const xml = (inner: string, task = '<task id="t1"><name>Weekly</name></task>') => `<get_reports_response><report id="r1"><report id="r1"><scan_run_status>Done</scan_run_status>${task}<scan_end>2026-12-01T10:00:00Z</scan_end>${inner}</report></report></get_reports_response>`;

describe('keys kept under an older spelling', () => {
  it('move only when exactly one listed device can be that one', () => {
    expect(respellings(['DESK30'].map((key) => ({ key })))('DESK-30')).toBe('DESK30');
    expect(respellings(['AB-C', 'A-BC'].map((key) => ({ key })))('A-B-C')).toBeNull();
    expect(respellings(['DESK-30'].map((key) => ({ key })))('DESK30')).toBeNull();
    expect(respellings(['OTHER1'].map((key) => ({ key })))('DESK-30')).toBeNull();
    expect(respellings(['ip10'].map((key) => ({ key })))('ip:10')).toBeNull();
  });
});

describe('reading a report', () => {
  it('reads hosts, the count they should have, and the findings', () => {
    const report = parseReport(xml('<hosts><count>2</count></hosts><host><ip>10.0.0.1</ip><detail><name>hostname</name><value>pc-1</value></detail></host><host><ip>10.0.0.2</ip></host><results><result id="a"><host>10.0.0.1<hostname>pc-1</hostname></host><port>22/tcp</port><nvt oid="1.2"><name>Old SSH</name><cve>CVE-1, CVE-2</cve></nvt><severity>5.0</severity><qod><value>80</value></qod></result></results>'));
    expect(report).toMatchObject({ taskId: 't1', taskName: 'Weekly', hostsExpected: 2, scanEnd: '2026-12-01T10:00:00.000Z' });
    expect(report.hosts).toEqual([{ ip: '10.0.0.1', hostname: 'pc-1' }, { ip: '10.0.0.2', hostname: '' }]);
    expect(report.results[0]).toMatchObject({ resultId: 'a', ip: '10.0.0.1', hostname: 'pc-1', port: '22', protocol: 'tcp', oid: '1.2', title: 'Old SSH', severity: 5, qod: 80, cves: ['CVE-1', 'CVE-2'] });
    expect(hostsComplete(report)).toBe(true);
  });

  it('reads a single host and a single result the same as many', () => {
    const report = parseReport(xml('<host><ip>10.0.0.1</ip></host><results><result id="a"><host>10.0.0.1</host><port>general/tcp</port><nvt oid="9"><name>N</name></nvt><severity>1</severity></result></results>'));
    expect(report.hosts).toHaveLength(1);
    expect(report.results).toHaveLength(1);
  });

  it('knows a host list is not whole when the report counted more hosts than it named, or named none', () => {
    expect(hostsComplete(parseReport(xml('<hosts><count>3</count></hosts><host><ip>10.0.0.1</ip></host>')))).toBe(false);
    expect(hostsComplete(parseReport(xml('<results/>')))).toBe(false);
  });

  it('is complete only when hosts and results are both as many as the report counted', () => {
    const full = (count: string) => parseReport(xml(`<hosts><count>1</count></hosts>${count}<host><ip>10.0.0.1</ip></host><results><result id="a"><host>10.0.0.1</host><port>1/tcp</port><nvt oid="9"><name>N</name></nvt><severity>1</severity></result></results>`));
    expect(reportComplete(full('<result_count><full>1</full><filtered>1</filtered></result_count>'))).toBe(true);
    expect(reportComplete(full('<result_count><full>9</full><filtered>9</filtered></result_count>'))).toBe(false);
    expect(reportComplete(full(''))).toBe(false);
  });

  it('does not call the list whole when the report never says how many hosts it scanned', () => {
    expect(hostsComplete(parseReport(xml('<host><ip>10.0.0.1</ip></host>')))).toBe(false);
  });

  it('refuses a file cut off before it ends', () => {
    const whole = xml('<hosts><count>1</count></hosts><host><ip>10.0.0.1</ip></host><results/>');
    expect(() => parseReport(whole.slice(0, whole.length - 30))).toThrow(expect.objectContaining({ code: 'unreadable' }));
  });

  it('refuses what is not a finished report of a task', () => {
    expect(() => parseReport('hello')).toThrow(expect.objectContaining({ code: 'unreadable' }));
    expect(() => parseReport('<other/>')).toThrow(expect.objectContaining({ code: 'not_a_report' }));
    expect(() => parseReport(xml('').replace('Done', 'Running'))).toThrow(expect.objectContaining({ code: 'report_not_finished' }));
    expect(() => parseReport(xml('').replace('<scan_run_status>Done</scan_run_status>', ''))).toThrow(expect.objectContaining({ code: 'report_not_finished' }));
    expect(() => parseReport(xml('', ''))).toThrow(expect.objectContaining({ code: 'no_task' }));
    expect(() => parseReport(xml('').replace('<scan_end>2026-12-01T10:00:00Z</scan_end>', ''))).toThrow(expect.objectContaining({ code: 'no_scan_date' }));
  });

  it('splits ports and CVE lists', () => {
    expect(splitPort('443/TCP')).toEqual({ port: '443', protocol: 'tcp' });
    expect(splitPort('general/tcp')).toEqual({ port: 'general', protocol: 'tcp' });
    expect(splitPort('weird')).toEqual({ port: 'weird', protocol: '' });
    expect(splitCves('NOCVE')).toEqual([]);
    expect(splitCves('CVE-1 CVE-2,CVE-1')).toEqual(['CVE-1', 'CVE-2']);
  });
});

describe('matching a scanned host to a device', () => {
  const match = hostMatcher([{ key: 'PC-1', ip: '10.0.0.1' }, { key: 'PC-2', ip: '10.0.0.2' }, { key: 'A', ip: '10.0.0.3' }, { key: 'B', ip: '10.0.0.3' }]);
  it('prefers the exact name, then an address only one device holds, and otherwise leaves the host out of the inventory', () => {
    expect(match('10.9.9.9', 'pc-2.example.test')).toBe('PC-2');
    expect(match('10.0.0.1', '')).toBe('PC-1');
    expect(match('10.0.0.3', '')).toBe('ip:10.0.0.3');
    expect(match('10.7.7.7', 'unknown')).toBe('ip:10.7.7.7');
  });
});

describe('severity and keys', () => {
  it('uses the CVSS bands and ignores informational results', () => {
    expect([10, 9, 8.9, 7, 6.9, 4, 3.9, 0.1, 0].map(bucketOf)).toEqual(['critical', 'critical', 'high', 'high', 'medium', 'medium', 'low', 'low', null]);
  });
  it('identifies a finding by device, weakness and service, not by the report', () => {
    expect(stableKey('PC-1', '1.2', '443', 'tcp')).toBe(stableKey(' PC-1', '1.2 ', '443', 'TCP'));
    expect(stableKey('PC-1', '1.2', '443', 'tcp')).not.toBe(stableKey('PC-1', '1.2', '8443', 'tcp'));
    expect(stableKey('PC-1', '1.2', '', '')).toBe(stableKey('PC-1', '1.2', 'general', 'unknown'));
  });
});

describe('what a scan does to a finding', () => {
  const base = { absenceStreak: 0, riskActive: false, confirmations: 2 };
  it('asks for validation, then closes after the confirming report, and brings it back when seen', () => {
    expect(scannerTransition({ ...base, status: 'OPEN', present: false })).toMatchObject({ status: 'PENDING_VALIDATION', absenceStreak: 1 });
    expect(scannerTransition({ ...base, status: 'PENDING_VALIDATION', present: false, absenceStreak: 1 })).toMatchObject({ status: 'REMEDIATED', rule: 'FINDING_ABSENT_CONSECUTIVE_SCANS' });
    expect(scannerTransition({ ...base, status: 'PENDING_VALIDATION', present: true, absenceStreak: 1 })).toMatchObject({ status: 'REOPENED', absenceStreak: 0 });
    expect(scannerTransition({ ...base, status: 'REMEDIATED', present: true })).toMatchObject({ status: 'REOPENED' });
    expect(scannerTransition({ ...base, status: 'ASSIGNED', present: true })).toMatchObject({ status: 'ASSIGNED', rule: 'FINDING_OBSERVED_AGAIN' });
  });
  it('closes at once when one report is enough, and leaves an accepted risk and a closed finding alone', () => {
    expect(scannerTransition({ ...base, confirmations: 1, status: 'OPEN', present: false })).toMatchObject({ status: 'REMEDIATED' });
    expect(scannerTransition({ ...base, status: 'RISK_ACCEPTED', present: false, riskActive: true }).rule).toBeNull();
    expect(scannerTransition({ ...base, status: 'REMEDIATED', present: false }).rule).toBeNull();
  });
});

describe('what a person can do', () => {
  it('moves a finding along and refuses what does not fit', () => {
    expect(userTransition('assign', 'OPEN').status).toBe('ASSIGNED');
    expect(userTransition('assign', 'IN_REMEDIATION').status).toBe('IN_REMEDIATION');
    expect(userTransition('unassign', 'ASSIGNED').status).toBe('OPEN');
    expect(userTransition('start_remediation', 'ASSIGNED').status).toBe('IN_REMEDIATION');
    expect(userTransition('approve_risk', 'IN_REMEDIATION').status).toBe('RISK_ACCEPTED');
    expect(userTransition('reject_risk', 'PENDING_VALIDATION').status).toBe('PENDING_VALIDATION');
    expect(() => userTransition('assign', 'REMEDIATED')).toThrow(InvalidTransition);
    expect(() => userTransition('record_evidence', 'OPEN')).toThrow(InvalidTransition);
    expect(() => userTransition('request_risk', 'RISK_ACCEPTED')).toThrow(InvalidTransition);
    expect(() => userTransition('start_remediation', 'PENDING_VALIDATION')).toThrow(InvalidTransition);
  });
});

describe('due dates', () => {
  const sla = { days: { critical: 7, high: 30, medium: 90, low: 180 }, warnPercent: 80 };
  const start = new Date('2026-01-01T00:00:00Z');
  const at = (days: number) => start.getTime() + days * 86_400_000;
  it('runs from the start, warns at the share of the term, and is late at the end', () => {
    const finding = { status: 'OPEN' as const, bucket: 'critical' as const, clockStart: start };
    expect(slaOf(finding, sla, at(1))).toMatchObject({ state: 'on_track', dueAt: '2026-01-08T00:00:00.000Z' });
    expect(slaOf(finding, sla, at(5.7)).state).toBe('due_soon');
    expect(slaOf(finding, sla, at(7)).state).toBe('overdue');
  });
  it('stops when fixed and waits while a risk is accepted', () => {
    expect(slaOf({ status: 'REMEDIATED', bucket: 'high', clockStart: start }, sla, at(500)).state).toBe('closed');
    expect(slaOf({ status: 'RISK_ACCEPTED', bucket: 'high', clockStart: start }, sla, at(500)).state).toBe('paused');
  });
});
