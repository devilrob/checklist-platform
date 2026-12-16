import { audit, type ScheduledTask } from '@platform/core';
import { and, desc, eq, lt, notInArray, sql } from 'drizzle-orm';
import { pausedMs } from './lifecycle.js';
import { manifest } from './manifest.js';
import { SOURCES } from './model.js';
import { syncActiveDirectory } from './sync.js';
import { findingEvents, findings, snapshots } from './schema.js';
import { readSettings } from './store.js';

const DAY = 86_400_000;

/** A risk acceptance that ran out puts its finding back to work, and its clock runs again. */
export async function expireRisks(db: Parameters<ScheduledTask['run']>[0]['db'], orgId: string, now = new Date()): Promise<number> {
  const candidates = await db.select({ id: findings.id }).from(findings).where(and(eq(findings.orgId, orgId), eq(findings.status, 'RISK_ACCEPTED'), sql`(${findings.risk}->>'expiresAt')::timestamptz <= ${now.toISOString()}`));
  let ended = 0;
  for (const { id } of candidates) {
    // Each finding is locked and read again, so a report applied at the same moment is not overwritten with a stale row.
    await db.transaction(async (tx) => {
      const [row] = await tx.select().from(findings).where(and(eq(findings.id, id), eq(findings.orgId, orgId), eq(findings.status, 'RISK_ACCEPTED'))).for('update');
      if (!row?.risk || Date.parse(row.risk.expiresAt) > now.getTime()) return;
      await tx.update(findings).set({ status: 'OPEN', risk: null, clockStart: new Date(row.clockStart.getTime() + pausedMs(row.risk)), updatedAt: now }).where(and(eq(findings.id, id), eq(findings.orgId, orgId)));
      await tx.insert(findingEvents).values({
        orgId, findingId: id, actor: 'system', rule: 'RISK_ACCEPTANCE_EXPIRED', fromStatus: 'RISK_ACCEPTED', toStatus: 'OPEN',
        detail: { expiredAt: row.risk.expiresAt, justification: row.risk.justification, controls: row.risk.controls, approvedBy: row.risk.approvedBy ?? null }, key: `risk-expired:${id}:${row.risk.expiresAt}`,
      }).onConflictDoNothing();
      ended += 1;
    });
  }
  return ended;
}

/** Daily: read what is read by itself, then remove uploads past retention, always keeping the newest of each source, which is the one in use. */
export const daily: ScheduledTask = {
  moduleId: manifest.id,
  async run(context) {
    const { db, orgId } = context;
    await syncActiveDirectory(context, 'daily');
    const expired = await expireRisks(db, orgId);
    if (expired) await audit(db, { orgId, actor: 'system', action: 'inventory.risk.expired', detail: { findings: expired }, requestId: 'daily' });
    const settings = await readSettings(db, orgId);
    const keep: string[] = [];
    for (const source of SOURCES) {
      const [newest] = await db.select({ id: snapshots.id }).from(snapshots).where(and(eq(snapshots.orgId, orgId), eq(snapshots.source, source))).orderBy(desc(snapshots.createdAt)).limit(1);
      if (newest) keep.push(newest.id);
    }
    const old = await db.delete(snapshots).where(and(
      eq(snapshots.orgId, orgId), lt(snapshots.createdAt, new Date(Date.now() - settings.retentionDays * DAY)), keep.length ? notInArray(snapshots.id, keep) : undefined,
    )).returning({ id: snapshots.id });
    if (old.length) await audit(db, { orgId, actor: 'system', action: 'inventory.retention', detail: { uploads: old.length }, requestId: 'daily' });
  },
};
