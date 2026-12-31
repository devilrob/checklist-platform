import { type Asset, type Gap, gapsOf, type NoteIssue, type NotePolicy, policyOf, type SourceKey, UNREGISTERED } from './model.js';
import { NO_IP, type NoteItem, SEVERAL, SYSTEMS } from './notes.js';

/**
 * What the report says, as V7 says it: the device sheet, the network sheet, the summary and the action
 * lists, with the notes and approved exceptions of each device.
 */
export type Cell = string | number | { link: string } | null;
export interface Section {
  title: string;
  group: string;
  headers: string[];
  rows: Cell[][];
}
export interface ActionSheet {
  name: string;
  headers: string[];
  rows: Cell[][];
}

export const DEVICE_SHEET = 'WS VM SRV LPT POS Devices';
export const NETWORK_SHEET = 'Network Infrastructure';
export const DEVICE_HEADERS = ['Computer List', 'Active Directory', 'Location Logic', 'MDR', 'Manage Engine', 'Intune', 'OS', 'Device Type', 'IP Address', 'IP Source', 'IP Validation', 'VA Findings', 'Notes'];
export const NETWORK_HEADERS = ['Network List', 'Location Logic', 'IP Address', 'VA Findings', 'Notes'];
/** Once the devices are registered here, the register takes the column of Location Logic. */
const REGISTER = 'Inventory Register';
export const headersOf = (headers: string[], registered = false) => (registered ? headers.map((header) => (header === 'Location Logic' ? REGISTER : header)) : headers);

export interface NetworkLine {
  key: string;
  name: string;
  ip: string;
}

export interface ReportInput {
  assets: Asset[];
  network: NetworkLine[];
  /** The devices come from the register and not from Location Logic. */
  registered?: boolean;
  /** Devices with a finding that is not remediated, or null when no scan report was ever loaded. */
  withFindings: Set<string> | null;
  /** The addresses those findings were seen on. */
  findingAddresses: Set<string>;
  /** What a scan of the month looked at. Without one, no finding means nothing. */
  scanned: { keys: Set<string>; addresses: Set<string> };
  /** Each device with something missing, with its note. */
  notes: NoteItem[];
  policy: NotePolicy;
}

const TYPE_LABELS: Record<string, string> = {
  laptop: 'Laptop', workstation: 'Workstation', pos: 'POS', virtual_server: 'Virtual Server', physical_server: 'Physical Server', linux: 'Linux Server', esxi: 'ESXi Host',
  network_appliance: 'Network Appliance', switch: 'Switch', firewall: 'Firewall', router: 'Router', access_point: 'Access Point', controller: 'Controller',
  ups: 'UPS', pdu: 'PDU', ups_pdu: 'UPS / PDU', peripheral: 'Peripheral', printer: 'Printer', scanner: 'Scanner', other: 'Unknown',
};
export const typeLabel = (subClass: string) => TYPE_LABELS[subClass] ?? subClass;

const MDR_LABELS: Record<Asset['mdr'], string> = { '': '', Sophos: 'Sophos', Defender: 'Microsoft Defender', 'Sophos + Defender': 'Sophos + Microsoft Defender' };
const IP_SOURCES: Record<SourceKey | '', string> = { ad: 'AD', locationLogic: 'LL', manageEngine: 'ME', intune: 'Intune', sophos: 'Sophos', defender: 'Defender', '': '' };
const IP_CHECKS: Record<Asset['ipValidation'], string> = { OK: 'OK', 'From AD': 'From AD', 'From Location Logic': 'From LL', 'From register': 'From Register', Missing: 'Missing' };

const finding = (withFindings: ReportInput['withFindings'], scanned: Set<string>, key: string, ip: string) => {
  if (!ip) return 'No valid IP for finding match';
  if (!withFindings) return 'No Findings Data';
  return withFindings.has(key) ? 'Finding Match' : scanned.has(key) ? 'No Finding Match' : 'Not Scanned This Month';
};

