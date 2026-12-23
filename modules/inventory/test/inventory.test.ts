import { actionSheets, networkRows, type ReportInput, summary } from '../src/report.js';
import { missingRequired, noteItems, resolvedNotes, type SavedNote } from '../src/notes.js';
import { splitLocationLogic } from '../src/location-logic.js';
import { describe, expect, it } from 'vitest';
import { classify, hasWord } from '../src/classify.js';
import { consolidate, summarize, suggestSophos } from '../src/consolidate.js';
import { issuesOf } from '../src/issues.js';
import { DEFAULT_NOTE_POLICY, DEFAULT_SETTINGS, type SourceKey, type SourceRecord } from '../src/model.js';
import { normalizeName, osFamily, timeOf } from '../src/normalize.js';
import { readTable, Refused } from '../src/readers.js';
import { parseRows } from '../src/records.js';

const record = (name: string, extra: Partial<SourceRecord> = {}): SourceRecord => ({
  name, display: name, fqdn: '', os: '', osVersion: '', ips: [], lastSeen: '', user: '', type: '', model: '', manufacturer: '', serial: '', assetTag: '', ...extra,
});
const NOW = Date.parse('2026-12-10T12:00:00Z');
const run = (inputs: { source: SourceKey; records: SourceRecord[] }[], settings = DEFAULT_SETTINGS) => consolidate(inputs, settings, NOW);
const csv = (text: string) => Buffer.from(text, 'utf8');
const rowsOf = (text: string, name = 'file.csv') => readTable(csv(text), name);

describe('names', () => {
  it('joins on the exact name, without the domain, and keeps real accents', () => {
    expect(normalizeName('pc-01.corp.example.com')).toBe('PC-01');
    expect(normalizeName('PC_RECEPCIÓN 1$')).toBe('PC-RECEPCIÓN1');
    // As in V7: a space written by one system and not by another is the same device.
    expect(normalizeName('DESK 01')).toBe(normalizeName('desk01'));
    expect(normalizeName('10.1.2.3')).toBe('10.1.2.3');
    expect(normalizeName('  ')).toBe('');
    expect(normalizeName('--')).toBe('');
  });

  it('reads dates written the way exports write them', () => {
    expect(timeOf('2026-12-01T10:00:00Z')).toBe(Date.parse('2026-12-01T10:00:00Z'));
    expect(timeOf('25/12/2026 10:30')).toBe(Date.UTC(2026, 11, 25, 10, 30));
    expect(timeOf('12/25/2026')).toBe(Date.UTC(2026, 11, 25));
    expect(timeOf('soon')).toBeNaN();
    expect(timeOf('134116992000000000')).toBe(Date.UTC(2026, 0, 1));
  });

  it('does not call two wordings of the same system a conflict', () => {
    expect(osFamily('Microsoft Windows 11 Pro')).toBe(osFamily('Windows 11 Enterprise'));
    expect(osFamily('Windows Server 2019 Standard')).not.toBe(osFamily('Windows 10 Pro'));
  });
});

describe('reading files', () => {
  it('reads UTF-8, Windows-1252, UTF-16 with a mark, and semicolon files', async () => {
    expect((await rowsOf('Name;Operating System\nPC-RECEPCIÓN;Windows 11\n'))[0]).toMatchObject({ Name: 'PC-RECEPCIÓN' });
    const latin = Buffer.from('Name,Operating System\nPC-RECEPCI\xd3N,Windows 11\n', 'latin1');
    expect((await readTable(latin, 'a.csv'))[0]!.Name).toBe('PC-RECEPCIÓN');
    const marked = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('Name,OS\nPC-1,x\n')]);
    expect(Object.keys((await readTable(marked, 'a.csv'))[0]!)[0]).toBe('Name');
    const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('Name,OS\nPC-1,Windows\n', 'utf16le')]);
    expect(await readTable(utf16, 'a.csv')).toHaveLength(1);
  });

  it('refuses what it cannot read instead of returning no devices', async () => {
    await expect(readTable(Buffer.from('Name,OS\nPC-1,x\n', 'utf16le'), 'a.csv')).rejects.toMatchObject({ code: 'encoding' });
    await expect(readTable(csv('x'), 'a.xls')).rejects.toMatchObject({ code: 'unreadable' });
    await expect(readTable(csv('not a zip'), 'a.xlsx')).rejects.toMatchObject({ code: 'unreadable' });
    await expect(readTable(Buffer.alloc(0), 'a.csv')).rejects.toBeInstanceOf(Refused);
  });
});

