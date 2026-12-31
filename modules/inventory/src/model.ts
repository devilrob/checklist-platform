import { DEFAULT_EXCEPTION_POLICY, exceptionPolicySchema } from './exception-policy.js';
import { z } from 'zod';
import type { ConnectorStatus } from './connector-model.js';
import type { Definition } from './templates.js';
import type { Technical } from './technical.js';
import type { CoverageAction, HealthState, ScopeKey } from './scanner-health.js';

/** The systems a device can be known by. Defender and Sophos are the two accepted MDR providers. */
export const SOURCES = ['ad', 'locationLogic', 'manageEngine', 'intune', 'sophos', 'defender'] as const;
export type SourceKey = (typeof SOURCES)[number];

/** One device as one source reports it, after cleaning. */
export interface SourceRecord {
  /** The key devices are joined on: the normalized host name. */
  name: string;
  display: string;
  fqdn: string;
  os: string;
  osVersion: string;
  ips: string[];
  /** ISO time the source says the device was last active, or empty. */
  lastSeen: string;
  user: string;
  type: string;
  model: string;
  manufacturer: string;
  serial: string;
  assetTag: string;
  /** Location Logic only: the other rows the file had under this name. */
  also?: { type: string; ip: string }[];
  /** The number the system knows it by, to ask about it alone. */
  ref?: string;
  /** What the list itself says of its hardware. */
  technical?: Technical;
  /** What it said when asked about it alone, and when. */
  facts?: { data: Technical; at: string };
}

export type Field = keyof Omit<SourceRecord, 'name' | 'display' | 'ips' | 'also' | 'ref' | 'technical' | 'facts'> | 'host' | 'ip';

/**
 * Column headers each source's exports use (lower case). `host` is required. The first alias found wins,
 * so a more specific header goes first.
 */
export const SOURCE_COLUMNS: Record<SourceKey, Partial<Record<Field, string[]>>> = {
  ad: {
    host: ['name'], fqdn: ['dns host name', 'dnshostname'], os: ['operating system', 'operatingsystem'], ip: ['ipv4 address', 'ipv4address'],
    user: ['description'], lastSeen: ['last logon timestamp', 'lastlogondate', 'last logon date', 'when changed'],
  },
  locationLogic: {
    host: ['asset / device name', 'asset device name', 'computer list', 'device name', 'asset name', 'host name', 'hostname'], os: ['operating system'],
    ip: ['ip address 1', 'ip address', 'ip'], manufacturer: ['manufacturer'], model: ['model'], user: ['employee full name'], serial: ['serial number'], assetTag: ['service / tag ref', 'asset tag'],
    type: ['type', 'device type', 'asset type'],
  },
  manageEngine: {
    host: ['computer name'], fqdn: ['computer fqdn'], os: ['operating system'], osVersion: ['os version'], ip: ['ip address'], model: ['device model'],
    lastSeen: ['last scan time', 'last successful scan', 'last seen', 'last updated', 'last contact time', 'modified time'],
  },
  intune: {
    host: ['device name'], os: ['os'], osVersion: ['os version'], user: ['primary user upn'], lastSeen: ['last check-in'], serial: ['serial number'],
  },
  sophos: { host: ['name'], os: ['operating system', 'os'], ip: ['ip address', 'ipv4 address', 'ip'], lastSeen: ['last active'] },
  defender: { host: ['device name'], os: ['os platform'], lastSeen: ['last seen'] },
};

/** Columns kept apart from the rest: they say what a computer is made of, never what it is taken for. */
export const TECHNICAL_COLUMNS: Partial<Record<SourceKey, { ref: string[]; technical: Partial<Record<keyof Technical, string[]>> }>> = {
  manageEngine: { ref: ['resource id'], technical: { mac: ['mac address'] } },
  intune: { ref: ['device id'], technical: { maker: ['manufacturer'], model: ['model'], mac: ['wi-fi mac'], disk: ['storage'] } },
};