/** Every device of the main sheet: network-only equipment is on its own sheet. */
const listed = (assets: Asset[]) => assets.filter((asset) => !asset.network);

export function deviceRows({ assets, withFindings, scanned, notes, registered }: ReportInput): Cell[][] {
  const written = new Map(notes.filter((item) => item.satisfied).map((item) => [item.asset.key, item.note]));
  return listed(assets).map((asset) => [
    asset.name, asset.presence.ad ? 'AD' : null, (registered ? asset.deviceId && 'Yes' : asset.presence.locationLogic && 'LL') || null, MDR_LABELS[asset.mdr] || null, asset.presence.manageEngine ? 'ME' : null,
    asset.presence.intune ? 'Yes' : null, asset.os || null, typeLabel(asset.subClass), asset.ip || null, asset.ipValidation === 'From register' ? 'Register' : IP_SOURCES[asset.ipSource] || null, IP_CHECKS[asset.ipValidation],
    finding(withFindings, scanned.keys, asset.key, asset.ip), written.get(asset.key) ?? null,
  ]);
}

// A network row is one unit with its own address, as V7 matches it: another unit of the same name does not count for it.
export const networkRows = ({ network, withFindings, findingAddresses, scanned, registered }: ReportInput): Cell[][] =>
  network.map((row) => [row.name || null, registered ? 'Yes' : 'LL', row.ip || null, finding(withFindings && findingAddresses, scanned.addresses, row.ip, row.ip), null]);

const percent = (part: number, whole: number) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : '0.0%');
const DEFAULT_TARGET = 95;
const alert = (ratio: number, target = DEFAULT_TARGET) => (ratio >= target / 100 ? 'Within Target' : ratio >= Math.max(0, target - 15) / 100 ? 'Warning' : 'High Attention');
const APPROVED = 'Approved Exception';
const APPROVED_SHEET = 'Action - Approved Exceptions';

const APPROVED_HEADERS = ['Device', 'Device Type', 'OS', 'IP', 'Missing Systems / Problems', 'Status', 'Notes', 'Updated By', 'Updated At'];
const ACTION_HEADERS = [...APPROVED_HEADERS, 'Include In Summary'];
const approvedRow = (item: NoteItem): Cell[] => [
  item.asset.name, typeLabel(item.asset.subClass), item.asset.os || null, item.asset.ip || null, item.problem, item.status, item.note || null, item.updatedBy || null, item.updatedAt || null,
];
const actionRow = (item: NoteItem): Cell[] => [...approvedRow(item), 'Yes'];
const byName = (items: NoteItem[]) => [...items].sort((a, b) => a.asset.name.localeCompare(b.asset.name));

function bucketOs(os: string): string {
  const low = os.toLowerCase();
  if (low.includes('mac') || low.includes('os x') || low.includes('darwin')) return 'macOS';
  // Before the server word: "Ubuntu Server" is Linux.
  if (['linux', 'ubuntu', 'centos', 'debian', 'fedora', 'rhel', 'red hat', 'suse'].some((word) => low.includes(word))) return 'Linux';
  if (low.includes('server')) return 'Windows Server';
  return low.includes('windows') ? 'Windows' : 'Other';
}

const counted = (values: string[]) => {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
};

export function actionSheets(input: ReportInput): ActionSheet[] {
  const items = byName(input.notes);
  const open = items.filter((item) => item.inSummary);
  const sheet = (issue: NoteIssue, chosen: NoteItem[]) => ({ name: `Action - ${issue}`, headers: ACTION_HEADERS, rows: chosen.map(actionRow) });
  return [
    ...(['Missing Intune', 'Missing MDR', 'Missing ManageEngine', 'Missing AD', 'Missing Location Logic', UNREGISTERED, NO_IP] as const).map((issue) => sheet(issue, open.filter((item) => item.issues.includes(issue)))),
    sheet(SEVERAL, open.filter((item) => item.issues.length > 1)),
    { name: APPROVED_SHEET, headers: APPROVED_HEADERS, rows: items.filter((item) => item.status === APPROVED).map(approvedRow) },
  ].filter((found) => found.rows.length);
}

