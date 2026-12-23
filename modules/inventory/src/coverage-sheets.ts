import type { Bucket, CoverageRow, ScannerRow } from './model.js';
import { SCOPES, type HealthState, type ScopeKey } from './scanner-health.js';
import type { Cell } from './report.js';

export const COVERAGE_SHEET = 'Vulnerability Coverage';
export const EXCEPTIONS_SHEET = 'Vulnerability Exceptions';

const SCOPE_NAMES: Record<ScopeKey, string> = { workstation: 'Workstations', server: 'Servers', network: 'Network', pos: 'Point of sale', other: 'Other' };
const STATE_NAMES: Record<CoverageRow['state'], string> = { clean: 'Scanned, clean', findings: 'Scanned, with findings', stale: 'Scan too old', not_scanned: 'Not scanned', unknown: 'Cannot tell' };
const stateName = (row: CoverageRow) => (row.state === 'stale' && !row.scannedThisMonth ? 'Not scanned this month' : STATE_NAMES[row.state]);
const ACTION_NAMES: Record<CoverageRow['action'], string> = {
  none: '', add_to_scan: 'Add it to a scan task', rescan: 'Scan it again', check_scanner: 'Check the scanner: its last report was incomplete', fix_address: 'It has no address: fix it first',
};
const HEALTH_NAMES: Record<HealthState, string> = { healthy: 'Healthy', degraded: 'Smaller than usual', incomplete: 'Incomplete', unknown: 'No earlier report' };
const ORDER: HealthState[] = ['incomplete', 'degraded', 'unknown', 'healthy'];
const BUCKETS: Bucket[] = ['critical', 'high', 'medium', 'low'];

export interface Sheet { headers: string[]; rows: Cell[][] }

/** The worst state among the scan tasks of one kind of device: what a person needs to know before trusting its rows. */
function healthByScope(scanners: ScannerRow[]): Map<ScopeKey, HealthState> {
  const result = new Map<ScopeKey, HealthState>();
  for (const scanner of scanners) {
    const seen = result.get(scanner.scope);
    if (!seen || ORDER.indexOf(scanner.state) < ORDER.indexOf(seen)) result.set(scanner.scope, scanner.state);
  }
  return result;
}

const percent = (part: number, whole: number) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : 'n/a');

export interface CoverageSheet { metrics: Sheet; devices: Sheet }

/** Metrics first (by kind of device), then one row per device the inventory lists. */
export function coverageSheet(rows: CoverageRow[], scanners: ScannerRow[]): CoverageSheet {
  const health = healthByScope(scanners);
  const withEvidence = (list: CoverageRow[]) => list.filter((row) => row.state === 'clean' || row.state === 'findings').length;
  const metrics: Cell[][] = [
    ['All devices', rows.length, withEvidence(rows), percent(withEvidence(rows), rows.length), ''],
    ...SCOPES.flatMap((scope): Cell[][] => {
      const list = rows.filter((row) => row.scope === scope);
      return list.length ? [[SCOPE_NAMES[scope], list.length, withEvidence(list), percent(withEvidence(list), list.length), HEALTH_NAMES[health.get(scope) ?? 'unknown']]] : [];
    }),
  ];
  const devices: Cell[][] = rows.map((row) => [
    row.name, SCOPE_NAMES[row.scope], row.ip, stateName(row), row.scannedAt ?? null,
    ...BUCKETS.map((bucket) => row.bySeverity[bucket]), HEALTH_NAMES[health.get(row.scope) ?? 'unknown'], row.task, row.reportHost, row.activeIn.join(', '), row.attention ? 'Yes' : '', ACTION_NAMES[row.action],
  ]);
  return {
    metrics: { headers: ['Metric', 'Devices', 'With a valid scan', 'Share', 'Scanner health'], rows: metrics },
    devices: { headers: ['Device', 'Kind', 'Address', 'State', 'Last scan (UTC)', 'Critical', 'High', 'Medium', 'Low', 'Scanner health', 'Scan task', 'Name in the report', 'Active in', 'Needs a look', 'What to do'], rows: devices },
  };
}

const CATEGORIES: Partial<Record<CoverageRow['state'], string>> = { not_scanned: 'No evidence in any report', unknown: 'Report incomplete', stale: 'Old evidence' };

/** Devices the scanner cannot vouch for, grouped by why, with what to do. */
export function exceptionsSheet(rows: CoverageRow[]): Sheet {
  const list = rows.filter((row) => CATEGORIES[row.state]).sort((a, b) => CATEGORIES[a.state]!.localeCompare(CATEGORIES[b.state]!) || a.name.localeCompare(b.name));
  return {
    headers: ['Category', 'Device', 'Kind', 'Address', 'Last scan (UTC)', 'Active in', 'Needs a look', 'What to do', 'Possible report hosts'],
    rows: list.map((row) => [CATEGORIES[row.state]!, row.name, SCOPE_NAMES[row.scope], row.ip, row.scannedAt ?? null, row.activeIn.join(', '), row.attention ? 'Yes' : '', ACTION_NAMES[row.action], row.candidates.join('; ')]),
  };
}