export type MatrixKey = 'laptop' | 'workstation' | 'pos' | 'physical_server' | 'virtual_server' | 'network' | 'peripheral' | 'ups_pdu' | 'esxi_appliance' | 'unknown';
export const MATRIX_KEYS: MatrixKey[] = ['laptop', 'workstation', 'pos', 'physical_server', 'virtual_server', 'network', 'peripheral', 'ups_pdu', 'esxi_appliance', 'unknown'];
/** What a device must be present in. MDR is satisfied by either Sophos or Defender. */
export const EXPECTED_COLUMNS = ['locationLogic', 'ad', 'manageEngine', 'intune', 'mdr'] as const;
export type ExpectedColumn = (typeof EXPECTED_COLUMNS)[number];
/** Where a device can be missing from. With the list made from the register, this application is the inventory, in the place of Location Logic. */
export const GAPS = ['register', ...EXPECTED_COLUMNS] as const;
export type Gap = (typeof GAPS)[number];
export const gapsOf = (alone: boolean): Gap[] => GAPS.filter((gap) => gap !== (alone ? 'locationLogic' : 'register'));
export type Expectations = Record<MatrixKey, Record<ExpectedColumn, boolean>>;

const row = (locationLogic: boolean, ad: boolean, manageEngine: boolean, intune: boolean, mdr: boolean) => ({ locationLogic, ad, manageEngine, intune, mdr });
export const DEFAULT_EXPECTATIONS: Expectations = {
  laptop: row(true, true, true, true, true),
  workstation: row(true, true, true, true, true),
  pos: row(true, true, true, false, true),
  physical_server: row(true, true, false, false, false),
  virtual_server: row(true, true, false, false, false),
  network: row(false, false, false, false, false),
  peripheral: row(false, false, false, false, false),
  ups_pdu: row(false, false, false, false, false),
  esxi_appliance: row(true, false, false, false, false),
  unknown: row(false, false, false, false, false),
};

export const expectationsSchema = z.object(Object.fromEntries(MATRIX_KEYS.map((key) => [key, z.object(Object.fromEntries(EXPECTED_COLUMNS.map((column) => [column, z.boolean()])))]))) as unknown as z.ZodType<Expectations>;

export const NOTE_STATUSES = ['Needs Review', 'Approved Exception'] as const;
export type NoteStatus = (typeof NOTE_STATUSES)[number];
export const MAX_NOTE_LENGTH = 5000;
/** The kinds of gap a note can be about, under V7's names. "Missing Systems" is several at once. */
export const NOTE_ISSUES = ['Missing Intune', 'Missing MDR', 'Missing ManageEngine', 'Missing AD', 'Missing Location Logic', 'No Valid IP', 'Missing Systems'] as const;
/** The company says what it asks for about its inventory once, whichever it is. */
export const UNREGISTERED = 'Missing Registration';
export type NoteIssue = (typeof NOTE_ISSUES)[number] | typeof UNREGISTERED;
export const noteIssuesOf = (alone: boolean): NoteIssue[] => NOTE_ISSUES.map((issue) => (alone && issue === policyOf(UNREGISTERED) ? UNREGISTERED : issue));
export const policyOf = (issue: NoteIssue): (typeof NOTE_ISSUES)[number] => (issue === UNREGISTERED ? 'Missing Location Logic' : issue);

const threshold = z.number().int().min(0).max(100);
export const notePolicySchema = z.object({
  /** The report is not produced while a required note is missing. */
  requireBeforeReport: z.boolean(),
  /** An approved exception no longer counts as open. */
  excludeApproved: z.boolean(),
  required: z.array(z.enum(NOTE_ISSUES)),
  /** The gaps that count in the summary and the action lists. */
  priority: z.array(z.enum(NOTE_ISSUES)),
  thresholds: z.object({ intune: threshold, mdr: threshold, ipReadiness: threshold }),
});
export type NotePolicy = z.infer<typeof notePolicySchema>;
export const DEFAULT_NOTE_POLICY: NotePolicy = {
  requireBeforeReport: true,
  excludeApproved: true,
  required: ['Missing Intune', 'Missing MDR', 'Missing ManageEngine', 'Missing AD'],
  priority: [...NOTE_ISSUES],
  thresholds: { intune: 95, mdr: 95, ipReadiness: 95 },
};

export interface NoteEntry {
  key: string;
  assetKey: string;
  device: string;
  subClass: string;
  os: string;
  ip: string;
  issues: NoteIssue[];
  problem: string;
  status: NoteStatus;
  note: string;
  updatedBy: string;
  updatedAt: string;
  suggestion: string;
  satisfied: boolean;
  required: boolean;
  closed: boolean;
  inSummary: boolean;
  stale: boolean;
  claimsCoverage: boolean;
}