describe('records of a source', () => {
  it('keeps the devices, counts the rows that name nothing, and says so', async () => {
    const parsed = parseRows('ad', await rowsOf('Name,Operating System,IPv4 Address\nPC-01,Windows 11 Pro,10.0.0.5\n,Windows 10,10.0.0.6\n"$",,\nSRV-01,Windows Server 2019,\n'));
    expect(parsed.records.map((entry) => entry.name)).toEqual(['PC-01', 'SRV-01']);
    expect(parsed).toMatchObject({ rowsRead: 4, dropped: 2 });
    expect(parsed.warnings).toContain('rows_without_name');
    expect(parsed.records[0]!.ips).toEqual(['10.0.0.5']);
  });

  it('keeps the row that was active later, whatever its place in the file', async () => {
    const parsed = parseRows('sophos', await rowsOf('Name,Last active,IP address\nPC-01,2026-12-01T00:00:00Z,10.0.0.1\nPC-01,2026-10-01T00:00:00Z,10.0.0.2\n'));
    expect(parsed.records).toHaveLength(1);
    expect(parsed.records[0]!.ips).toEqual(['10.0.0.1']);
    expect(parsed).toMatchObject({ repeated: 1 });
    expect(parsed.warnings).toEqual(expect.arrayContaining(['older_row_kept_out', 'repeated_devices']));
  });

  it('stores a full name only when the host column really holds one', async () => {
    const parsed = parseRows('defender', await rowsOf(`Device name\nPC-01\nPC-02.a.example.com\n10.0.0.1\n`));
    expect(parsed.records.map((entry) => entry.fqdn)).toEqual(['', 'PC-02.a.example.com', '']);
  });

  it('sees two domains even when the name column holds the full name', async () => {
    const parsed = parseRows('defender', await rowsOf('Device name\npc-01.a.example.com\npc-01.b.example.com\n'));
    expect(parsed.records).toHaveLength(1);
    expect(parsed.warnings).toContain('different_domains');
  });

  it('sees two domains even when a row in between names none', async () => {
    const parsed = parseRows('ad', await rowsOf('Name,DNS Host Name\nPC-01,pc-01.a.example.com\nPC-01,\nPC-01,pc-01.b.example.com\n'));
    expect(parsed.warnings).toContain('different_domains');
  });

  it('warns when one name has two domains', async () => {
    const parsed = parseRows('ad', await rowsOf('Name,DNS Host Name\nPC-01,pc-01.a.example.com\nPC-01,pc-01.b.example.com\n'));
    expect(parsed.warnings).toContain('different_domains');
  });

  it('refuses the wrong export and a file that has rows but no devices', async () => {
    expect(() => parseRows('intune', [{ Name: 'x' }])).toThrowError(expect.objectContaining({ code: 'wrong_columns' }));
    expect(() => parseRows('ad', [{ Name: '', 'Operating System': 'Windows' }])).toThrowError(expect.objectContaining({ code: 'no_devices' }));
    expect(() => parseRows('ad', [])).toThrowError(expect.objectContaining({ code: 'no_devices' }));
  });
});

