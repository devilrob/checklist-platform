import { audit, type TaskContext, writeSetting } from '@platform/core';
import { DirectoryError } from '@platform/directory';
import { eq } from 'drizzle-orm';
import { connections } from './connections.js';
import { type ConnectionTest, type ConnectorKey, type ConnectorSettings, type ConnectorStatus, secretName, statusKey } from './connector-model.js';
import { type GmpSecrets, readGreenbone, testGreenbone } from './connectors/greenbone.js';
import { ConnectorError, type ReadContext } from './connectors/http.js';
import { locationLogic, locationLogicAssets } from './connectors/location-logic.js';
import { manageEngine, manageEngineComputer } from './connectors/manage-engine.js';
import { defender, intune, intuneDevices, lookupDefender } from './connectors/microsoft.js';
import { sophos } from './connectors/sophos.js';
import { loadReport } from './load-report.js';
import { SOURCES, type SourceKey } from './model.js';
import { type Row, Refused } from './readers.js';
import { parseRows } from './records.js';
import { scanReports, snapshots } from './schema.js';
import { currentRecords, notRead, readConnector, readConnectorStatus } from './store.js';
import { type ReadOne, TECHNICAL, TECHNICAL_SOURCES, type TechnicalSource } from './technical.js';
import { readTechnical } from './technical-sync.js';

export const AUTOMATIC = 'automatic';
export const FILE_NAMES: Record<SourceKey, string> = {
  ad: 'Active Directory', locationLogic: 'Location Logic', manageEngine: 'ManageEngine', intune: 'Intune', sophos: 'Sophos Central', defender: 'Microsoft Defender',
};

/** What a read needs: the database, the company, and its secrets. */
export type SyncContext = Pick<TaskContext, 'db' | 'orgId' | 'secrets'>;

const MISSING = 'The secret is missing: type it again and save.';

async function secretOf(context: SyncContext, source: ConnectorKey, slot = 'password'): Promise<string> {
  return (await context.secrets.get(context.orgId, secretName(source, slot))) ?? '';
}
async function needed(context: SyncContext, source: ConnectorKey): Promise<string> {
  const value = await secretOf(context, source);
  if (!value) throw new ConnectorError(MISSING);
  return value;
}

/** Defender signs in as its own application, or as the one saved for Intune when it has none. */
async function defenderApp(context: SyncContext): Promise<{ settings: ConnectorSettings['defender']; secret: string }> {
  const { db, orgId } = context;
  const own = await readConnector(db, orgId, 'defender');
  if (own.tenantId || own.clientId) return { settings: own, secret: await needed(context, 'defender') };
  const shared = await readConnector(db, orgId, 'intune');
  const secret = await secretOf(context, 'intune');
  if (!secret) throw new ConnectorError('Defender has no application of its own and none is saved for Intune.');
  return { settings: { ...own, tenantId: shared.tenantId, clientId: shared.clientId }, secret };
}

async function rowsOf(source: SourceKey, context: SyncContext, read: ReadContext): Promise<Row[]> {
  const { db, orgId } = context;
  const { http } = connections();
  switch (source) {
    case 'ad': {
      const ad = await readConnector(db, orgId, 'ad');
      const password = ad.credentialUsername ? await secretOf(context, 'ad') : null;
      // An account without its password would silently read as the service instead.
      if (ad.credentialUsername && !password) throw new ConnectorError('The password of the account is missing.');
      const computers = await connections().activeDirectory(ad, password).computers();
      read.note?.('received', computers.length);
      return computers.map((computer) => ({
        Name: computer.name, 'DNS Host Name': computer.dnsHostName, 'Operating System': computer.operatingSystem,
        'Last Logon Timestamp': computer.lastLogon, 'When Changed': computer.whenChanged, Description: computer.description,
      }));
    }
    case 'sophos': return sophos(await readConnector(db, orgId, 'sophos'), await needed(context, 'sophos'), http, read);
    case 'intune': return intune(await readConnector(db, orgId, 'intune'), await needed(context, 'intune'), http, read);
    case 'locationLogic': return locationLogic(await readConnector(db, orgId, 'locationLogic'), await needed(context, 'locationLogic'), http, read);
    case 'manageEngine': return manageEngine(await readConnector(db, orgId, 'manageEngine'), await needed(context, 'manageEngine'), http, read);
    case 'defender': {
      const { settings, secret } = await defenderApp(context);
      return defender(settings, secret, http, read);
    }
  }
}

