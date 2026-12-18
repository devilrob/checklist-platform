import type { CoverageRow, CoverageState, ScannerRow } from './model.js';
import { SCOPES, type HealthState, type ScopeKey } from './scanner-health.js';

export interface CoverageQuery { q?: string; state?: string; scope?: string; health?: string; attention?: boolean }

const ORDER: HealthState[] = ['incomplete', 'degraded', 'unknown', 'healthy'];

/** The worst state among the scan tasks of each kind of device: what a person must know before trusting its rows. */
export function healthByScope(scanners: ScannerRow[]): Map<ScopeKey, HealthState> {
  const result = new Map<ScopeKey, HealthState>();
  for (const scanner of scanners) {
    const seen = result.get(scanner.scope);
    if (!seen || ORDER.indexOf(scanner.state) < ORDER.indexOf(seen)) result.set(scanner.scope, scanner.state);
  }
  return result;
}

/** The rows that fit what was asked: by name or address, state, kind of device, how healthy its scanner is, and whether it needs a look. */
export function filterCoverage(rows: CoverageRow[], scanners: ScannerRow[], query: CoverageQuery): CoverageRow[] {
  const health = healthByScope(scanners);
  const needle = (query.q ?? '').trim().toLowerCase();
  return rows.filter((row) =>
    (!query.state || row.state === (query.state as CoverageState))
    && (!query.scope || row.scope === query.scope)
    && (!query.health || (health.get(row.scope) ?? 'unknown') === query.health)
    && (!query.attention || row.attention)
    && (!needle || [row.name, row.ip, row.task, row.reportHost].some((value) => value.toLowerCase().includes(needle))));
}

export interface ScopeSummary { scope: ScopeKey; devices: number; scanned: number; health: HealthState }

/** By kind of device: how many are listed, how many have a valid scan, and how far the scanners of that kind can be trusted. */
export function scopeSummary(rows: CoverageRow[], scanners: ScannerRow[]): ScopeSummary[] {
  const health = healthByScope(scanners);
  return SCOPES.flatMap((scope) => {
    const list = rows.filter((row) => row.scope === scope);
    return list.length ? [{ scope, devices: list.length, scanned: list.filter((row) => row.state === 'clean' || row.state === 'findings').length, health: health.get(scope) ?? 'unknown' }] : [];
  });
}
