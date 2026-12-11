import { z } from 'zod';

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
}

export type Field = keyof Omit<SourceRecord, 'name' | 'display' | 'ips'> | 'host' | 'ip';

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
    ip: ['ip address 1', 'ip address', 'ip'], manufacturer: ['manufacturer'], model: ['model'], user: ['employee full name'], assetTag: ['service / tag ref'],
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

export type MatrixKey = 'laptop' | 'workstation' | 'pos' | 'physical_server' | 'virtual_server' | 'network' | 'peripheral' | 'ups_pdu' | 'esxi_appliance' | 'unknown';
export const MATRIX_KEYS: MatrixKey[] = ['laptop', 'workstation', 'pos', 'physical_server', 'virtual_server', 'network', 'peripheral', 'ups_pdu', 'esxi_appliance', 'unknown'];
/** What a device must be present in. MDR is satisfied by either Sophos or Defender. */
export const EXPECTED_COLUMNS = ['locationLogic', 'ad', 'manageEngine', 'intune', 'mdr'] as const;
export type ExpectedColumn = (typeof EXPECTED_COLUMNS)[number];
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
};

export const sourceParam = z.enum(SOURCES);
export const PAGE_SIZE = 50;

/** Reasons a file is refused, as codes the screen words. */
export type FileRefusal = 'file_required' | 'file_too_large' | 'unreadable' | 'wrong_columns' | 'no_devices' | 'too_many_rows' | 'encoding';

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
}

export type AssetClass = 'endpoint' | 'server' | 'network' | 'peripheral' | 'unknown';
export interface Asset {
  key: string;
  name: string;
  /** Which sources know the device, with when each last saw it. */
  presence: Partial<Record<SourceKey, { lastSeen: string; stale: boolean }>>;
  mdr: '' | 'Sophos' | 'Defender' | 'Sophos + Defender';
  os: string;
  osSource: SourceKey | '';
  osConflict: boolean;
  ip: string;
  ipSource: SourceKey | '';
  ipValidation: 'OK' | 'From AD' | 'From Location Logic' | 'Missing';
  assetClass: AssetClass;
  subClass: string;
  matrixKey: MatrixKey;
  isServer: boolean;
  evidence: string;
  confidence: number;
  expected: ExpectedColumn[];
  missing: ExpectedColumn[];
  staleIn: SourceKey[];
  user: string;
  model: string;
  serial: string;
}

export type Issue = 'missing' | 'stale' | 'osConflict' | 'noIp' | 'unknownClass';
export const ISSUES: Issue[] = ['missing', 'stale', 'osConflict', 'noIp', 'unknownClass'];

export interface AssetPage {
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
    /** Devices that need a source and lack it, per source. */
    missingBy: Record<ExpectedColumn, number>;
  };
  /** Sources with no upload at all: a gap the numbers cannot show. */
  empty: SourceKey[];
}