/** Greenbone, and the month reports are for: the company's, not the one of whoever looks. */
export interface ScannerAnswer {
  scanner: ScannerStatus | null;
  /** `YYYY-MM` */
  month: string;
  zone: string;
}

export interface NotesAnswer {
  items: NoteEntry[];
  /** Notes kept for devices that have no gap now. */
  resolved: { noteKey: string; device: string; problem: string; status: NoteStatus; note: string; updatedBy: string; updatedAt: string; archived: boolean }[];
  missingRequired: number;
  blocksReport: boolean;
}

export const REPORT_PROFILES = ['executive', 'audit', 'custom'] as const;
export type ReportProfile = (typeof REPORT_PROFILES)[number];
export const REPORT_SECTIONS = ['summary', 'actions', 'coverage', 'exceptions', 'health', 'topOpen'] as const;
export type ReportSection = (typeof REPORT_SECTIONS)[number];
export const DEFAULT_REPORT = {
  recipients: [] as string[], cc: [] as string[], subject: '', profile: 'executive' as ReportProfile, topOpenLimit: 5, link: false, publicBaseUrl: '', attach: true, maxAttachmentMb: 10, autoSend: false, dayOfMonth: 1,
  sections: { summary: true, actions: true, coverage: true, exceptions: true, health: true, topOpen: true },
};
const email = z.string().trim().max(254).regex(/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/, 'invalid_email');

const days = () => z.number().int().min(1).max(3650);
export const DEFAULT_EVIDENCE_DAYS = { workstation: 14, server: 14, network: 30, pos: 14, other: 30 };
export const DEFAULT_SCANNER_HEALTH = { dropPercent: 50, dropHosts: 25, history: 5, durationFactor: 3 };