export function summary(input: ReportInput, actions: ActionSheet[], extra: { findings: Cell[][]; findingRows: number; coverageRows: number }): Section[] {
  const endpoints = listed(input.assets);
  const items = byName(input.notes);
  const open = items.filter((item) => item.inSummary);
  const approved = items.filter((item) => item.status === APPROVED);
  const total = endpoints.length + input.network.length;
  const withIp = endpoints.filter((asset) => asset.ip).length + input.network.filter((row) => row.ip).length;
  const rowsOf = (name: string) => actions.find((sheet) => sheet.name === name)?.rows.length ?? 0;
  const link = (name: string, count: number): Cell => (count ? { link: name } : 'None');
  const { thresholds, priority } = input.policy;
  const targets: Partial<Record<NoteIssue, number>> = { 'Missing Intune': thresholds.intune, 'Missing MDR': thresholds.mdr, 'No Valid IP': thresholds.ipReadiness };

  const coverage = SYSTEMS.filter((system) => gapsOf(input.registered ?? false).includes(system.column)).map((system) => {
    const eligible = endpoints.filter((asset) => asset.expected.includes(system.column));
    const withIt = items.filter((item) => item.issues.includes(system.issue));
    const openCount = withIt.filter((item) => item.status !== APPROVED).length;
    const exceptions = withIt.length - openCount;
    const installed = eligible.filter((asset) => !asset.missing.includes(system.column)).length;
    const handled = eligible.length - openCount;
    return {
      ...system, eligible: eligible.length, open: openCount, exceptions, installed, shown: percent(handled, eligible.length),
      alert: eligible.length ? alert(handled / eligible.length, targets[system.issue]) : 'Not Evaluated',
    };
  });
  const by = (column: Gap) => coverage.find((entry) => entry.column === column)!;

  const snapshot: Cell[][] = [
    ['Total Estate', total, 'Info'], ['Endpoint Devices', endpoints.length, 'Info'], ['Network Infrastructure', input.network.length, 'Info'],
    ['Endpoints Requiring Platform Review', open.length, open.length ? 'Action Required' : 'Within Target'],
    // As V7 counts them: each gap once, and once more for a device with several.
    ['Platform Issue-Category Occurrences', actions.filter((sheet) => sheet.name !== APPROVED_SHEET && priority.some((issue) => sheet.name === `Action - ${issue}` || (issue === policyOf(UNREGISTERED) && sheet.name === `Action - ${UNREGISTERED}`))).reduce((sum, sheet) => sum + sheet.rows.length, 0), 'Info'],
    ['Approved Endpoint Exceptions', approved.length, 'Info'],
    ['IP Readiness', percent(withIp, total), alert(total ? withIp / total : 0, thresholds.ipReadiness)],
    ...(['intune', 'mdr', 'manageEngine', 'ad', input.registered ? 'register' : 'locationLogic'] as const).map((column): Cell[] => [`${by(column).name} Actionable Coverage`, by(column).shown, by(column).alert]),
  ];

  const queue: [string, string, string, string][] = [
    ['Endpoint / MDM', 'Missing Intune', 'Missing eligible Windows endpoints', 'Endpoint / MDM'],
    ['Endpoint Security', 'Missing MDR', 'Missing MDR eligible assets', 'Endpoint Security'],
    ['Endpoint Management', 'Missing ManageEngine', 'Missing ManageEngine expected assets', 'Endpoint Management'],
    ['Directory', 'Missing AD', 'Missing Active Directory expected assets', 'Identity / Directory'],
    input.registered ? ['Asset Repository', UNREGISTERED, 'Devices not registered in the inventory', 'Asset Management'] : ['Asset Repository', 'Missing Location Logic', 'Missing Location Logic expected assets', 'Asset Management'],
    ['IP Quality', NO_IP, 'Endpoint items without valid IP', 'Asset Owners'],
    ['Inventory Quality', SEVERAL, 'Expected endpoint systems missing', 'IT Operations'],
  ];
  const queueRows = queue.filter(([, issue]) => priority.includes(policyOf(issue as NoteIssue))).map(([area, issue, label, owner]): Cell[] => {
    const sheetName = `Action - ${issue}`;
    const count = rowsOf(sheetName);
    const system = coverage.find((entry) => entry.issue === issue);
    const exceptions = approved.filter((item) => (issue === SEVERAL ? item.issues.length > 1 : item.issues.includes(issue as NoteIssue))).length;
    // Several systems at once has no population of its own, so no percentage is made up for it.
    let shown = 'N/A';
    let state = 'Not Evaluated';
    if (system?.eligible) [shown, state] = [system.shown, system.alert];
    if (issue === NO_IP && endpoints.length) {
      const handled = endpoints.length - items.filter((item) => item.issues.includes(NO_IP) && item.status !== APPROVED).length;
      [shown, state] = [percent(handled, endpoints.length), alert(handled / endpoints.length, thresholds.ipReadiness)];
    }
    return [area, label, count, exceptions, shown, state, link(sheetName, count), owner];
  });

  const installed = (label: string, count: number, whole: number, scope: string): Cell[] => [label, count, percent(count, whole), scope];
  const present = ([['ad', 'Active Directory installed'], ['locationLogic', input.registered ? 'Registered in the inventory' : 'Location Logic installed'], ['mdr', 'MDR installed'], ['manageEngine', 'Manage Engine installed'], ['intune', 'Intune installed (all master rows)']] as const)
    .map(([key, label]) => installed(label, endpoints.filter((asset) => (key === 'mdr' ? Boolean(asset.mdr) : key === 'locationLogic' && input.registered ? Boolean(asset.deviceId) : Boolean(asset.presence[key]))).length, endpoints.length, key === 'intune' ? 'Technical/context' : 'Installed presence'));
  const provider = (label: string, mdr: Asset['mdr']) => installed(label, endpoints.filter((asset) => asset.mdr === mdr).length, endpoints.length, 'MDR provider breakdown (technical)');
  const technical: Cell[][] = [
    ...present,
    installed('Intune eligible Windows endpoints — installed', by('intune').installed, by('intune').eligible, 'Technical/installed'),
    installed('MDR eligible assets — installed', by('mdr').installed, by('mdr').eligible, 'Technical/installed'),
    provider('Sophos only', 'Sophos'), provider('Microsoft Defender only', 'Defender'), provider('Sophos + Microsoft Defender (both)', 'Sophos + Defender'), provider('MDR missing (neither provider)', ''),
  ];

  const sheetFor = (item: NoteItem) => `Action - ${item.issues.length > 1 ? SEVERAL : item.issues[0]}`;
  const top = open.slice(0, 5).map((item): Cell[] => [item.asset.name, typeLabel(item.asset.subClass), item.asset.os || null, item.asset.ip || null, item.problem, item.status, item.note || null, link(sheetFor(item), rowsOf(sheetFor(item)))]);
  const index: [string, number, string][] = [
    ['Main Devices', endpoints.length, DEVICE_SHEET], ['Network Infrastructure', input.network.length, NETWORK_SHEET],
    ...actions.map((sheet): [string, number, string] => [sheet.name.replace(/^Action - /, ''), sheet.rows.length, sheet.name]),
    ['Vulnerability Coverage', extra.coverageRows, 'Vulnerability Coverage'], ['Findings', extra.findingRows, 'Findings'],
  ];
  const distribution = (values: string[]) => counted(values).map(([name, count]): Cell[] => [name, count, percent(count, total)]);
  const byFamily = (values: string[]) => counted(values).map(([name, count]): Cell[] => [name, count, percent(count, endpoints.length)]);

  const executive = 'Executive / Audit Metrics';
  const quality = 'Data Quality / Platform Coverage';
  return [
    { title: 'Executive Snapshot', group: executive, headers: ['Metric', 'Value', 'Coverage Alert'], rows: snapshot },
    { title: 'Priority Action Queue', group: executive, headers: ['Area', 'Issue', 'Open Count', 'Approved Exceptions', 'Actionable Coverage %', 'Coverage Alert', 'Details Sheet', 'Recommended Owner'], rows: queueRows },
    {
      title: 'Actionable Platform Coverage', group: executive, headers: ['System', 'Eligible', 'Installed', 'Open Missing', 'Approved Exceptions', 'Actionable Coverage %', 'Details Sheet'],
      rows: coverage.map((entry): Cell[] => [entry.name, entry.eligible, entry.installed, entry.open, entry.exceptions, entry.shown, link(`Action - ${entry.issue}`, rowsOf(`Action - ${entry.issue}`))]),
    },
    {
      title: 'Platform Alert Legend', group: executive, headers: ['Coverage Alert', 'Definition'], rows: [
        ['Within Target', 'Actionable coverage meets or exceeds the target. Open items may still exist and are shown as actions.'],
        ['Warning', 'Actionable coverage is below target but within 15 percentage points.'],
        ['High Attention', 'Actionable coverage is more than 15 percentage points below target.'],
        ['Not Evaluated', 'No eligible population or insufficient data exists for this platform metric.'],
      ],
    },
    {
      title: 'Approved Exceptions Summary', group: executive, headers: ['Metric', 'Value', 'Details Sheet'], rows: [
        ['Approved Endpoint Exceptions (unique devices)', approved.length, link(APPROVED_SHEET, approved.length)],
        ...coverage.filter((entry) => entry.exceptions).map((entry): Cell[] => [`${entry.name} approved exceptions`, entry.exceptions, link(APPROVED_SHEET, approved.length)]),
      ],
    },
    { title: 'Technical Coverage / Installed Presence', group: quality, headers: ['Coverage Metric', 'Present', 'Coverage %', 'Scope'], rows: technical },
    { title: 'Device Type Breakdown', group: quality, headers: ['Device Type', 'Count', 'Endpoint %'], rows: byFamily(endpoints.map((asset) => typeLabel(asset.subClass))) },
    { title: 'OS Breakdown', group: quality, headers: ['OS Family', 'Count', 'Coverage %'], rows: byFamily(endpoints.map((asset) => bucketOs(asset.os))) },
    { title: 'Top Open Issues', group: 'Priority Items', headers: ['Device', 'Device Type', 'OS', 'IP', 'Missing Systems / Problems', 'Status', 'Notes', 'Details Sheet'], rows: top.length ? top : [['None', null, null, null, 'No endpoint issues found.', null, null, 'None']] },
    { title: 'Vulnerability Health', group: 'Vulnerabilities', headers: ['Metric', 'Value'], rows: extra.findings },
    { title: 'Action Sheet Index', group: 'Workbook Navigation', headers: ['Detail', 'Rows', 'Workbook Link'], rows: index.filter(([, count]) => count > 0).map(([name, count, sheetName]): Cell[] => [name, count, { link: sheetName }]) },
    { title: 'IP Validation', group: 'Technical Detail', headers: ['Validation Status', 'Count', 'Coverage %'], rows: distribution([...endpoints.map((asset) => IP_CHECKS[asset.ipValidation]), ...input.network.map((row) => (row.ip ? (input.registered ? 'From Register' : 'From LL') : 'Missing'))]) },
    { title: 'IP Source', group: 'Technical Detail', headers: ['IP Source', 'Count', 'Coverage %'], rows: distribution([...endpoints.map((asset) => (asset.ipValidation === 'From register' ? 'Register' : IP_SOURCES[asset.ipSource] || 'Empty')), ...input.network.map((row) => (row.ip ? (input.registered ? 'Register' : 'LL') : 'Empty'))]) },
  ];
}
