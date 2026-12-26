/** Which LibreNMS devices are watched, ported from V7. Pure. */
import type { Device, Role, Rules, ScopeRule } from './model.js';

export type Raw = Record<string, unknown>;

const text = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');
const first = (...values: unknown[]) => values.map(text).find(Boolean) ?? '';

export const isDown = (value: unknown) => value === false || value === 0 || value === '0' || String(value).toLowerCase() === 'down';
const isTrue = (value: unknown) => value === true || value === 1 || value === '1' || String(value).toLowerCase() === 'true';

const FIREWALL = /\b(firewall|fortigate|fortinet|palo alto|sonicwall|asa)\b/;
const SWITCH = /\b(switch|procurve|aruba|cisco ios|nx-os|junos|switching)\b/;

const matches = (patterns: string[], hostname: string) => patterns.some((pattern) => new RegExp(pattern, 'i').test(hostname));

function classify(raw: Raw, rules: Rules): { role: Role; rule: ScopeRule } {
  const description = [
    'hostname', 'sysName', 'sysname', 'display', 'displayName', 'type', 'os', 'hardware', 'platform', 'sysDescr', 'sysDescription', 'version',
  ].map((key) => text(raw[key])).filter(Boolean).join(' ').toLowerCase();
  const hostname = first(raw.hostname, raw.display);
  const out = (rule: ScopeRule) => ({ role: 'excluded' as const, rule });

  if (/\bpdu\b/.test(description)) return out('excluded_pdu');
  if (/\bups\b/.test(description)) return out('excluded_ups');
  if (/\b(server|windows|linux|printer|access point|ap)\b/.test(description) && !/\b(switch|firewall|fortigate|cisco|aruba|procurve)\b/.test(description)) {
    return out('excluded_endpoint');
  }

  const describedFirewall = FIREWALL.test(description);
  const firewall = describedFirewall || matches(rules.firewallPatterns, hostname);
  if (rules.includeFirewalls && firewall) {
    return { role: 'firewall', rule: describedFirewall ? 'firewall_metadata' : 'firewall_name' };
  }
  const describedSwitch = SWITCH.test(description);
  if (rules.includeSwitches && (describedSwitch || matches(rules.switchPatterns, hostname))) {
    return { role: 'switch', rule: describedSwitch ? 'switch_metadata' : 'switch_name' };
  }
  const accepted = new Set(rules.acceptedTypes.map((value) => value.toLowerCase()));
  if (rules.includeSwitches && !firewall && ['type', 'os', 'hardware'].some((key) => accepted.has(text(raw[key]).toLowerCase()))) {
    return { role: 'switch', rule: 'accepted_type' };
  }
  return out('not_in_scope');
}

/** The place as LibreNMS writes it: a text or, in some versions, an object with it. */
export const locationIn = ({ location }: Raw): string => (typeof location === 'string' ? location : String((location as Raw | null | undefined)?.location ?? ''));

/** Keeps only these fields: a LibreNMS record can also hold SNMP credentials. */
export function toDevice(raw: Raw, rules: Rules): Device {
  const id = first(raw.device_id, raw.deviceId, raw.id) || null;
  const hostname = first(raw.hostname, raw.display, raw.sysName, raw.sysname, id).trim();
  const availability = Number.parseFloat(first(raw.availability_24h, raw.availability, raw.availability24h));
  const excluded = (rule: ScopeRule) => ({ role: 'excluded' as const, rule });

  let scope = classify(raw, rules);
  if (isTrue(raw.disabled)) scope = excluded('excluded_disabled');
  if (isTrue(raw.ignore)) scope = excluded('excluded_ignored');
  const listed = (values: string[], value: string) => values.some((entry) => entry.toLowerCase() === value.toLowerCase());
  if (id && listed(rules.excludedDeviceIds, id)) scope = excluded('excluded_id');
  else if (listed(rules.excludedHostnames, hostname)) scope = excluded('excluded_hostname');

  return {
    id,
    name: first(raw.display, raw.displayName, raw.sysName, raw.sysname, hostname).trim(),
    hostname,
    ip: first(raw.ip, raw.ipv4, raw.overwrite_ip) || null,
    os: first(raw.os, raw.type),
    location: locationIn(raw),
    ...scope,
    down: isDown(raw.status),
    lastPoll: first(raw.last_polled, raw.last_poll, raw.lastPolled, raw.last_poll_attempted, raw.last_ping, raw.lastPollAttempted) || null,
    availability: Number.isFinite(availability) ? availability : null,
  };
}

/** The device list as LibreNMS answers it. */
export function deviceRecords(data: unknown): Raw[] {
  const list = (data as { devices?: unknown }).devices ?? data;
  if (!Array.isArray(list)) throw new Error('LibreNMS did not answer a device list');
  return list as Raw[];
}
