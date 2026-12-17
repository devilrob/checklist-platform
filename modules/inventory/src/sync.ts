import { audit, type TaskContext, writeSetting } from '@platform/core';
import { DirectoryError } from '@platform/directory';
import { connections } from './connections.js';
import { type ConnectorSettings, type ConnectorStatus, secretName, statusKey } from './connector-model.js';
import { readGreenbone } from './connectors/greenbone.js';
import { ConnectorError } from './connectors/http.js';
import { locationLogic } from './connectors/location-logic.js';
import { manageEngine } from './connectors/manage-engine.js';
import { defender, intune } from './connectors/microsoft.js';
import { sophos } from './connectors/sophos.js';
import { loadReport } from './load-report.js';
import { SOURCES, type SourceKey } from './model.js';
import { type Row, Refused } from './readers.js';
import { parseRows } from './records.js';
import { scanReports, snapshots } from './schema.js';
import { readConnector } from './store.js';
import { eq } from 'drizzle-orm';

export const AUTOMATIC = 'automatic';
export const FILE_NAMES: Record<SourceKey, string> = {
  ad: 'Active Directory', locationLogic: 'Location Logic', manageEngine: 'ManageEngine', intune: 'Intune', sophos: 'Sophos Central', defender: 'Microsoft Defender',
};

async function rowsOf(source: SourceKey, context: TaskContext): Promise<Row[]> {
  const { db, orgId, secrets } = context;
  const secret = () => secrets.get(orgId, secretName(source));
  const needed = async () => {
    const value = await secret();
    if (!value) throw new ConnectorError('The secret is missing: type it again and save.');
    return value;
  };
  const settings = <Key extends SourceKey>(key: Key): Promise<ConnectorSettings[Key]> => readConnector(db, orgId, key);
  const { http } = connections();
  switch (source) {
    case 'ad': {
      const ad = await settings('ad');
      const password = ad.credentialUsername ? await secret() : null;
      // An account without its password would silently read as the service instead.
      if (ad.credentialUsername && !password) throw new ConnectorError('The password of the account is missing.');
      const computers = await connections().activeDirectory(ad, password).computers();
      return computers.map((computer) => ({
        Name: computer.name, 'DNS Host Name': computer.dnsHostName, 'Operating System': computer.operatingSystem,
        'Last Logon Timestamp': computer.lastLogon, 'When Changed': computer.whenChanged, Description: computer.description,
      }));
    }
    case 'sophos': return sophos(await settings('sophos'), await needed(), http);
    case 'intune': return intune(await settings('intune'), await needed(), http);
    case 'locationLogic': return locationLogic(await settings('locationLogic'), await needed(), http);
    case 'manageEngine': return manageEngine(await settings('manageEngine'), await needed(), http);
    case 'defender': {
      const own = await settings('defender');
      if (own.tenantId || own.clientId) return defender(own, await needed(), http);
      // Without an application of its own it signs in as the one saved for Intune.
      const shared = await settings('intune');
      const value = await secrets.get(orgId, secretName('intune'));
      if (!value) throw new ConnectorError('Defender has no application of its own and none is saved for Intune.');
      return defender({ ...own, tenantId: shared.tenantId, clientId: shared.clientId }, value, http);
    }
  }
}

/**
 * Reads one source and keeps what it answers as its newest upload. A read that fails, or that finds nothing,
 * leaves the last good one in use and says why.
 */
export async function syncSource(context: TaskContext, source: SourceKey, requestId: string): Promise<void> {
  const { db, orgId } = context;
  if (!(await readConnector(db, orgId, source)).enabled) return;
  const status = (value: ConnectorStatus) => writeSetting(db, orgId, statusKey(source), value);
  try {
    const rows = await rowsOf(source, context);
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
    // Only messages written to be read are kept: anything else could carry an address or a secret.
    const reason = error instanceof Refused ? error.code : error instanceof ConnectorError || error instanceof DirectoryError ? error.message : 'failed';
    await status({ state: 'failed', at: new Date().toISOString(), count: 0, error: reason });
    await audit(db, { orgId, actor: 'system', action: 'inventory.connector.failed', detail: { source, reason }, requestId });
  }
}

/** Loads the newest finished report of every Greenbone task, as if each had been uploaded. */
export async function syncGreenbone(context: TaskContext, requestId: string): Promise<void> {
  const { db, orgId, secrets } = context;
  const settings = await readConnector(db, orgId, 'greenbone');
  if (!settings.enabled) return;
  let count = 0;
  let problem = '';
  try {
    const password = await secrets.get(orgId, secretName('greenbone'));
    if (!password) throw new ConnectorError('The secret is missing: type it again and save.');
    const loaded = await db.select({ taskId: scanReports.taskId, scanEnd: scanReports.scanEnd }).from(scanReports).where(eq(scanReports.orgId, orgId));
    const known = new Set(loaded.map((row) => `${row.taskId} ${row.scanEnd.toISOString()}`));
    const read = await readGreenbone(settings, password, (taskId, scanEnd) => known.has(`${taskId} ${new Date(scanEnd).toISOString()}`), connections().greenbone);
    for (const report of read.reports) {
      const result = await loadReport(db, orgId, report, 'Greenbone', AUTOMATIC);
      if (!result || result.alreadyLoaded) continue;
      count += 1;
      await audit(db, { orgId, actor: 'system', action: 'inventory.report.loaded', target: result.row.id, detail: { task: report.taskName, ...result.row.outcome }, requestId });
    }
    if (read.failed.length) problem = read.failed.map((entry) => `${entry.taskName}: ${entry.reason}`).join('; ').slice(0, 500);
  } catch (error) {
    problem = error instanceof ConnectorError ? error.message : 'failed';
  }
  await writeSetting(db, orgId, statusKey('greenbone'), { state: problem ? 'failed' : 'ok', at: new Date().toISOString(), count, error: problem } satisfies ConnectorStatus);
  await audit(db, { orgId, actor: 'system', action: problem ? 'inventory.connector.failed' : 'inventory.connector.read', detail: { source: 'greenbone', reports: count, ...(problem ? { reason: problem } : {}) }, requestId });
}

/** Every source that is switched on, one after another; one failing does not stop the rest. */
export async function syncAll(context: TaskContext, requestId: string): Promise<void> {
  for (const source of SOURCES) await syncSource(context, source, requestId);
  await syncGreenbone(context, requestId);
}
