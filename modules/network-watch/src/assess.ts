/** What the watched devices add up to, ported from V7. Pure. */
import type { Assessment, Device, Finding, Rules, Unavailable } from './model.js';

const RANK = { down: 3, stale: 2, availability: 1 } as const;

export function unavailable(reason: Unavailable, listed = 0): Assessment {
  return { status: 'unavailable', reason, listed, assessed: 0, down: 0, stale: 0, lowAvailability: 0, availabilityNotReported: 0, findings: [] };
}

export function assess(devices: Device[], rules: Rules, now: number): Assessment {
  const watched = devices.filter((device) => device.role !== 'excluded');
  // Nothing to look at is not the same as nothing wrong.
  if (!watched.length) return unavailable('empty_scope', devices.length);

  const findings: Finding[] = [];
  let availabilityNotReported = 0;
  for (const device of watched) {
    const polled = device.lastPoll ? Date.parse(device.lastPoll) : Number.NaN;
    const state = device.down
      ? 'down'
      : !Number.isFinite(polled) || now - polled > rules.staleAfterMinutes * 60_000
        ? 'stale'
        : device.availability !== null && device.availability < rules.availabilityThresholdPct
          ? 'availability'
          : null;
    if (!state) {
      if (device.availability === null) availabilityNotReported += 1;
      continue;
    }
    findings.push({
      deviceId: device.id, name: device.name || device.hostname, ip: device.ip, role: device.role, location: device.location,
      state, since: device.lastPoll, availability: device.availability,
    });
  }
  findings.sort((a, b) => RANK[b.state] - RANK[a.state] || a.name.localeCompare(b.name));
  const count = (state: Finding['state']) => findings.filter((finding) => finding.state === state).length;
  return {
    status: findings.length ? 'attention' : 'healthy',
    listed: devices.length,
    assessed: watched.length,
    down: count('down'),
    stale: count('stale'),
    lowAvailability: count('availability'),
    availabilityNotReported,
    findings,
  };
}