export const settingsSchema = z.object({
  /** A device not seen by a source for this long still counts as present there, but is flagged. */
  staleDays: z.number().int().min(1).max(3650),
  expectations: expectationsSchema,
  /** Regular expressions on the upper-case host name, used only when neither type nor OS says what a device is. */
  hostnamePatterns: z.object({
    laptop: z.array(z.string().max(100)).max(20),
    workstation: z.array(z.string().max(100)).max(20),
    server: z.array(z.string().max(100)).max(20),
    pos: z.array(z.string().max(100)).max(20),
  }),
  /** A device only Intune or Defender knows may still be listed. */
  includeIntuneOnly: z.boolean(),
  includeDefenderOnly: z.boolean(),
  /** Uploads older than this are removed, always keeping the newest of each source. */
  retentionDays: z.number().int().min(7).max(3650),
  /** Optional sheets of the Excel report. */
  workbook: z.object({ actionSheets: z.boolean(), debug: z.boolean() }).default({ actionSheets: true, debug: false }),
  notes: notePolicySchema.default(DEFAULT_NOTE_POLICY),
  /** The monthly report by email: who gets it, which parts the message tells, and whether the workbook goes with it. */
  report: z.object({
    recipients: z.array(email).max(20),
    cc: z.array(email).max(20).default([]),
    /** The subject; {month} and {year} are filled in. Empty is the usual one. */
    subject: z.string().trim().max(150).default(''),
    /** Which parts the message tells: a set one, or the ones chosen below. */
    profile: z.enum(REPORT_PROFILES).default('executive'),
    topOpenLimit: z.number().int().min(1).max(25).default(5),
    /** A link to the reports screen, which asks for sign-in, instead of or beside the file. */
    link: z.boolean().default(false),
    publicBaseUrl: z.string().trim().max(200).refine((value) => value === '' || /^https?:\/\/[^\s]+$/.test(value), 'invalid_url').default(''),
    attach: z.boolean(),
    maxAttachmentMb: z.number().int().min(1).max(25),
    /** Build and send it by itself, once a month, from this day on. */
    autoSend: z.boolean(),
    dayOfMonth: z.number().int().min(1).max(28),
    sections: z.object({ summary: z.boolean(), actions: z.boolean(), coverage: z.boolean(), exceptions: z.boolean(), health: z.boolean(), topOpen: z.boolean() }),
  }).default(DEFAULT_REPORT),
  /** What happens with a device the scanner did not cover, by the way it was not covered. */
  exceptionPolicy: exceptionPolicySchema.default(DEFAULT_EXCEPTION_POLICY),
  vulnerabilities: z.object({
    /** A scanner result below this quality of detection is not recorded as a finding. */
    minQod: z.number().int().min(0).max(100),
    /** Reports in a row that must lack a finding, on a host they looked at, before it counts as fixed. */
    confirmations: z.number().int().min(1).max(10),
    /** Days to fix a finding from when it was first seen (or came back), per severity. */
    slaDays: z.object({ critical: z.number().int().min(1).max(3650), high: z.number().int().min(1).max(3650), medium: z.number().int().min(1).max(3650), low: z.number().int().min(1).max(3650) }),
    /** The share of the term after which a finding shows as due soon. */
    warnPercent: z.number().int().min(1).max(99),
    /** The longest a risk acceptance may last. */
    riskMaxDays: z.number().int().min(1).max(3650),
    /** How old a device's newest scan may be before it counts as stale, by kind of device. */
    evidenceDays: z.object({ workstation: days(), server: days(), network: days(), pos: days(), other: days() }).default(DEFAULT_EVIDENCE_DAYS),
    /** When a report is much smaller than the task usually gives, the scanner is not trusted to say a device was missed. */
    /** A scan task pinned to a kind of device, when counting its hosts would guess wrong. Keyed by the task id. */
    taskScopes: z.record(z.string().max(100), z.enum(['workstation', 'server', 'network', 'pos', 'other'])).refine((value) => Object.keys(value).length <= 200, 'too_many').default({}),
    /** A device whose kind of scan evidence differs from what its class implies, with the reason, keyed by the device key. */
    deviceScopes: z.record(z.string().max(200), z.object({ scope: z.enum(['workstation', 'server', 'network', 'pos', 'other']), reason: z.string().trim().min(3).max(300) })).refine((value) => Object.keys(value).length <= 500, 'too_many').default({}),
    scannerHealth: z.object({ dropPercent: z.number().int().min(1).max(99), dropHosts: z.number().int().min(1).max(100_000), history: z.number().int().min(1).max(20), durationFactor: z.number().min(2).max(20).default(3) }).default(DEFAULT_SCANNER_HEALTH),
  }),
});
export type Settings = z.infer<typeof settingsSchema>;
export const SETTINGS_KEY = 'inventory.settings';
export const DEFAULT_SETTINGS: Settings = {
  staleDays: 30,
  expectations: DEFAULT_EXPECTATIONS,
  hostnamePatterns: { laptop: ['^LPT', '^LT-'], workstation: ['^WS-', '^PC-'], server: ['^SRV-', '^VM-'], pos: ['^POS-'] },
  includeIntuneOnly: true,
  includeDefenderOnly: true,
  retentionDays: 180,
  workbook: { actionSheets: true, debug: false },
  notes: DEFAULT_NOTE_POLICY,
  report: DEFAULT_REPORT,
  exceptionPolicy: DEFAULT_EXCEPTION_POLICY,
  vulnerabilities: { minQod: 70, confirmations: 2, slaDays: { critical: 7, high: 30, medium: 90, low: 180 }, warnPercent: 80, riskMaxDays: 365, evidenceDays: DEFAULT_EVIDENCE_DAYS, taskScopes: {}, deviceScopes: {}, scannerHealth: DEFAULT_SCANNER_HEALTH },
};

export const sourceParam = z.enum(SOURCES);
export const PAGE_SIZE = 50;

/** Reasons a file is refused, as codes the screen words. */
export type FileRefusal = 'file_required' | 'file_too_large' | 'unreadable' | 'wrong_columns' | 'no_devices' | 'too_many_rows' | 'encoding' | 'not_a_report' | 'report_not_finished' | 'no_task' | 'no_scan_date';

export interface SnapshotInfo {
  id: string;
  source: SourceKey;
  fileName: string;
  uploadedBy: string;
  at: string;
  rowsRead: number;
  kept: number;
  /** Rows with data but no usable device name. */
  dropped: number;
  /** Devices that appeared more than once in the file. */
  repeated: number;
  /** The older of two copies of a device was kept because the file's own dates said so, or the same name had two domains. */
  warnings: string[];
}

export interface SourceStatus {
  source: SourceKey;
  /** The columns the file needs, so the screen can say what is missing. */
  required: string[];
  current: SnapshotInfo | null;
  /** The current upload is older than the stale limit. */
  stale: boolean;
  /** The limit that "stale" was judged against. */
  staleDays: number;
  /** Set when the source is read by itself. */
  automatic?: ConnectorStatus | null;
}

