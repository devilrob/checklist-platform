import type { MatrixKey } from './model.js';

export const SCOPES = ['workstation', 'server', 'network', 'pos', 'other'] as const;
export type ScopeKey = (typeof SCOPES)[number];

const SCOPE_OF: Record<MatrixKey, ScopeKey> = {
  laptop: 'workstation', workstation: 'workstation', pos: 'pos', physical_server: 'server', virtual_server: 'server',
  network: 'network', ups_pdu: 'network', esxi_appliance: 'network', peripheral: 'other', unknown: 'other',
};
export const scopeOf = (matrixKey: MatrixKey): ScopeKey => SCOPE_OF[matrixKey];

export type HealthState = 'healthy' | 'degraded' | 'incomplete' | 'unknown';
export interface HealthPolicy {
  /** A report with this many percent fewer hosts than usual (and at least `dropHosts` fewer) is incomplete. */
  dropPercent: number;
  dropHosts: number;
  /** How many earlier reports of the same task set what is usual. */
  history: number;
  /** A scan this many times shorter or longer than the task usually takes is suspect: the report may be partial or the scan stuck. */
  durationFactor?: number;
}
export interface Health { state: HealthState; hosts: number; usual: number | null }

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/**
 * How the newest report of a task compares with the task's usual size. A report that did not name all its hosts is
 * incomplete whatever its size; one with no earlier report to compare with is unknown, never healthy by default.
 * Half the incomplete drop is already degraded.
 */
export function healthOf(hosts: number, hostsComplete: boolean, earlier: number[], policy: HealthPolicy, time?: { seconds: number | null; earlier: number[] }): Health {
  const usual = median(earlier.slice(0, policy.history));
  if (!hostsComplete) return { state: 'incomplete', hosts, usual };
  if (usual === null) return { state: 'unknown', hosts, usual };
  const fewer = usual - hosts;
  if (fewer >= policy.dropHosts && hosts <= usual * (1 - policy.dropPercent / 100)) return { state: 'incomplete', hosts, usual };
  if (fewer > 0 && hosts <= usual * (1 - policy.dropPercent / 200)) return { state: 'degraded', hosts, usual };
  const usualSeconds = time?.seconds != null ? median(time.earlier.slice(0, policy.history)) : null;
  const factor = policy.durationFactor ?? DEFAULT_DURATION_FACTOR;
  if (time?.seconds != null && usualSeconds && (time.seconds * factor < usualSeconds || time.seconds > usualSeconds * factor)) return { state: 'degraded', hosts, usual };
  return { state: 'healthy', hosts, usual };
}

export const DEFAULT_DURATION_FACTOR = 3;

export type CoverageAction = 'none' | 'add_to_scan' | 'rescan' | 'check_scanner' | 'fix_address';

/** What to do about a device, from how it stands in the coverage. */
export function actionFor(state: 'clean' | 'findings' | 'stale' | 'not_scanned' | 'unknown', hasIp: boolean): CoverageAction {
  if (state === 'not_scanned') return hasIp ? 'add_to_scan' : 'fix_address';
  if (state === 'stale') return 'rescan';
  if (state === 'unknown') return 'check_scanner';
  return 'none';
}