describe('classification', () => {
  const patterns = DEFAULT_SETTINGS.hostnamePatterns;
  it('matches whole words, and a server word outranks an endpoint word', () => {
    expect(hasWord('backups server', ['ups'])).toBeNull();
    expect(hasWord('pci gateway', ['pc'])).toBeNull();
    expect(hasWord('ups unit', ['ups'])).toBe('ups');
    expect(classify({ type: 'Terminal Server', os: '', name: 'X' }, patterns)).toMatchObject({ assetClass: 'server', isServer: true });
    expect(classify({ type: 'Backups Server', os: '', name: 'X' }, patterns).subClass).not.toBe('ups');
    expect(classify({ type: 'PCI Gateway', os: '', name: 'X' }, patterns).subClass).not.toBe('workstation');
  });

  it('uses type, then OS, then the host name, and never calls a server "unknown"', () => {
    expect(classify({ type: 'Laptop', os: 'Windows Server 2019', name: 'X' }, patterns)).toMatchObject({ subClass: 'laptop', source: 'type' });
    expect(classify({ type: '', os: 'Windows Server 2019', name: 'X' }, patterns)).toMatchObject({ isServer: true, matrixKey: 'physical_server', source: 'os' });
    expect(classify({ type: '', os: 'WindowsServer2022', name: 'X' }, patterns)).toMatchObject({ isServer: true });
    expect(classify({ type: '', os: '', name: 'SRV-DB1' }, patterns)).toMatchObject({ isServer: true, matrixKey: 'physical_server', source: 'hostname' });
    expect(classify({ type: '', os: 'VMware ESXi 7', name: 'X' }, patterns)).toMatchObject({ isServer: true, matrixKey: 'esxi_appliance' });
    expect(classify({ type: '', os: 'Ubuntu 22.04', name: 'X' }, patterns)).toMatchObject({ isServer: true });
    expect(classify({ type: '', os: 'Ubuntu Server 22.04', name: 'X' }, patterns).matrixKey).toBe('esxi_appliance');
    expect(classify({ type: 'Server', os: 'Red Hat Enterprise Linux 9', name: 'X' }, patterns).matrixKey).toBe('esxi_appliance');
    expect(classify({ type: '', os: '', name: 'MYSTERY' }, patterns)).toMatchObject({ assetClass: 'unknown', source: 'none' });
    expect(classify({ type: '', os: '', name: 'lpt-1' }, { ...patterns, laptop: ['('] }).assetClass).toBe('unknown');
  });
});

