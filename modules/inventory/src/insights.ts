import type { Analytics } from './analytics.js';
import type { CoverageRow, ScannerRow } from './model.js';
import { SCOPES, type ScopeKey } from './scanner-health.js';
import type { CoverageTrend } from './coverage-trend.js';

export type ClassState = 'healthy' | 'attention' | 'critical';
export const COVERAGE_TARGET = 90;

export interface OpenFinding { scope: ScopeKey; bucket: 'critical' | 'high' | 'medium' | 'low'; overdue: boolean }
export interface ClassHealth {
  scope: ScopeKey;
  state: ClassState;
  devices: number;
  coverage: number | null;
  stale: number;
  scannerIssues: number;
  criticalHigh: number;
  overdue: number;
}

/**
 * How each kind of device stands. Critical: something serious is past its term. Needs attention: coverage under the target,
 * old scans, a scanner that cannot be trusted, or serious findings still open. Otherwise healthy.
 */
export function classHealth(coverage: CoverageRow[], scanners: ScannerRow[], open: OpenFinding[]): ClassHealth[] {
  return SCOPES.flatMap((scope): ClassHealth[] => {
    const rows = coverage.filter((row) => row.scope === scope);
    if (!rows.length) return [];
    const covered = rows.filter((row) => row.state === 'clean' || row.state === 'findings').length;
    const share = Math.round((covered / rows.length) * 1000) / 10;
    const stale = rows.filter((row) => row.state === 'stale').length;
    const scannerIssues = scanners.filter((scanner) => scanner.scope === scope && (scanner.state === 'incomplete' || scanner.state === 'degraded')).length;
    const mine = open.filter((finding) => finding.scope === scope && (finding.bucket === 'critical' || finding.bucket === 'high'));
    const overdue = mine.filter((finding) => finding.overdue).length;
    const state: ClassState = overdue > 0 ? 'critical' : share < COVERAGE_TARGET || stale > 0 || scannerIssues > 0 || mine.length > 0 ? 'attention' : 'healthy';
    return [{ scope, state, devices: rows.length, coverage: share, stale, scannerIssues, criticalHigh: mine.length, overdue }];
  });
}

export type Observation =
  | { code: 'coverage_up' | 'coverage_down'; value: number }
  | { code: 'critical_open' | 'overdue' | 'risks_ending' | 'reopened' | 'scanner_trouble' | 'classes_critical' | 'no_scans' | 'earlier_open'; value: number };

/** Plain facts worth saying first. Nothing here is a judgment the data does not carry. */
export function observations(analytics: Analytics, trend: CoverageTrend, classes: ClassHealth[], openCriticalHigh: number, overdue: number, month: { scans: number; earlierOpen: number }): Observation[] {
  const list: Observation[] = [];
  if (!month.scans) list.push({ code: 'no_scans', value: 0 });
  if (trend.change !== null && trend.change > 0) list.push({ code: 'coverage_up', value: trend.change });
  if (trend.change !== null && trend.change < 0) list.push({ code: 'coverage_down', value: -trend.change });
  if (openCriticalHigh) list.push({ code: 'critical_open', value: openCriticalHigh });
  if (overdue) list.push({ code: 'overdue', value: overdue });
  const ending = analytics.riskCalendar.overdue + analytics.riskCalendar.within7 + analytics.riskCalendar.within30;
  if (ending) list.push({ code: 'risks_ending', value: ending });
  if (analytics.reopen.reopened) list.push({ code: 'reopened', value: analytics.reopen.reopened });
  const trouble = classes.reduce((sum, entry) => sum + entry.scannerIssues, 0);
  if (trouble) list.push({ code: 'scanner_trouble', value: trouble });
  const critical = classes.filter((entry) => entry.state === 'critical').length;
  if (critical) list.push({ code: 'classes_critical', value: critical });
  if (month.earlierOpen) list.push({ code: 'earlier_open', value: month.earlierOpen });
  return list;
}

export interface ExecutiveSummary {
  coverage: number | null;
  openCriticalHigh: number;
  overdue: number;
  risksEndingIn30: number;
  reopenRate: number | null;
  meanDaysToFix: Record<string, number | null>;
}

export function executiveSummary(coverage: CoverageRow[], analytics: Analytics, openCriticalHigh: number, overdue: number): ExecutiveSummary {
  const covered = coverage.filter((row) => row.state === 'clean' || row.state === 'findings').length;
  return {
    coverage: coverage.length ? Math.round((covered / coverage.length) * 1000) / 10 : null,
    openCriticalHigh, overdue,
    risksEndingIn30: analytics.riskCalendar.overdue + analytics.riskCalendar.within7 + analytics.riskCalendar.within30,
    reopenRate: analytics.reopen.rate,
    meanDaysToFix: Object.fromEntries(Object.entries(analytics.remediation).map(([bucket, row]) => [bucket, row.meanDays])),
  };
}

const BOM = String.fromCharCode(0xfeff);
const cell = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;

/** The analysis as a CSV of sections, safe to open in a spreadsheet. */
export function analysisCsv(summary: ExecutiveSummary, classes: ClassHealth[], analytics: Analytics, trend: CoverageTrend): string {
  const safe = (value: unknown) => (typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value);
  const lines: unknown[][] = [
    ['Metric', 'Value'],
    ['Scan coverage (%)', summary.coverage], ['Open critical and high findings', summary.openCriticalHigh], ['Findings past their term', summary.overdue],
    ['Accepted risks ending within 30 days', summary.risksEndingIn30], ['Reopen rate (%)', summary.reopenRate],
    [],
    ['Kind of device', 'State', 'Devices', 'Coverage (%)', 'Old scans', 'Scanner issues', 'Open critical and high', 'Past term'],
    ...classes.map((entry) => [entry.scope, entry.state, entry.devices, entry.coverage, entry.stale, entry.scannerIssues, entry.criticalHigh, entry.overdue]),
    [],
    ['Date', 'Critical', 'High', 'Medium', 'Low'],
    ...analytics.trend.map((point) => [point.date, point.critical, point.high, point.medium, point.low]),
    [],
    ['Coverage date', 'Coverage (%)'],
    ...trend.points.map((point) => [point.at.slice(0, 10), point.percent]),
    [],
    ['Came back: device or check', 'Times'],
    ...analytics.reopen.hosts.map((entry) => [entry.name, entry.count]), ...analytics.reopen.oids.map((entry) => [entry.name, entry.count]),
  ];
  return `${BOM}${lines.map((line) => line.map((value) => cell(safe(value))).join(',')).join('\r\n')}\r\n`;
}
