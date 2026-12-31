import { writeSetting } from '@platform/core';
import type { Db } from '@platform/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { EXCEPTION_CATEGORIES } from './exception-policy.js';
import { coverageNoteKey } from './coverage-notes.js';
import { stableKey } from './lifecycle.js';
import { type Gap, SETTINGS_KEY } from './model.js';
import { noteKey, SYSTEMS } from './notes.js';
import { coverageNotes, devices, findings, live, noteRevisions, notes } from './schema.js';
import { readSettings } from './store.js';

type Tx = Pick<Db, 'select' | 'insert' | 'update' | 'execute'>;

const labelOf = (column: Gap) => SYSTEMS.find((system) => system.column === column)!.label;
const [HERE, LL] = [labelOf('register'), labelOf('locationLogic')];

/**
 * A note belongs to a device and its set of gaps, and a registered device is never missing from Location Logic nor from here. So that a note
 * already written keeps answering, each one that names either among other gaps is copied to the set without it. One that
 * only the systems know is missing from here now, and keeps its note too; but an exception approved for other gaps does not excuse this one. The note there was stays: going back to the systems finds
 * it as it was. `keys`: only of these devices, the ones just registered.
 */
export async function carryNotes(tx: Tx, orgId: string, keys?: string[]): Promise<number> {
  const rows = await tx.select().from(notes).where(and(eq(notes.orgId, orgId), keys && inArray(notes.assetKey, keys)));
  const registered = new Set(keys ?? (await tx.select({ key: devices.key }).from(devices).where(live(orgId))).map((row) => row.key));
  const copies = rows.flatMap((row) => {
    const labels = row.problem.split(', ');
    const rest = registered.has(row.assetKey) ? labels.filter((label) => label !== HERE && label !== LL) : labels.includes(LL) || row.status !== 'Approved Exception' ? [...labels.filter((label) => label !== LL && label !== HERE), HERE].sort((a, b) => a.localeCompare(b)) : labels;
    return rest.length && rest.join() !== labels.join() ? [{ orgId, noteKey: noteKey(row.assetKey, rest), assetKey: row.assetKey, device: row.device, problem: rest.join(', '), status: row.status, note: row.note, updatedBy: row.updatedBy, updatedAt: row.updatedAt }] : [];
  });
  let carried = 0;
  for (let at = 0; at < copies.length; at += 500) {
    carried += (await tx.insert(notes).values(copies.slice(at, at + 500)).onConflictDoNothing().returning({ id: notes.id })).length;
  }
  return carried;
}

/** In a list kept as JSON, gives the entries of one device its new key, in their order. */
const rekeyed = (column: 'hosts' | 'uncovered', from: string, to: string) => sql`(select jsonb_agg(case when entry ->> 'key' = ${from} then jsonb_set(entry, '{key}', to_jsonb(${to}::text)) else entry end order by place)
  from jsonb_array_elements(${sql.raw(column)}) with ordinality as list(entry, place))`;

export interface Moved { notes: number; findings: number; left: number }

/** The notes about a device, when its name goes to another one or comes back. */
export async function moveNotes(tx: Tx, orgId: string, from: string, to: string, name: string, moved: Moved = { notes: 0, findings: 0, left: 0 }): Promise<void> {
  const kept = await tx.select({ noteKey: notes.noteKey, problem: notes.problem }).from(notes).where(and(eq(notes.orgId, orgId), eq(notes.assetKey, from)));
  const takenNotes = new Set((await tx.select({ key: notes.noteKey }).from(notes).where(and(eq(notes.orgId, orgId), eq(notes.assetKey, to)))).map((row) => row.key));
  for (const row of kept) {
    const next = noteKey(to, row.problem.split(', '));
    if (takenNotes.has(next)) { moved.left += 1; continue; }
    await tx.update(notes).set({ noteKey: next, assetKey: to, device: name }).where(and(eq(notes.orgId, orgId), eq(notes.noteKey, row.noteKey)));
    await tx.update(noteRevisions).set({ noteKey: next }).where(and(eq(noteRevisions.orgId, orgId), eq(noteRevisions.noteKey, row.noteKey)));
    moved.notes += 1;
  }
  for (const category of EXCEPTION_CATEGORIES) {
    const key = coverageNoteKey(category, to);
    const [taken] = await tx.select({ key: coverageNotes.key }).from(coverageNotes).where(and(eq(coverageNotes.orgId, orgId), eq(coverageNotes.key, key)));
    if (!taken) await tx.update(coverageNotes).set({ key }).where(and(eq(coverageNotes.orgId, orgId), eq(coverageNotes.key, coverageNoteKey(category, from))));
  }
}

/**
 * Notes, findings and scans know a device by its name, so they follow it to the new one. Where the new name already has the same note
 * or finding, both stay where they are: nothing says which is right. Call it inside the transaction that renames the device.
 */
export async function moveDevice(tx: Tx, orgId: string, from: string, to: string, name: string): Promise<Moved> {
  // The same lock a scan report takes: a report being applied must not write under the old name afterwards.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`inventory-findings:${orgId}`}))`);
  const moved: Moved = { notes: 0, findings: 0, left: 0 };

  await moveNotes(tx, orgId, from, to, name, moved);

  const followed = await tx.select({ id: findings.id, oid: findings.oid, port: findings.port, protocol: findings.protocol }).from(findings).where(and(eq(findings.orgId, orgId), eq(findings.assetKey, from)));
  const takenFindings = new Set((await tx.select({ key: findings.stableKey }).from(findings).where(and(eq(findings.orgId, orgId), eq(findings.assetKey, to)))).map((row) => row.key));
  for (const row of followed) {
    const next = stableKey(to, row.oid, row.port, row.protocol);
    if (takenFindings.has(next)) { moved.left += 1; continue; }
    await tx.update(findings).set({ stableKey: next, assetKey: to }).where(and(eq(findings.orgId, orgId), eq(findings.id, row.id)));
    moved.findings += 1;
  }

  const holds = JSON.stringify([{ key: from }]);
  await tx.execute(sql`update inventory_scan_reports set hosts = ${rekeyed('hosts', from, to)} where org_id = ${orgId} and hosts @> ${holds}::jsonb`);
  await tx.execute(sql`update inventory_coverage_snapshots set uncovered = ${rekeyed('uncovered', from, to)} where org_id = ${orgId} and uncovered @> ${holds}::jsonb`);

  const settings = await readSettings(tx, orgId);
  const { [from]: pinned, ...others } = settings.vulnerabilities.deviceScopes;
  if (pinned) {
    const deviceScopes = { ...others, [to]: others[to] ?? pinned };
    await writeSetting(tx, orgId, SETTINGS_KEY, { ...settings, vulnerabilities: { ...settings.vulnerabilities, deviceScopes } });
  }
  return moved;
}