export type AssetClass = 'endpoint' | 'server' | 'network' | 'peripheral' | 'unknown';
export interface Asset {
  key: string;
  name: string;
  /** The other names a person said are this device's too. */
  names?: string[];
  /** Which sources know the device, with when each last saw it. */
  presence: Partial<Record<SourceKey, { lastSeen: string; stale: boolean }>>;
  mdr: '' | 'Sophos' | 'Defender' | 'Sophos + Defender';
  /** A Sophos record with a name that looks like this one: for a person to check, never joined. */
  possibleSophos: string;
  os: string;
  osSource: SourceKey | '';
  osConflict: boolean;
  ip: string;
  /** Every address any source gives it, the chosen one included. */
  ips: string[];
  ipSource: SourceKey | '';
  ipValidation: 'OK' | 'From AD' | 'From Location Logic' | 'From register' | 'Missing';
  assetClass: AssetClass;
  subClass: string;
  matrixKey: MatrixKey;
  isServer: boolean;
  evidence: string;
  confidence: number;
  expected: Gap[];
  missing: Gap[];
  staleIn: SourceKey[];
  user: string;
  model: string;
  serial: string;
  /** Equipment no system manages, known only by Location Logic or by the register: listed, with nothing expected of it. */
  network: boolean;
  /** Counts in the monthly report, its notes and the coverage of the scans; a template can say no. */
  counted: boolean;
  /** The device in the register, once the list is made from it. */
  deviceId: string | null;
  /** The picture of its template, when it is in the register. */
  icon: Definition['icon'] | null;
  /** Something that has an address: a monitor registered here has none, and does not lack it. */
  addressed: boolean;
  /** The list is made from the register and only the systems know this device. */
  unregistered: boolean;
  /** When it was deleted here, if the systems still report it. */
  deletedAt: string | null;
}

/** The kinds of device a person tells apart at a glance; several rows of the matrix can be one of them. */
export const KINDS = ['laptop', 'workstation', 'server', 'pos', 'network', 'printer', 'unknown'] as const;
export type Kind = (typeof KINDS)[number];
const KIND_OF: Record<MatrixKey, Kind> = {
  laptop: 'laptop', workstation: 'workstation', pos: 'pos', physical_server: 'server', virtual_server: 'server', esxi_appliance: 'server', network: 'network', ups_pdu: 'network', peripheral: 'printer', unknown: 'unknown',
};
export const kindOf = (asset: Pick<Asset, 'matrixKey'>): Kind => KIND_OF[asset.matrixKey];

export type Issue = 'missing' | 'stale' | 'osConflict' | 'noIp' | 'unknownClass';
export const ISSUES: Issue[] = ['missing', 'stale', 'osConflict', 'noIp', 'unknownClass'];

export interface AssetPage {
  /** The list is the one kept here: this application is one more system, in the place of Location Logic. */
  alone: boolean;
  items: Asset[];
  total: number;
  page: number;
  pageSize: number;
  /** Counts over every device (not just this page), so the screen can show the whole picture. */
  summary: {
    devices: number;
    bySource: Record<SourceKey, number>;
    byClass: Record<AssetClass, number>;
    byIssue: Record<Issue, number>;
    /** Devices with at least one issue. */
    withIssue: number;
    /** Devices that need a source and lack it, per source. */
    missingBy: Record<Gap, number>;
  };
  /** Devices of each kind among the ones the other filters leave. */
  byKind: Record<Kind, number>;
  /** Sources with no upload at all: a gap the numbers cannot show. */
  empty: SourceKey[];
}

export interface ReportInfo {
  id: string;
  taskId: string;
  taskName: string;
  scanEnd: string;
  fileName: string;
  uploadedBy: string;
  at: string;
  hosts: number;
  hostsComplete: boolean;
  resultCount: number;
  outcome: Record<string, number>;
  /** From the scan start to its end, when the report says both. */
  durationSeconds: number | null;
  severity: Record<string, number>;
}

