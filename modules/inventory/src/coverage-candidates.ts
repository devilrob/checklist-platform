export interface Unmatched { ip: string; hostname: string }

const stem = (name: string) => name.trim().toLowerCase().split('.')[0] ?? '';
const subnet = (ip: string) => ip.split('.').slice(0, 3).join('.');
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Report hosts nobody claimed that might be this device, strongest reason first: the same name without its domain, then the same
 * /24 network. They are hints for a person to check, never a match.
 */
export function candidatesFor(device: { name: string; ip: string }, unmatched: Unmatched[], limit = 5): string[] {
  const own = stem(device.name);
  const scored = unmatched.flatMap((host) => {
    const label = [host.ip, host.hostname].filter(Boolean).join(' / ');
    if (own && host.hostname && stem(host.hostname) === own) return [{ label: `${label} (same name)`, rank: 0 }];
    if (IPV4.test(device.ip) && IPV4.test(host.ip) && subnet(device.ip) === subnet(host.ip)) return [{ label: `${label} (same network)`, rank: 1 }];
    return [];
  });
  return scored.sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label)).slice(0, limit).map((entry) => entry.label);
}
