/** Everything of a check that needs a look, network and power together, the worst first. Pure. */
import type { Attention, Check, DayProblem, Issue, PowerDevice } from './model.js';

const SEVERITY = { bad: 0, warn: 1 } as const;

function powerIssues(device: PowerDevice): Issue[] {
  const readings = (['temperature', 'humidity', 'charge'] as const).flatMap((what) => (device[what] ? [{ what, ...device[what] }] : []));
  // An unreachable device has one problem, not one for each reading it did not give.
  if (readings.some((reading) => reading.state === 'down')) return [{ what: 'down', state: 'down', value: null }];
  return readings
    .filter((reading) => reading.state !== 'ok' && reading.state !== 'unsupported' || (reading.what === 'charge' && device.batteryDead))
    .map(({ what, state, value, direction, limit }) => (what === 'charge' && device.batteryDead
      ? { what: 'battery', state: 'critical', value }
      : { what, state, value, ...(direction && { direction }), ...(limit !== undefined && { limit }) }));
}

export function attentionOf({ network, power }: Pick<Check, 'network' | 'power'>): Attention[] {
  const found: Attention[] = [
    ...network.findings.map((finding): Attention => ({
      deviceId: finding.deviceId, area: 'network', kind: finding.role === 'firewall' ? 'firewall' : 'switch', name: finding.name, ip: finding.ip, location: finding.location,
      severity: finding.state === 'down' ? 'bad' : 'warn', issues: [{ what: finding.state, state: finding.state === 'availability' ? 'warning' : finding.state, value: finding.availability }],
    })),
    ...power.devices.filter((device) => device.status !== 'ok' && device.status !== 'unsupported').map((device): Attention => ({
      deviceId: device.deviceId, area: 'power', kind: device.kind, name: device.name, ip: device.ip, location: device.location,
      severity: device.status === 'critical' ? 'bad' : 'warn', issues: powerIssues(device),
    })),
  ];
  return found.sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity] || a.name.localeCompare(b.name));
}

export const keyOf = (item: { area: string; deviceId: string | null; name: string }) => `${item.area}:${item.deviceId ?? item.name}`;

/** What each check says needed a look, newest first; an area that could not be verified says nothing about its devices. */
export interface Seen {
  at: string;
  network: string[] | null;
  power: string[] | null;
}

/** Since when a problem goes on without a check that saw it fine. `known` is false when it was already there in the oldest one. */
export function sinceOf(area: 'network' | 'power', id: string | null, seen: Seen[]): { since: string; known: boolean } | null {
  let since: string | null = null;
  for (const check of seen) {
    const ids = check[area];
    if (!ids) continue;
    if (id === null || !ids.includes(id)) return since ? { since, known: true } : null;
    since = check.at;
  }
  return since ? { since, known: false } : null;
}

/** What had problems along a day, from its checks in order. */
export function problemsOf(checks: Pick<Check, 'at' | 'network' | 'power'>[]): DayProblem[] {
  const all = new Map<string, DayProblem>();
  for (const check of checks) {
    for (const { severity, issues, ...item } of attentionOf(check)) {
      const key = keyOf(item);
      const known = all.get(key) ?? { ...item, severity, issues: [], checks: 0, from: check.at, to: check.at };
      // Each kind of problem once, as it was last seen.
      const merged = [...known.issues.filter((issue) => !issues.some((other) => other.what === issue.what)), ...issues];
      all.set(key, { ...known, severity: known.severity === 'bad' ? 'bad' : severity, issues: merged, checks: known.checks + 1, to: check.at });
    }
  }
  return [...all.values()].sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity] || b.checks - a.checks || a.name.localeCompare(b.name));
}