export interface FindingView {
  id: string;
  assetKey: string;
  hostname: string;
  ip: string;
  title: string;
  oid: string;
  port: string;
  protocol: string;
  severity: number;
  bucket: 'critical' | 'high' | 'medium' | 'low';
  cves: string[];
  summary: string;
  solution: string;
  status: string;
  firstSeen: string;
  lastSeen: string;
  assigneeId: string | null;
  assigneeName: string | null;
  risk: { status: 'pending' | 'approved'; requestedBy: string; justification: string; controls: string; expiresAt: string; approvedBy?: string; approvedAt?: string } | null;
  sla: { state: 'on_track' | 'due_soon' | 'overdue' | 'paused' | 'closed'; dueAt: string };
  inInventory: boolean;
}

export interface FindingPage {
  items: FindingView[];
  total: number;
  page: number;
  pageSize: number;
  /** Over the findings a scan of the month looked for; `earlierOpen` are the open ones no scan of the month looked for. */
  summary: { byStatus: Record<string, number>; byBucket: Record<string, number>; overdue: number; unassigned: number; open: number; earlierOpen: number };
  month: string;
}

export interface FindingDetail {
  finding: FindingView & { evidence: { details: string; ticket: string; by: string; at: string }[] };
  events: { at: string; actor: string; rule: string; from: string | null; to: string; detail: Record<string, unknown> }[];
}

export type CoverageState = 'clean' | 'findings' | 'stale' | 'not_scanned' | 'unknown';
export const COVERAGE_STATES: CoverageState[] = ['clean', 'findings', 'stale', 'not_scanned', 'unknown'];
export interface CoverageRow {
  key: string;
  name: string;
  ip: string;
  assetClass: string;
  state: CoverageState;
  scannedAt: string | null;
  activeFindings: number;
  bySeverity: Record<Bucket, number>;
  /** The kind of device the evidence age is judged by. */
  scope: ScopeKey;
  /** What to do about it. */
  action: CoverageAction;
  /** The scan task whose newest report named the device, and the name or address the report gave it. */
  task: string;
  reportHost: string;
  /** The sources that still see the device. With no valid scan, a device alive somewhere deserves a look. */
  activeIn: SourceKey[];
  attention: boolean;
  /** Report hosts nobody claimed that might be this device; only for one with no valid scan. */
  candidates: string[];
  /** Its last scan ended in the month looked at. Without this the state is never "clean" or "findings". */
  scannedThisMonth: boolean;
}
/** How Greenbone stands, for the people who only see the inventory. */
export interface ScannerStatus {
  state: 'ok' | 'failed' | 'empty' | 'stale';
  enabled: boolean;
  automatic: ConnectorStatus | null;
  month: string;
  /** Tasks with a scan ended in the month. */
  counted: number;
  latestScan: string | null;
}
export interface ScannerRow { taskId: string; taskName: string; scope: ScopeKey; state: HealthState; hosts: number; usual: number | null; scanEnd: string }
export interface CoveragePage {
  items: CoverageRow[];
  total: number;
  page: number;
  pageSize: number;
  summary: Record<CoverageState, number>;
  /** By kind of device: listed, with a valid scan, and scanner health. */
  byScope: { scope: ScopeKey; devices: number; scanned: number; health: HealthState }[];
  /** The newest scan end among the devices, and how many reports it rests on. */
  latestScan: string | null;
  reports: number;
  scanners: ScannerRow[];
  /** The month looked at, `YYYY-MM`: only scans that ended in it count. */
  month: string;
  /** Tasks whose newest scan ended in another month: they do not count. */
  leftOut: ScannerRow[];
  /** Hosts a report scanned that no inventory device matches. */
  unmatched: { ip: string; hostname: string; scannedAt: string; reason: 'none' | 'review' }[];
}

export const BUCKETS = ['critical', 'high', 'medium', 'low'] as const;
export type Bucket = (typeof BUCKETS)[number];

/** The report settings with whatever an older save did not have. */
export const reportOf = (settings: Pick<Settings, 'report'>): Settings['report'] => ({ ...DEFAULT_REPORT, ...settings.report });

const EXECUTIVE_SECTIONS: Settings['report']['sections'] = { summary: true, actions: true, coverage: true, exceptions: true, health: false, topOpen: true };
/** The parts of the message under each profile; a custom one tells the parts chosen. */
export function sectionsOf(report: Settings['report']): Settings['report']['sections'] {
  if (report.profile === 'executive') return EXECUTIVE_SECTIONS;
  if (report.profile === 'audit') return { summary: true, actions: true, coverage: true, exceptions: true, health: true, topOpen: true };
  return report.sections;
}
