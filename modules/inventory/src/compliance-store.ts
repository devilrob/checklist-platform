import { audit, raiseAlert, readSetting, resolveAlert, writeSetting } from '@platform/core';
import { alerts, type Db } from '@platform/db';
import { and, desc, eq, inArray, isNotNull, like, lt, max, min, notExists, or, sql } from 'drizzle-orm';
import { type Compliance, COMPLIANCE_KEY, DEFAULT_COMPLIANCE, keptSince, noticesOf, reviewDue, type Told } from './compliance.js';
import { deviceEvents, deviceFiles, devicePapers, devices, live, reviews } from './schema.js';
import { readStates, zoneOf } from './store.js';
import { todayIn } from './warranty.js';

const TOLD_KEY = 'inventory.warranty.told';
const WARRANTY = 'inventory.warranty.';
export const REVIEW_ALERT = 'inventory.review';
/** Time to finish the form a file was attached to. */
export const UNUSED_AFTER_MS = 86_400_000;

export const readCompliance = async (db: Pick<Db, 'select'>, orgId: string): Promise<Compliance> => ({ ...DEFAULT_COMPLIANCE, ...(await readSetting<Partial<Compliance>>(db, orgId, COMPLIANCE_KEY)) });

/** Deletes the files that no device ended up with. */
export const dropUnusedFiles = (db: Pick<Db, 'select' | 'delete'>, orgId: string) => db.delete(deviceFiles).where(and(
  eq(deviceFiles.orgId, orgId), lt(deviceFiles.uploadedAt, new Date(Date.now() - UNUSED_AFTER_MS)),
  notExists(db.select({ one: sql`1` }).from(devicePapers).where(eq(devicePapers.fileId, deviceFiles.id))),
));

/** When each device out of service left it: its last change of state, or its registration if it came in that way. One in the trash left when it was deleted. */
export async function leftService(db: Pick<Db, 'select'>, orgId: string): Promise<{ id: string; at: Date }[]> {
  const { out } = await readStates(db, orgId);
  const rows = await db.select({ id: devices.id, registered: devices.createdAt, deleted: devices.deletedAt, changed: max(deviceEvents.at) }).from(devices)
    .leftJoin(deviceEvents, and(eq(deviceEvents.deviceId, devices.id), sql`${deviceEvents.changes} @> '[{"field":"state"}]'`))
    .where(and(eq(devices.orgId, orgId), or(inArray(devices.state, out), isNotNull(devices.deletedAt)))).groupBy(devices.id);
  return rows.map((row) => ({ id: row.id, at: row.deleted ?? row.changed ?? row.registered }));
}

/** The day the next review is due. */
export async function nextReview(db: Pick<Db, 'select'>, orgId: string, months: number, zone: string): Promise<string | null> {
  if (!months) return null;
  const [last] = await db.select({ at: reviews.at }).from(reviews).where(eq(reviews.orgId, orgId)).orderBy(desc(reviews.at)).limit(1);
  const [first] = await db.select({ at: min(devices.createdAt) }).from(devices).where(live(orgId));
  const from = first?.at ? last?.at ?? first.at : null;
  return reviewDue(from && todayIn(zone, from), months);
}

/** One alert for each month with devices whose warranty is about to end. It is announced once, brought up to date in silence, and closed when none is left. */
export async function tellWarranties(db: Db, orgId: string, now = new Date()): Promise<void> {
  const today = todayIn(await zoneOf(db, orgId), now);
  const rows = await db.select({ id: devices.id, name: devices.name, state: devices.state, boughtOn: devices.boughtOn, warrantyYears: devices.warrantyYears, noticeDays: devices.noticeDays }).from(devices).where(live(orgId)).orderBy(sql`lower(${devices.name})`);
  const states = await readStates(db, orgId);
  const names = new Map(rows.map((row) => [row.id, row.name]));
  const { told, months, fresh } = noticesOf(rows.map((row) => ({ ...row, out: states.isOut(row.state) })), (await readSetting<Told>(db, orgId, TOLD_KEY)) ?? {}, today);
  const known = new Map((await db.select({ key: alerts.key, status: alerts.status, detail: alerts.detail }).from(alerts).where(and(eq(alerts.orgId, orgId), like(alerts.key, `${WARRANTY}%`)))).map((alert) => [alert.key, alert]));
  for (const [month, ids] of months) {
    const alert = known.get(WARRANTY + month);
    // One that a person closed stays closed, unless there is another device to tell of.
    if (alert && !fresh.has(month) && (alert.status === 'resolved' || alert.detail.devices === ids.length)) continue;
    await raiseAlert(db, orgId, {
      key: WARRANTY + month, severity: 'warning', module: 'inventory', title: ids.length === 1 ? '1 device is near the end of its warranty' : `${ids.length} devices are near the end of their warranty`,
      action: 'Open Inventory, Registered devices, Needs something.', detail: { month, devices: ids.length, names: ids.map((id) => names.get(id)).join(', ') },
    });
  }
  for (const { key, status } of known.values()) if (status !== 'resolved' && !months.has(key.slice(WARRANTY.length))) await resolveAlert(db, orgId, { key }, 'system');
  await writeSetting(db, orgId, TOLD_KEY, told);
}

/** Says once that the register has to be gone over, and stops saying it when it has been. */
export async function tellReview(db: Db, orgId: string, now = new Date()): Promise<void> {
  const zone = await zoneOf(db, orgId);
  const due = await nextReview(db, orgId, (await readCompliance(db, orgId)).reviewMonths, zone);
  if (!due || due > todayIn(zone, now)) return void await resolveAlert(db, orgId, { key: REVIEW_ALERT }, 'system');
  const [alert] = await db.select({ detail: alerts.detail }).from(alerts).where(and(eq(alerts.orgId, orgId), eq(alerts.key, REVIEW_ALERT)));
  if (alert?.detail.due === due) return;
  await raiseAlert(db, orgId, { key: REVIEW_ALERT, severity: 'warning', module: 'inventory', title: 'The review of the device register is due', action: 'Open Inventory, Settings, Compliance, go over the list and record the review.', detail: { due } });
}

/** Deletes, with their history and their papers, the devices that left service or went to the trash longer ago than the company keeps them. */
export async function dropOldDevices(db: Db, orgId: string, now = new Date()): Promise<number> {
  const { keepYears } = await readCompliance(db, orgId);
  let gone = 0;
  if (keepYears) {
    gone = await db.transaction(async (tx) => {
      // Held first: one that comes back into service at the same moment is no longer among them.
      const { out } = await readStates(tx, orgId);
      await tx.select({ id: devices.id }).from(devices).where(and(eq(devices.orgId, orgId), or(inArray(devices.state, out), isNotNull(devices.deletedAt)))).orderBy(devices.id).for('update');
      const since = keptSince(now, keepYears);
      const old = (await leftService(tx, orgId)).filter((row) => row.at < since).map((row) => row.id);
      for (let at = 0; at < old.length; at += 1000) await tx.delete(devices).where(and(eq(devices.orgId, orgId), inArray(devices.id, old.slice(at, at + 1000))));
      if (old.length) await audit(tx, { orgId, actor: 'system', action: 'inventory.retention', detail: { devices: old.length, years: keepYears }, requestId: 'daily' });
      return old.length;
    });
  }
  await dropUnusedFiles(db, orgId);
  return gone;
}
