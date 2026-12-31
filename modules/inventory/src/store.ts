import { readSetting } from '@platform/core';
import { type Db, organizations } from '@platform/db';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { consolidate } from './consolidate.js';
import { underTheirNames } from './duplicates.js';
import { nameOfKey } from './names.js';
import { splitLocationLogic } from './location-logic.js';
import { CONNECTOR_DEFAULTS, CONNECTOR_SCHEMAS, type ConnectorKey, type ConnectorSettings, type ConnectorStatus, settingKey, statusKey } from './connector-model.js';
import { type Asset, DEFAULT_SETTINGS, SETTINGS_KEY, type Settings, SOURCES, type SnapshotInfo, type SourceKey, type SourceRecord } from './model.js';
import type { SavedNote } from './notes.js';
import type { NetworkLine } from './report.js';
import { isNetworkKind, ORIGIN_KEY, type Origin, type Registered } from './register.js';
import { NO_TARGETS, RECOVERY_KEY, type Targets } from './recovery.js';
import { type StateDef, States, STATES_KEY } from './states.js';
import { deviceNames, devices, live, notes, people, snapshots, templates } from './schema.js';

/** The company's time zone: the month of a scan is read in it. */
export async function zoneOf(db: Pick<Db, 'select'>, orgId: string): Promise<string> {
  const [row] = await db.select({ zone: organizations.timezone }).from(organizations).where(eq(organizations.id, orgId));
  return row?.zone ?? 'UTC';
}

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

/** The names that a person said are of a registered device, and the one it is registered with. */
export async function otherNames(db: Pick<Db, 'select'>, orgId: string): Promise<Map<string, string>> {
  const rows = await db.select({ key: deviceNames.key, device: devices.key }).from(deviceNames).innerJoin(devices, eq(devices.id, deviceNames.deviceId)).where(and(live(orgId), eq(deviceNames.same, true)));
  return new Map(rows.map((row) => [row.key, row.device]));
}

/** The devices of the newest upload of each source, each under the name it is registered with. */
export async function currentRecords(db: Pick<Db, 'select'>, orgId: string): Promise<{ source: SourceKey; records: SourceRecord[] }[]> {
  const found: { source: SourceKey; records: SourceRecord[] }[] = [];
  const names = await otherNames(db, orgId);
  for (const source of SOURCES) {
    const [row] = await db.select({ records: snapshots.records }).from(snapshots).where(and(eq(snapshots.orgId, orgId), eq(snapshots.source, source))).orderBy(desc(snapshots.createdAt)).limit(1);
    if (row) found.push({ source, records: underTheirNames(row.records, names) });
  }
  return found;
}

export { withoutRecords };

/** A connection as saved, or switched off with its defaults. */
export async function readConnector<Key extends ConnectorKey>(db: Db, orgId: string, source: Key): Promise<ConnectorSettings[Key]> {
  const stored = CONNECTOR_SCHEMAS[source].safeParse(await readSetting(db, orgId, settingKey(source)));
  return (stored.success ? stored.data : CONNECTOR_DEFAULTS[source]) as ConnectorSettings[Key];
}

export const readConnectorStatus = async (db: Db, orgId: string, source: ConnectorKey): Promise<ConnectorStatus | null> => (await readSetting<ConnectorStatus>(db, orgId, statusKey(source))) ?? null;

/** Every note kept, by the key of its device and gaps. */
export async function loadNotes(db: Pick<Db, 'select'>, orgId: string): Promise<Map<string, SavedNote>> {
  const rows = await db.select().from(notes).where(eq(notes.orgId, orgId));
  return new Map(rows.map((row) => [row.noteKey, { noteKey: row.noteKey, assetKey: row.assetKey, device: row.device, problem: row.problem, status: row.status, note: row.note, updatedBy: row.updatedBy, updatedAt: row.updatedAt.toISOString() }]));
}

/** Where the list of devices comes from; the systems, until an administrator turns the register on. */
export const readOrigin = async (db: Pick<Db, 'select'>, orgId: string): Promise<Origin> => (await readSetting<Origin>(db, orgId, ORIGIN_KEY)) ?? 'systems';

/** With the list kept here, nobody looks at what Location Logic says, so it is not read. Its connection stays, for going back and for bringing its devices. */
export const notRead = async (db: Pick<Db, 'select'>, orgId: string): Promise<SourceKey | null> => ((await readOrigin(db, orgId)) === 'register' ? 'locationLogic' : null);

