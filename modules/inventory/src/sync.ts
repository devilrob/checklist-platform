import { audit, type TaskContext, writeSetting } from '@platform/core';
import { DirectoryError } from '@platform/directory';
import { connections } from './connections.js';
import { AD_STATUS_KEY, type ConnectorStatus } from './model.js';
import { Refused } from './readers.js';
import { parseRows } from './records.js';
import { snapshots } from './schema.js';
import { AD_PASSWORD_SECRET, readAdConnector } from './store.js';

export const AUTOMATIC = 'automatic';

/**
 * Reads the enabled computers of Active Directory and keeps them as the newest upload of that source. A read
 * that fails, or that finds nothing, leaves the last good one in use and says why.
 */
export async function syncActiveDirectory({ db, orgId, secrets }: TaskContext, requestId: string): Promise<void> {
  const settings = await readAdConnector(db, orgId);
  if (!settings.enabled) return;
  const status = (value: ConnectorStatus) => writeSetting(db, orgId, AD_STATUS_KEY, value);
  try {
    const password = settings.credentialUsername ? await secrets.get(orgId, AD_PASSWORD_SECRET) : null;
    // An account without its password would silently read as the service instead.
    if (settings.credentialUsername && !password) throw new DirectoryError('The password of the account is missing.', 'invalid');
    const computers = await connections().activeDirectory(settings, password).computers();
    if (!computers.length) throw new Refused('no_devices');
    // The same reading as an uploaded export, so a device is treated alike however it arrived.
    const parsed = parseRows('ad', computers.map((computer) => ({
      Name: computer.name, 'DNS Host Name': computer.dnsHostName, 'Operating System': computer.operatingSystem,
      'Last Logon Timestamp': computer.lastLogon, 'When Changed': computer.whenChanged, Description: computer.description,
    })));
    const [row] = await db.insert(snapshots).values({
      orgId, source: 'ad', fileName: 'Active Directory', uploadedBy: AUTOMATIC, rowsRead: parsed.rowsRead, kept: parsed.named, dropped: parsed.dropped, repeated: parsed.repeated,
      warnings: parsed.warnings, records: parsed.records,
    }).returning({ id: snapshots.id });
    await status({ state: 'ok', at: new Date().toISOString(), count: parsed.named, error: '' });
    await audit(db, { orgId, actor: 'system', action: 'inventory.connector.read', target: row!.id, detail: { source: 'ad', devices: parsed.named }, requestId });
  } catch (error) {
    const reason = error instanceof Refused ? error.code : error instanceof DirectoryError ? error.message : 'failed';
    await status({ state: 'failed', at: new Date().toISOString(), count: 0, error: reason });
    await audit(db, { orgId, actor: 'system', action: 'inventory.connector.failed', detail: { source: 'ad', reason }, requestId });
  }
}
