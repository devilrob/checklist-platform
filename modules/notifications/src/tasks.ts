import { audit, type ScheduledTask } from '@platform/core';
import { and, eq, inArray, isNotNull, lt, notExists, or, sql } from 'drizzle-orm';
import { deliver, waiting } from './job.js';
import { manifest } from './manifest.js';
import { FINISHED } from './model.js';
import { emails, incidents } from './schema.js';
import { readSettings } from './store.js';

const CATCH_UP_AFTER_MS = 5 * 60_000;

/** Every quarter hour: send what was scheduled and what the queue left waiting. */
export const frequent: ScheduledTask = {
  moduleId: manifest.id,
  async run(context) {
    const { db, orgId } = context;
    const left = await db.select({ id: emails.id }).from(emails).where(and(eq(emails.orgId, orgId), waiting(new Date(Date.now() - CATCH_UP_AFTER_MS)))).limit(20);
    for (const { id } of left) await deliver(context, id, 'catch-up');
  },
};

/** Daily: forget what is past its retention, and the test emails nobody needs. */
export const daily: ScheduledTask = {
  moduleId: manifest.id,
  async run(context) {
    const { db, orgId } = context;
    const settings = await readSettings(db, orgId);
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - settings.retentionMonths);
    const finished = or(
      isNotNull(incidents.archivedAt),
      ...Object.entries(FINISHED).map(([type, statuses]) => and(eq(incidents.type, type as keyof typeof FINISHED), inArray(incidents.status, [...statuses]))),
    );
    // Open notices stay however old they are: somebody may still be waiting for the update.
    const old = await db.delete(incidents).where(and(eq(incidents.orgId, orgId), lt(incidents.createdAt, cutoff), finished,
      // A message still waiting to go out is never forgotten, however long the retention.
      notExists(db.select({ one: sql`1` }).from(emails).where(and(eq(emails.incidentId, incidents.id), inArray(emails.status, ['pending', 'sending'])))))).returning({ id: incidents.id });
    await db.delete(emails).where(and(eq(emails.orgId, orgId), eq(emails.kind, 'test'), lt(emails.createdAt, sql`now() - interval '7 days'`)));
    if (old.length) await audit(db, { orgId, actor: 'system', action: 'notifications.retention', detail: { incidents: old.length }, requestId: 'daily' });
  },
};
