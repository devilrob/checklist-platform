import { describe, expect, it } from 'vitest';
import type { Asset } from '../src/model.js';
import { placeholderReason } from '../src/note-quality.js';
import { actionFor, healthOf, median, scopeOf } from '../src/scanner-health.js';
import { coverageSheet, exceptionsSheet } from '../src/coverage-sheets.js';
import { matchHost } from '../src/reconcile.js';
import { monthlyName } from '../src/report-name.js';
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
    expect(text).toContain('PC-1 is missing from Intune, Sophos or Defender but appears in ad');
    expect(text).toContain('Not seen recently in ad.');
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

describe('the coverage sheets', () => {
  const row = (name: string, scope: 'server' | 'workstation', state: 'clean' | 'findings' | 'stale' | 'not_scanned' | 'unknown', ip = '10.0.0.1') => ({
    key: name, name, ip, assetClass: 'endpoint', state, scannedAt: state === 'not_scanned' ? null : '2026-12-01T00:00:00.000Z', activeFindings: 0,
    bySeverity: { critical: 1, high: 0, medium: 0, low: 0 }, scope, action: actionFor(state, Boolean(ip)),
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
    expect(rows.find((entry) => entry[1] === 'E')![5]).toBe('It has no address: fix it first');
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
