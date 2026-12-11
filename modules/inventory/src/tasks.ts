import { audit, type ScheduledTask } from '@platform/core';
import { and, desc, eq, lt, notInArray, sql } from 'drizzle-orm';
import { pausedMs } from './lifecycle.js';
import { manifest } from './manifest.js';
import { SOURCES } from './model.js';
import { findingEvents, findings, snapshots } from './schema.js';
import { readSettings } from './store.js';

const DAY = 86_400_000;

/** A risk acceptance that ran out puts its finding back to work, and its clock runs again. */
export async function expireRisks(db: Parameters<ScheduledTask['run']>[0]['db'], orgId: string, now = new Date()): Promise<number> {
  const due = await db.select().from(findings).where(and(eq(findings.orgId, orgId), eq(findings.status, 'RISK_ACCEPTED'), sql`(${findings.risk}->>'expiresAt')::timestamptz <= ${now.toISOString()}`));
  for (const row of due) {
    await db.update(findings).set({ status: 'OPEN', risk: null, clockStart: new Date(row.clockStart.getTime() + pausedMs(row.risk)), updatedAt: now }).where(eq(findings.id, row.id));
    await db.insert(findingEvents).values({
      orgId, findingId: row.id, actor: 'system', rule: 'RISK_ACCEPTANCE_EXPIRED', fromStatus: 'RISK_ACCEPTED', toStatus: 'OPEN', detail: { expiredAt: row.risk?.expiresAt ?? null }, key: `risk-expired:${row.id}:${row.risk?.expiresAt}`,
    }).onConflictDoNothing();
  }
  return due.length;
}

/** Daily: remove uploads past retention, always keeping the newest of each source, which is the one in use. */
export const daily: ScheduledTask = {
  moduleId: manifest.id,
  async run({ db, orgId }) {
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
