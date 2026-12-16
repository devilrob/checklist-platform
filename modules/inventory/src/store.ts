import { readSetting } from '@platform/core';
import type { Db } from '@platform/db';
import { and, desc, eq } from 'drizzle-orm';
import { consolidate } from './consolidate.js';
import { splitLocationLogic } from './location-logic.js';
import { AD_CONNECTOR_KEY, AD_STATUS_KEY, type AdConnector, adConnectorSchema, type ConnectorStatus, DEFAULT_AD_CONNECTOR, type Asset, DEFAULT_SETTINGS, SETTINGS_KEY, type Settings, SOURCES, type SnapshotInfo, type SourceKey, type SourceRecord } from './model.js';
import type { SavedNote } from './notes.js';
import { notes, snapshots } from './schema.js';

export async function readSettings(db: Pick<Db, 'select'>, orgId: string): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await readSetting<Partial<Settings>>(db, orgId, SETTINGS_KEY)) };
}

export const infoOf = (row: Omit<typeof snapshots.$inferSelect, 'records'>): SnapshotInfo => ({
  id: row.id, source: row.source, fileName: row.fileName, uploadedBy: row.uploadedBy, at: row.createdAt.toISOString(),
  rowsRead: row.rowsRead, kept: row.kept, dropped: row.dropped, repeated: row.repeated, warnings: row.warnings,
});

const withoutRecords = {
  id: snapshots.id, orgId: snapshots.orgId, source: snapshots.source, fileName: snapshots.fileName, uploadedBy: snapshots.uploadedBy, createdAt: snapshots.createdAt,
  rowsRead: snapshots.rowsRead, kept: snapshots.kept, dropped: snapshots.dropped, repeated: snapshots.repeated, warnings: snapshots.warnings,
};

/** The newest upload of each source, without its devices. */
export async function currentSnapshots(db: Pick<Db, 'select'>, orgId: string): Promise<Partial<Record<SourceKey, SnapshotInfo>>> {
  const current: Partial<Record<SourceKey, SnapshotInfo>> = {};
  for (const source of SOURCES) {
    const [row] = await db.select(withoutRecords).from(snapshots).where(and(eq(snapshots.orgId, orgId), eq(snapshots.source, source))).orderBy(desc(snapshots.createdAt)).limit(1);
    if (row) current[source] = infoOf(row);
  }
  return current;
}

/** The devices of the newest upload of each source. */
export async function currentRecords(db: Pick<Db, 'select'>, orgId: string): Promise<{ source: SourceKey; records: SourceRecord[] }[]> {
  const found: { source: SourceKey; records: SourceRecord[] }[] = [];
  for (const source of SOURCES) {
    const [row] = await db.select({ records: snapshots.records }).from(snapshots).where(and(eq(snapshots.orgId, orgId), eq(snapshots.source, source))).orderBy(desc(snapshots.createdAt)).limit(1);
    if (row) found.push({ source, records: row.records });
  }
  return found;
}

export { withoutRecords };

export const AD_PASSWORD_SECRET = 'inventory.ad.password';

export async function readAdConnector(db: Db, orgId: string): Promise<AdConnector> {
  const stored = adConnectorSchema.safeParse(await readSetting(db, orgId, AD_CONNECTOR_KEY));
  return stored.success ? stored.data : DEFAULT_AD_CONNECTOR;
}

export const readAdStatus = async (db: Db, orgId: string): Promise<ConnectorStatus | null> => (await readSetting<ConnectorStatus>(db, orgId, AD_STATUS_KEY)) ?? null;

/** Every note kept, by the key of its device and gaps. */
export async function loadNotes(db: Pick<Db, 'select'>, orgId: string): Promise<Map<string, SavedNote>> {
  const rows = await db.select().from(notes).where(eq(notes.orgId, orgId));
  return new Map(rows.map((row) => [row.noteKey, { noteKey: row.noteKey, assetKey: row.assetKey, device: row.device, problem: row.problem, status: row.status, note: row.note, updatedBy: row.updatedBy, updatedAt: row.updatedAt.toISOString() }]));
}

/** The inventory and the list of network equipment, for the report. */
export async function loadReport(db: Pick<Db, 'select'>, orgId: string) {
  const [settings, records] = await Promise.all([readSettings(db, orgId), currentRecords(db, orgId)]);
  const { network } = splitLocationLogic(records.find((input) => input.source === 'locationLogic')?.records ?? []);
  return { settings, assets: consolidate(records, settings), network };
}

/** The devices of the inventory as the newest uploads describe them. */
export async function loadAssets(db: Pick<Db, 'select'>, orgId: string): Promise<Asset[]> {
  const [settings, records] = await Promise.all([readSettings(db, orgId), currentRecords(db, orgId)]);
  return consolidate(records, settings);
}