/** Signs in once and answers about one computer at a time. */
async function openTechnical(context: SyncContext, source: TechnicalSource): Promise<ReadOne> {
  const { http } = connections();
  const secret = await needed(context, source);
  if (source === 'intune') return intuneDevices(await readConnector(context.db, context.orgId, 'intune'), secret, http);
  const settings = await readConnector(context.db, context.orgId, 'manageEngine');
  return (ref) => manageEngineComputer(settings, secret, http, ref);
}
const technicalOf = (source: ConnectorKey) => TECHNICAL_SOURCES.find((name) => name === source);

/** Reads one source and the hardware of the registered computers in it. `again` insists on the ones that failed lately. */
export async function syncWhole(context: SyncContext, source: SourceKey, requestId: string, again = false): Promise<void> {
  await syncSource(context, source, requestId);
  const technical = technicalOf(source);
  if (technical) await readTechnical(context, technical, () => openTechnical(context, technical), requestId, again);
}

/** Only the hardware of the registered computers nobody has asked about yet. By the clock, a list is read again for its numbers once and no more. */
export async function syncTechnical(context: SyncContext, requestId: string, byClock = false): Promise<void> {
  const { db, orgId } = context;
  const lists = await currentRecords(db, orgId);
  for (const source of TECHNICAL_SOURCES) {
    const records = lists.find((entry) => entry.source === source)?.records ?? [];
    // A list read by an earlier version does not say the number of each computer, and without it there is nothing to ask by.
    if (records.length && records.every((record) => !record.ref) && !(byClock && (await readConnectorStatus(db, orgId, source))?.numbered)) await syncSource(context, source, requestId);
    await readTechnical(context, source, () => openTechnical(context, source), requestId, false, byClock);
  }
}

/** One computer, to see what the system says and under which names. */
async function tryTechnical(context: SyncContext, source: TechnicalSource, rows: Row[]): Promise<ConnectionTest['technical']> {
  const [column, name] = source === 'intune' ? ['Device ID', 'Device name'] : ['Resource ID', 'Computer Name'];
  const row = rows.find((entry) => entry[column]);
  if (!row) return undefined;
  const tried = { device: String(row[name] ?? ''), found: [] as string[], names: [] as string[], error: '' };
  try {
    const { data, names } = await (await openTechnical(context, source))(String(row[column]));
    const found = Object.keys(data);
    return { ...tried, found, names: TECHNICAL[source].every((datum) => found.includes(datum)) ? [] : names };
  } catch (error) {
    return { ...tried, error: reasonOf(error) };
  }
}

/** Every asset of Location Logic with all it says of each, to bring them here. Nothing is kept. */
export async function readAssets(context: SyncContext): Promise<{ rows: Row[] } | { reason: string }> {
  try {
    return { rows: await locationLogicAssets(await readConnector(context.db, context.orgId, 'locationLogic'), await needed(context, 'locationLogic'), connections().http) };
  } catch (error) {
    return { reason: reasonOf(error) };
  }
}

/** The text shown for a failure: only messages written to be read, since anything else could carry an address or a secret. */
const reasonOf = (error: unknown) => (error instanceof Refused ? error.code : error instanceof ConnectorError || error instanceof DirectoryError ? error.message : 'failed');

/**
 * Reads one source and keeps what it answers as its newest upload. A read that fails, or that finds nothing,
 * leaves the last good one in use and says why.
 */
export async function syncSource(context: SyncContext, source: SourceKey, requestId: string): Promise<void> {
  const { db, orgId } = context;
  if (!(await readConnector(db, orgId, source)).enabled) return;
  const details: Record<string, number> = {};
  const status = (value: Omit<ConnectorStatus, 'details'>) => writeSetting(db, orgId, statusKey(source), { ...value, details, numbered: true });
  try {
    const rows = await rowsOf(source, context, { note: (key, count) => { details[key] = count; } });
    if (!rows.length) throw new Refused('no_devices');
    // The same reading as an uploaded export, so a device is treated alike however it arrived.
    const parsed = parseRows(source, rows);
    const [row] = await db.insert(snapshots).values({
      orgId, source, fileName: FILE_NAMES[source], uploadedBy: AUTOMATIC, rowsRead: parsed.rowsRead, kept: parsed.named, dropped: parsed.dropped, repeated: parsed.repeated,
      warnings: parsed.warnings, records: parsed.records,
    }).returning({ id: snapshots.id });
    await status({ state: 'ok', at: new Date().toISOString(), count: parsed.named, error: '' });
    await audit(db, { orgId, actor: 'system', action: 'inventory.connector.read', target: row!.id, detail: { source, devices: parsed.named }, requestId });
  } catch (error) {
    const reason = reasonOf(error);
    await status({ state: 'failed', at: new Date().toISOString(), count: 0, error: reason });
    await audit(db, { orgId, actor: 'system', action: 'inventory.connector.failed', detail: { source, reason }, requestId });
  }
}