describe('consolidation', () => {
  const laptop = { type: 'Laptop', os: 'Windows 11 Pro' };

  it('joins devices by exact name only and never by likeness', () => {
    const assets = run([
      { source: 'ad', records: [record('FRONTDESK01', { os: 'Windows 11' })] },
      { source: 'sophos', records: [record('FRONTDESK02', { ips: ['10.0.0.2'] })] },
    ]);
    expect(assets.map((asset) => [asset.name, Object.keys(asset.presence)])).toEqual([['FRONTDESK01', ['ad']], ['FRONTDESK02', ['sophos']]]);
    expect(assets.find((asset) => asset.name === 'FRONTDESK01')!.ip).toBe('');
  });

  it('says what a device must be in and where it is missing', () => {
    const [asset] = run([
      { source: 'locationLogic', records: [record('LPT-1', laptop)] },
      { source: 'ad', records: [record('LPT-1')] },
      { source: 'intune', records: [record('OTHER')] },
    ]).filter((found) => found.name === 'LPT-1');
    expect(asset!.expected).toEqual(['locationLogic', 'ad', 'manageEngine', 'intune', 'mdr']);
    expect(asset!.missing).toEqual(['manageEngine', 'intune', 'mdr']);
    expect(issuesOf(asset!)).toContain('missing');
  });

  it('counts either MDR provider as MDR, and reports which', () => {
    const only = (source: SourceKey) => run([{ source: 'locationLogic', records: [record('LPT-1', laptop)] }, { source, records: [record('LPT-1')] }])[0]!;
    expect(only('sophos')).toMatchObject({ mdr: 'Sophos' });
    expect(only('defender').missing).not.toContain('mdr');
    expect(run([{ source: 'sophos', records: [record('A')] }, { source: 'defender', records: [record('A')] }])[0]!.mdr).toBe('Sophos + Defender');
  });

  it('expects nothing from network gear and peripherals, and Intune only for Windows clients', () => {
    const [firewall] = run([{ source: 'locationLogic', records: [record('FW-1', { type: 'Firewall' })] }]);
    expect(firewall!.expected).toEqual([]);
    const [mac] = run([{ source: 'locationLogic', records: [record('MAC-1', { type: 'Laptop', os: 'macOS 14' })] }]);
    expect(mac!.expected).not.toContain('intune');
    const [server] = run([{ source: 'ad', records: [record('SRV-1', { os: 'Windows Server 2022' })] }]);
    expect(server).toMatchObject({ isServer: true, expected: ['locationLogic', 'ad'], missing: ['locationLogic'] });
  });

  it('does not expect Intune of anyone while no Intune export is loaded', () => {
    const [asset] = run([{ source: 'locationLogic', records: [record('LPT-1', laptop)] }]);
    expect(asset!.expected).not.toContain('intune');
  });

  it('takes from a mixed Location Logic report only the computers, and lists the network equipment apart', () => {
    const records = [record('LPT-1', laptop), record('SW-1', { type: 'Ethernet Switch', ips: ['10.1.0.1'] }), record('PRN-1', { type: 'Printer' })];
    const assets = run([{ source: 'locationLogic', records }]);
    expect(assets.map((asset) => [asset.name, asset.network, asset.expected.length > 0])).toEqual([['LPT-1', false, true], ['SW-1', true, false]]);
    expect(splitLocationLogic(records).network).toEqual([{ key: 'SW-1', name: 'SW-1', type: 'Ethernet Switch', ip: '10.1.0.1' }]);
    // Known to another system it is a device like any other, without the Location Logic record the report does not give it.
    const [printer] = run([{ source: 'ad', records: [record('PRN-1')] }, { source: 'locationLogic', records }]).filter((asset) => asset.name === 'PRN-1');
    expect(printer).toMatchObject({ network: false, presence: { ad: {} } });
    expect(printer!.presence.locationLogic).toBeUndefined();
  });

  it('keeps network equipment listed when the only other system that knows it is turned off', () => {
    const inputs = [{ source: 'locationLogic' as const, records: [record('SW-9', { type: 'Switch' })] }, { source: 'intune' as const, records: [record('SW-9')] }];
    expect(run(inputs, { ...DEFAULT_SETTINGS, includeIntuneOnly: false })).toMatchObject([{ name: 'SW-9', network: true, expected: [] }]);
    expect(run(inputs)).toMatchObject([{ name: 'SW-9', network: false }]);
  });

  it('matches each network row by its own address, not by the name it shares', () => {
    const rows = networkRows({ assets: [], network: [{ key: 'SW-1', name: 'SW-1', ip: '10.1.0.1' }, { key: 'SW-1', name: 'SW-1', ip: '10.1.0.2' }, { key: 'SW-2', name: 'SW-2', ip: '10.1.0.3' }], withFindings: new Set(['SW-1']), findingAddresses: new Set(['10.1.0.2']), scanned: { keys: new Set(), addresses: new Set(['10.1.0.1', '10.1.0.2']) } });
    // Without a scan of the month, having no finding is not a clean result.
    expect(rows.map((row) => row[3])).toEqual(['No Finding Match', 'Finding Match', 'Not Scanned This Month']);
  });

  it('keeps every unit of a report about one kind only', () => {
    const computers = [record('LPT-1', laptop), record('PRN-1', { type: 'Printer' })];
    expect(run([{ source: 'locationLogic', records: computers }]).map((asset) => asset.name)).toEqual(['LPT-1', 'PRN-1']);
    const network = splitLocationLogic([record('SW-1', { type: 'Switch', also: [{ type: 'Switch', ip: '10.1.0.2' }] }), record('BOX-1', { type: 'Printer' })]);
    expect(network.devices).toEqual([]);
    expect(network.network.map((row) => [row.name, row.ip])).toEqual([['SW-1', ''], ['SW-1', '10.1.0.2'], ['BOX-1', '']]);
  });

  it('keeps the other rows of a repeated Location Logic name, and the ones with only an address', () => {
    const parsed = parseRows('locationLogic', [
      { 'Asset / Device Name': 'SW-1', Type: 'Switch', 'IP Address 1': '10.1.0.1' },
      { 'Asset / Device Name': 'SW-1', Type: 'Switch', 'IP Address 1': '10.1.0.2' },
      { 'Asset / Device Name': '', Type: 'Switch', 'IP Address 1': '10.1.0.3' },
    ]);
    expect(parsed).toMatchObject({ named: 1, repeated: 1, dropped: 1 });
    expect(splitLocationLogic(parsed.records).network.map((row) => row.ip)).toEqual(['10.1.0.2', '10.1.0.1', '10.1.0.3']);
    expect(run([{ source: 'locationLogic', records: parsed.records }]).map((asset) => asset.name)).toEqual(['SW-1']);
  });

  it('does not expect Intune of a device whose OS nothing reports', () => {
    const [asset] = run([{ source: 'ad', records: [record('LPT-1')] }]);
    expect(asset!.expected).toContain('ad');
    expect(asset!.expected).not.toContain('intune');
  });

  it('asks Active Directory of Linux and appliances only as the appliance row says', () => {
    for (const [name, os] of [['LPT-2', 'Ubuntu 22.04 Desktop'], ['NAS-BACKUP', 'Windows 11']] as const) {
      const [asset] = run([{ source: 'manageEngine', records: [record(name, { os })] }]);
      expect(asset!.expected).not.toContain('ad');
    }
  });

  it('suggests a Sophos record with a lookalike name and never joins it', () => {
    const suggest = (sophos: string[]) => {
      const all = run([{ source: 'ad', records: [record('RECEPTION-DESK-7')] }, { source: 'sophos', records: sophos.map((name) => record(name)) }]);
      return suggestSophos(all, all).find((asset) => asset.key === 'RECEPTION-DESK-7')!;
    };
    expect(suggest(['RECEPTON-DESK-7'])).toMatchObject({ possibleSophos: 'RECEPTON-DESK-7', mdr: '' });
    // Another number is another machine, and two equally close names suggest neither.
    expect(suggest(['RECEPTON-DESK-8']).possibleSophos).toBe('');
    expect(suggest(['RECEPTON-DESK-7', 'RECEPTIO-DESK-7']).possibleSophos).toBe('');
  });

  it('picks the address of the agent that spoke last, then the directory, then the asset record', () => {
    const ips = (assets: ReturnType<typeof run>) => [assets[0]!.ip, assets[0]!.ipSource, assets[0]!.ipValidation];
    expect(ips(run([
      { source: 'sophos', records: [record('A', { ips: ['10.0.0.1'], lastSeen: '2026-12-01T00:00:00Z' })] },
      { source: 'manageEngine', records: [record('A', { ips: ['10.0.0.2'], lastSeen: '2026-12-05T00:00:00Z' })] },
    ]))).toEqual(['10.0.0.2', 'manageEngine', 'OK']);
    expect(ips(run([{ source: 'sophos', records: [record('A', { ips: ['10.0.0.1'] })] }, { source: 'manageEngine', records: [record('A', { ips: ['10.0.0.2'] })] }]))).toEqual(['10.0.0.1', 'sophos', 'OK']);
    expect(ips(run([{ source: 'ad', records: [record('A', { ips: ['10.0.0.3'] })] }, { source: 'locationLogic', records: [record('A', { ips: ['10.0.0.4'] })] }]))).toEqual(['10.0.0.3', 'ad', 'From AD']);
    expect(ips(run([{ source: 'locationLogic', records: [record('A', { ips: ['10.0.0.4'] })] }]))).toEqual(['10.0.0.4', 'locationLogic', 'From Location Logic']);
    expect(ips(run([{ source: 'ad', records: [record('A')] }]))).toEqual(['', '', 'Missing']);
  });

  it('does not call a less detailed OS a conflict, but a different version is', () => {
    const [vague] = run([{ source: 'intune', records: [record('A', { os: 'Windows' })] }, { source: 'ad', records: [record('A', { os: 'Windows 11 Pro' })] }]);
    expect(vague!.osConflict).toBe(false);
    const [pair] = run([{ source: 'manageEngine', records: [record('A', { os: 'Windows' })] }, { source: 'ad', records: [record('A', { os: 'Windows 10 Pro' })] }, { source: 'intune', records: [record('A', { os: 'Windows 11' })] }]);
    expect(pair!.osConflict).toBe(true);
  });

  it('chooses the OS by source priority and flags a real disagreement', () => {
    const [agree] = run([{ source: 'ad', records: [record('A', { os: 'Windows 11 Enterprise' })] }, { source: 'manageEngine', records: [record('A', { os: 'Microsoft Windows 11 Pro' })] }]);
    expect(agree).toMatchObject({ os: 'Microsoft Windows 11 Pro', osSource: 'manageEngine', osConflict: false });
    const [differ] = run([{ source: 'ad', records: [record('A', { os: 'Windows 10 Pro' })] }, { source: 'intune', records: [record('A', { os: 'Windows 11' })] }]);
    expect(differ).toMatchObject({ osSource: 'ad', osConflict: true });
  });

  it('flags a source that has not seen the device for a long time, without dropping it', () => {
    const [asset] = run([{ source: 'sophos', records: [record('A', { lastSeen: '2026-01-01T00:00:00Z' })] }, { source: 'ad', records: [record('A')] }]);
    expect(asset!.staleIn).toEqual(['sophos']);
    expect(asset!.presence.sophos).toMatchObject({ stale: true });
    expect(issuesOf(asset!)).toContain('stale');
  });

  it('can leave out devices only Intune or only Defender knows', () => {
    const inputs = [{ source: 'intune' as const, records: [record('PHONE-1')] }, { source: 'defender' as const, records: [record('STRAY-1')] }, { source: 'ad' as const, records: [record('PC-1')] }];
    expect(run(inputs)).toHaveLength(3);
    expect(run(inputs, { ...DEFAULT_SETTINGS, includeIntuneOnly: false, includeDefenderOnly: false }).map((asset) => asset.name)).toEqual(['PC-1']);
  });

  it('summarizes the whole picture, and lists sources nobody uploaded', () => {
    const assets = run([{ source: 'ad', records: [record('SRV-1', { os: 'Windows Server 2019' }), record('MYSTERY')] }]);
    expect(summarize(assets)).toMatchObject({ devices: 2, bySource: { ad: 2, sophos: 0 }, byClass: { server: 1, unknown: 1 }, byIssue: { unknownClass: 1, missing: 1 }, withIssue: 2, missingBy: { locationLogic: 1 } });
  });
});

