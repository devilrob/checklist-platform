/** Settings and results, shared by the server and the screens. */
import { z } from 'zod';

const url = z.string().trim().max(500).refine((value) => {
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}, 'Use an http or https address without credentials').transform((value) => value.replace(/\/+$/, ''));

export const connectionSchema = z.object({
  url,
  verifyTls: z.boolean(),
  /** A private certificate authority, in PEM, trusted besides the public ones. */
  ca: z.string().trim().max(20_000),
  /** Only sent to change it; an empty string removes it. */
  token: z.string().trim().max(500).optional(),
});
export type ConnectionInput = z.infer<typeof connectionSchema>;
export type Connection = Omit<ConnectionInput, 'token'> & { tokenConfigured: boolean };

const list = (items: number) => z.array(z.string().trim().min(1).max(160)).max(items);
const patterns = list(80).refine((values) => values.every((value) => {
  try {
    new RegExp(value, 'i');
    return true;
  } catch {
    return false;
  }
}), 'Invalid pattern');

export const rulesSchema = z.object({
  includeSwitches: z.boolean(),
  includeFirewalls: z.boolean(),
  /** LibreNMS types, systems or hardware that count as network devices. */
  acceptedTypes: list(40),
  /** Host name patterns for devices LibreNMS does not describe well enough. */
  firewallPatterns: patterns,
  switchPatterns: patterns,
  excludedDeviceIds: list(200),
  excludedHostnames: list(200),
  staleAfterMinutes: z.number().int().min(1).max(1440),
  availabilityThresholdPct: z.number().min(1).max(100),
  /** LibreNMS group with the PDUs and UPSs, by name or id; empty finds one named like PDU. */
  powerDeviceGroup: z.string().trim().max(160),
  pduNameMarkers: list(20).min(1),
  upsNameMarkers: list(20).min(1),
  powerStaleMinutes: z.number().int().min(1).max(1440),
});
export type Rules = z.infer<typeof rulesSchema>;

export const DEFAULT_RULES: Rules = {
  includeSwitches: true,
  includeFirewalls: true,
  acceptedTypes: ['network', 'firewall', 'switch', 'wireless'],
  firewallPatterns: [],
  switchPatterns: [],
  excludedDeviceIds: [],
  excludedHostnames: [],
  staleAfterMinutes: 30,
  availabilityThresholdPct: 99,
  powerDeviceGroup: '',
  pduNameMarkers: ['pdu'],
  upsNameMarkers: ['ups', 'bat'],
  powerStaleMinutes: 15,
};

export type ScopeRule =
  | 'firewall_metadata' | 'firewall_name' | 'switch_metadata' | 'switch_name' | 'accepted_type'
  | 'excluded_pdu' | 'excluded_ups' | 'excluded_endpoint' | 'excluded_disabled' | 'excluded_ignored'
  | 'excluded_id' | 'excluded_hostname' | 'not_in_scope';

export type Role = 'switch' | 'firewall' | 'excluded';

export interface Device {
  id: string | null;
  name: string;
  hostname: string;
  ip: string | null;
  os: string;
  location: string;
  role: Role;
  rule: ScopeRule;
  down: boolean;
  lastPoll: string | null;
  availability: number | null;
}

export type Unavailable = 'not_configured' | 'unauthorized' | 'certificate' | 'unreachable' | 'bad_response' | 'empty_scope' | 'no_power_group';

export interface Finding {
  deviceId: string | null;
  name: string;
  ip: string | null;
  role: Role;
  location: string;
  state: 'down' | 'stale' | 'availability';
  since: string | null;
  availability: number | null;
}

export interface Assessment {
  status: 'healthy' | 'attention' | 'unavailable';
  reason?: Unavailable;
  listed: number;
  assessed: number;
  down: number;
  stale: number;
  lowAvailability: number;
  /** Healthy devices for which LibreNMS gave no availability figure. */
  availabilityNotReported: number;
  findings: Finding[];
}

export type ReadingState = 'ok' | 'warning' | 'critical' | 'stale' | 'unsupported' | 'unread' | 'down';

export interface Reading {
  value: number | null;
  state: ReadingState;
  direction?: 'high' | 'low';
  /** The bound of LibreNMS it went past. */
  limit?: number;
  at: string | null;
}

export type PowerStatus = 'ok' | 'warning' | 'critical' | 'unverified' | 'unsupported';

export interface PowerDevice {
  deviceId: string;
  kind: 'pdu' | 'ups';
  name: string;
  hostname: string;
  ip: string | null;
  location: string;
  status: PowerStatus;
  /** Degrees Celsius, as LibreNMS reports and limits them. */
  temperature?: Reading;
  humidity?: Reading;
  charge?: Reading;
  batteryDead?: boolean;
}

export interface Power {
  status: Exclude<PowerStatus, 'unsupported'> | 'unavailable' | 'empty';
  reason?: Unavailable;
  devices: PowerDevice[];
  /** Devices of the group that are neither PDU nor UPS by their name. */
  unrecognized: number;
}

export interface Check {
  id: string;
  at: string;
  requestedBy: string | null;
  network: Assessment;
  power: Power;
}

/** One thing wrong with a device. Temperatures, and their limits, in degrees Celsius. */
export interface Issue {
  what: 'down' | 'stale' | 'availability' | 'battery' | 'temperature' | 'humidity' | 'charge';
  state: ReadingState;
  value: number | null;
  direction?: 'high' | 'low';
  limit?: number;
}

/** A device that needs a look. */
export interface Attention {
  deviceId: string | null;
  area: 'network' | 'power';
  kind: 'switch' | 'firewall' | 'pdu' | 'ups';
  name: string;
  ip: string | null;
  location: string;
  severity: 'bad' | 'warn';
  issues: Issue[];
}

/** A check older than this says nothing about now: they run every 15 minutes. */
export const OLD_AFTER_MINUTES = 45;
export const HISTORY_DAYS = 30;

export interface DayProblem extends Attention {
  /** In how many checks of the day it was seen, the first and the last. */
  checks: number;
  from: string;
  to: string;
}

/** A day of the company, with the time zone its hours are to be shown in. */
export interface DayDetail {
  zone: string;
  problems: DayProblem[];
}

export interface DaySummary {
  day: string;
  checks: number;
  attention: number;
  unavailable: number;
  powerProblems: number;
  /** Checks with some PDU or UPS to look at. */
  powerChecks: number;
  maxTemperature: number | null;
}

export interface Overview {
  configured: boolean;
  url: string | null;
  latest: Check | null;
  /** The last check is too old to say how things are now. */
  old: boolean;
  /** `since` is null when it cannot be told; not `known` means at least since then. */
  attention: (Attention & { since: string | null; known: boolean })[];
}

export interface Preview {
  listed: number;
  included: number;
  devices: Device[];
}