async function greenboneSecrets(context: SyncContext): Promise<GmpSecrets> {
  const password = await secretOf(context, 'greenbone');
  if (!password) throw new ConnectorError(MISSING);
  return { password, ssh: await secretOf(context, 'greenbone', 'ssh'), passphrase: await secretOf(context, 'greenbone', 'passphrase') };
}

/** Loads the newest finished report of every Greenbone task, as if each had been uploaded. */
export async function syncGreenbone(context: SyncContext, requestId: string): Promise<void> {
  const { db, orgId } = context;
  const settings = await readConnector(db, orgId, 'greenbone');
  if (!settings.enabled) return;
  const details: Record<string, number> = {};
  let loadedCount = 0;
  let problem = '';
  try {
    const secrets = await greenboneSecrets(context);
    const loaded = await db.select({ taskId: scanReports.taskId, scanEnd: scanReports.scanEnd }).from(scanReports).where(eq(scanReports.orgId, orgId));
    const known = new Set(loaded.map((row) => `${row.taskId} ${row.scanEnd.toISOString()}`));
    const read = await readGreenbone(settings, secrets, (taskId, scanEnd) => known.has(`${taskId} ${new Date(scanEnd).toISOString()}`), connections().greenbone);
    details.tasks = read.tasks;
    for (const report of read.reports) {
      const result = await loadReport(db, orgId, report, 'Greenbone', AUTOMATIC);
      if (!result || result.alreadyLoaded) continue;
      loadedCount += 1;
      await audit(db, { orgId, actor: 'system', action: 'inventory.report.loaded', target: result.row.id, detail: { task: report.taskName, ...result.row.outcome }, requestId });
    }
    details.loaded = loadedCount;
    details.failed = read.failed.length;
    if (read.failed.length) problem = read.failed.map((entry) => `${entry.taskName}: ${entry.reason}`).join('; ').slice(0, 500);
  } catch (error) {
    problem = reasonOf(error);
  }
  await writeSetting(db, orgId, statusKey('greenbone'), { state: problem ? 'failed' : 'ok', at: new Date().toISOString(), count: loadedCount, error: problem, details } satisfies ConnectorStatus);
  await audit(db, { orgId, actor: 'system', action: problem ? 'inventory.connector.failed' : 'inventory.connector.read', detail: { source: 'greenbone', reports: loadedCount, ...(problem ? { reason: problem } : {}) }, requestId });
}


/** Tries the saved connection and reads only the first page. Nothing is stored. */
export async function testConnector(context: SyncContext, source: ConnectorKey): Promise<ConnectionTest> {
  const result: ConnectionTest = { ok: false, error: '', count: 0, sample: [], details: {}, version: '' };
  try {
    if (source === 'greenbone') {
      const tried = await testGreenbone(await readConnector(context.db, context.orgId, 'greenbone'), await greenboneSecrets(context), connections().greenbone);
      return { ...result, ok: true, count: tried.tasks, version: tried.version };
    }
    if (source === 'ad') throw new ConnectorError('Active Directory is read by the server itself: use Read now.');
    const rows = await rowsOf(source, context, { firstPageOnly: true, note: (key, count) => { result.details[key] = count; } });
    const technical = technicalOf(source);
    const tried = technical ? await tryTechnical(context, technical, rows) : undefined;
    return { ...result, ...(tried ? { technical: tried } : {}), ok: true, count: rows.length, sample: rows.slice(0, 10).map((row) => String(row['Computer Name'] ?? Object.values(row)[0] ?? '')) };
  } catch (error) {
    return { ...result, error: reasonOf(error) };
  }
}

/** What Defender says about one device and which filter leaves it out. */
export async function lookupDevice(context: SyncContext, name: string) {
  const { settings, secret } = await defenderApp(context);
  return lookupDefender(settings, secret, connections().http, name.trim());
}

/** Every source that is switched on, one after another; one failing does not stop the rest. */
export async function syncAll(context: SyncContext, requestId: string): Promise<void> {
  const unread = await notRead(context.db, context.orgId);
  for (const source of SOURCES) if (source !== unread) await syncWhole(context, source, requestId);
  await syncGreenbone(context, requestId);
}