describe('notes about what a device is missing', () => {
  const assets = run([{ source: 'ad', records: [record('LPT-1', { os: 'Windows 11 Pro', ips: ['10.0.0.1'] })] }, { source: 'locationLogic', records: [record('SW-1', { type: 'Switch' })] }]);
  const [gap] = noteItems(assets, new Map(), DEFAULT_NOTE_POLICY, NOW);
  const kept = (extra: Partial<SavedNote> = {}): SavedNote => ({ noteKey: gap!.key, assetKey: 'LPT-1', device: 'LPT-1', problem: gap!.problem, status: 'Needs Review', note: 'Waiting for the agent', updatedBy: 'a@example.com', updatedAt: '2026-12-09T00:00:00Z', ...extra });
  const items = (saved: SavedNote[] = [], policy = DEFAULT_NOTE_POLICY, list = assets) => noteItems(list, new Map(saved.map((note) => [note.noteKey, note])), policy, NOW);

  it('keys a note by the device and its set of gaps, and asks again when they change', () => {
    expect(gap).toMatchObject({ key: 'LPT-1|GROUP|LL|MANAGEENGINE|MDR', problem: 'LL, ManageEngine, MDR', status: 'Needs Review', required: true, satisfied: false, inSummary: true });
    // Network equipment has nothing expected of it, so it never asks for a note.
    expect(items()).toHaveLength(1);
    expect(items([kept()])[0]).toMatchObject({ satisfied: true, note: 'Waiting for the agent', stale: false });
    const other = run([{ source: 'ad', records: [record('LPT-1', { os: 'Windows 11 Pro' })] }]);
    expect(items([kept()], DEFAULT_NOTE_POLICY, other)[0]).toMatchObject({ satisfied: false, note: '' });
  });

  it('closes approved exceptions when the policy says so, and flags old and doubtful notes', () => {
    const approved = kept({ status: 'Approved Exception' });
    expect(items([approved])[0]).toMatchObject({ closed: true, inSummary: false });
    expect(items([approved], { ...DEFAULT_NOTE_POLICY, excludeApproved: false })[0]).toMatchObject({ closed: false, inSummary: true });
    expect(items([kept({ updatedAt: '2026-10-01T00:00:00Z' })])[0]!.stale).toBe(true);
    expect(items([kept({ note: 'Sophos already installed' })])[0]!.claimsCoverage).toBe(true);
    expect(missingRequired(items())).toHaveLength(1);
    expect(missingRequired(items([kept()]))).toHaveLength(0);
    expect(missingRequired(items([], { ...DEFAULT_NOTE_POLICY, required: ['Missing Systems'] }))).toHaveLength(1);
    expect(missingRequired(items([], { ...DEFAULT_NOTE_POLICY, required: [] }))).toHaveLength(0);
    expect(resolvedNotes([kept({ assetKey: 'GONE', updatedAt: '2026-01-01T00:00:00Z' }), kept()], items())).toMatchObject([{ assetKey: 'GONE', archived: true }]);
  });

  it('moves an approved exception out of the open lists and counts it as handled in the report', () => {
    const input = (saved: SavedNote[]): ReportInput => ({ assets, network: [], withFindings: null, findingAddresses: new Set(), scanned: { keys: new Set(), addresses: new Set() }, notes: items(saved), policy: DEFAULT_NOTE_POLICY });
    const names = (saved: SavedNote[]) => actionSheets(input(saved)).map((sheet) => sheet.name);
    expect(names([])).toEqual(['Action - Missing ManageEngine', 'Action - Missing MDR', 'Action - Missing Location Logic', 'Action - Missing Systems'].sort((a, b) => names([]).indexOf(a) - names([]).indexOf(b)));
    expect(names([kept({ status: 'Approved Exception' })])).toEqual(['Action - Approved Exceptions']);
    const read = (saved: SavedNote[], title: string) => summary(input(saved), actionSheets(input(saved)), { findings: [], findingRows: 0, coverageRows: 0 }).find((section) => section.title === title)!.rows;
    const coverage = (saved: SavedNote[]) => read(saved, 'Actionable Platform Coverage').find((row) => row[0] === 'MDR')!.slice(1, 6);
    expect(coverage([])).toEqual([1, 0, 1, 0, '0.0%']);
    expect(coverage([kept({ status: 'Approved Exception' })])).toEqual([1, 0, 0, 1, '100.0%']);
    expect(read([kept({ status: 'Approved Exception' })], 'Approved Exceptions Summary')[0]!.slice(0, 2)).toEqual(['Approved Endpoint Exceptions (unique devices)', 1]);
  });
});
