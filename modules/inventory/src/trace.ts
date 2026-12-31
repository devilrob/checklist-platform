import { type Asset, type Gap, gapsOf, type SourceKey } from './model.js';

export type TraceState = 'present' | 'stale' | 'missing' | 'not_expected' | 'present_not_expected';

export interface TraceRow {
  system: Gap;
  expected: boolean;
  present: boolean;
  state: TraceState;
  /** The latest time any source behind this system saw the device. */
  lastSeen: string;
}

const BEHIND: Record<Gap, SourceKey[]> = { register: [], ad: ['ad'], locationLogic: ['locationLogic'], manageEngine: ['manageEngine'], intune: ['intune'], mdr: ['sophos', 'defender'] };

/** For every system: whether the device is there, whether it should be (by what kind of device it is), and when it was last seen. */
export function traceOf(asset: Asset, alone: boolean): { class: string; rows: TraceRow[] } {
  const rows = gapsOf(alone).map((system): TraceRow => {
    const seen = BEHIND[system].flatMap((source) => (asset.presence[source] ? [asset.presence[source]!] : []));
    const present = system === 'register' ? asset.deviceId !== null : seen.length > 0;
    const expected = asset.expected.includes(system);
    const stale = seen.length > 0 && seen.every((entry) => entry.stale);
    const lastSeen = seen.map((entry) => entry.lastSeen).filter(Boolean).sort().at(-1) ?? '';
    const state: TraceState = present ? (expected ? (stale ? 'stale' : 'present') : 'present_not_expected') : expected ? 'missing' : 'not_expected';
    return { system, expected, present, state, lastSeen };
  });
  return { class: asset.matrixKey, rows };
}