export const readStates = async (db: Pick<Db, 'select'>, orgId: string): Promise<States> => new States((await readSetting<StateDef[]>(db, orgId, STATES_KEY)) ?? undefined);
export const readTargets = async (db: Pick<Db, 'select'>, orgId: string): Promise<Targets> => (await readSetting<Targets>(db, orgId, RECOVERY_KEY)) ?? NO_TARGETS;

async function readRegister(db: Pick<Db, 'select'>, orgId: string): Promise<Registered[]> {
  const [states, names] = [await readStates(db, orgId), new Map<string, string[]>()];
  for (const [name, key] of await otherNames(db, orgId)) names.set(key, [...(names.get(key) ?? []), name]);
  const rows = await db.select({
    id: devices.id, key: devices.key, name: devices.name, state: devices.state, model: devices.model, serial: devices.serial, ips: devices.ips, person: sql<string>`coalesce(${people.name}, '')`, icon: templates.icon, fields: templates.fields,
    rules: { kind: templates.kind, systems: templates.systems, otherSystems: templates.otherSystems, mdrEither: templates.mdrEither, whenKnown: templates.whenKnown, inReport: templates.inReport },
  }).from(devices).innerJoin(templates, eq(templates.id, devices.templateId)).leftJoin(people, eq(people.id, devices.personId)).where(live(orgId));
  return rows.map(({ state, fields, ...row }) => ({ ...row, names: names.get(row.key) ?? [], addressed: fields.some((entry) => entry.field === 'ip'), out: states.isOut(state) }));
}

/** The names that were deleted here and that nobody has registered since, each with the last device that had it, as its name or as another one. */
export async function deletedHere(db: Pick<Db, 'select'>, orgId: string) {
  const [rows, others] = await Promise.all([
    db.select().from(devices).where(eq(devices.orgId, orgId)).orderBy(asc(devices.deletedAt)),
    db.select({ id: deviceNames.deviceId, key: deviceNames.key }).from(deviceNames).where(and(eq(deviceNames.orgId, orgId), eq(deviceNames.same, true))),
  ]);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const names = [...others.flatMap(({ id, key }) => { const row = byId.get(id); return row ? [{ name: key, row }] : []; }), ...rows.map((row) => ({ name: nameOfKey(row.key), row }))];
  const here = new Set(names.filter(({ row }) => !row.deletedAt).map(({ name }) => name));
  return new Map(names.filter(({ name, row }) => row.deletedAt && !here.has(name)).map(({ name, row }) => [name, row]));
}

export interface Inventory {
  settings: Settings;
  assets: Asset[];
  /** What each system in use says. */
  records: { source: SourceKey; records: SourceRecord[] }[];
  register: Registered[];
  /** Whether the list is the register, and not the systems with what is registered here. */
  alone: boolean;
}

/** The devices, as the newest uploads and the register describe them. Every screen and report starts here. */
export async function loadInventory(db: Pick<Db, 'select'>, orgId: string): Promise<Inventory> {
  const [settings, all, register, origin, gone] = await Promise.all([readSettings(db, orgId), currentRecords(db, orgId), readRegister(db, orgId), readOrigin(db, orgId), deletedHere(db, orgId)]);
  const deleted = new Map([...gone].map(([name, row]) => [name, row.deletedAt!.toISOString()]));
  const alone = origin === 'register';
  const records = alone ? all.filter((input) => input.source !== 'locationLogic') : all;
  return { settings, records, register, alone, assets: consolidate(records, settings, Date.now(), register, alone, deleted) };
}

/** The inventory and the list of network equipment, for the report. */
export async function loadReport(db: Pick<Db, 'select'>, orgId: string) {
  const { settings, assets: all, records, register, alone } = await loadInventory(db, orgId);
  const assets = all.filter((asset) => asset.counted);
  const said = splitLocationLogic(records.find((input) => input.source === 'locationLogic')?.records ?? []).network;
  const listed = new Set(said.map((line) => line.key));
  // A registered one goes to the list of network equipment when its template says so, or when Location Logic had it there and it is no computer.
  const own = assets.filter((asset) => asset.network && asset.deviceId && (isNetworkKind(asset.matrixKey) || listed.has(asset.key))).map(({ key, name, ip }) => ({ key, name, ip }));
  const mine = new Set(register.map((device) => device.key));
  const network: NetworkLine[] = [...said.filter((line) => !mine.has(line.key)), ...own];
  return { settings, assets, network, registered: alone };
}

export const loadAssets = async (db: Pick<Db, 'select'>, orgId: string): Promise<Asset[]> => (await loadInventory(db, orgId)).assets;
