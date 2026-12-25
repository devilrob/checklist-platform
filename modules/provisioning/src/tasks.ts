import { audit, type ScheduledTask } from '@platform/core';
import { secrets as secretRows } from '@platform/db';
import { and, eq, like, lt, sql } from 'drizzle-orm';
import { applyCloudTasks, closeStuck, exchangeDue, startWaiting } from './job.js';
import { exchangeConfigured, readCache, wantsSync } from './mailbox-sync.js';
import { manifest } from './manifest.js';
import { changes, requests, reviews } from './schema.js';
import { PASSWORD_PREFIX, readSettings } from './store.js';

/** Every quarter hour: finish cloud groups that had to wait, and report creations that never finished. */
export const frequent: ScheduledTask = {
  moduleId: manifest.id,
  async run(context) {
    await startWaiting(context, 'frequent');
    await closeStuck(context);
    await applyCloudTasks(context, 'frequent');
    // A request that never got to run does not keep somebody's administrator password waiting.
    await context.db.delete(secretRows).where(and(eq(secretRows.orgId, context.orgId), like(secretRows.key, 'provisioning.operator.%'), lt(secretRows.updatedAt, sql`now() - interval '1 hour'`)));
    if (await exchangeDue(context)) await context.queueLong?.(manifest.id, { exchange: true });
    // Reading Exchange takes minutes: it goes to its own queue, only when what is kept is old or missing.
    const settings = await readSettings(context.db, context.orgId);
    const configured = exchangeConfigured(settings);
    if (configured && wantsSync(await readCache(context.db, context.orgId, settings), configured)) await context.queueLong?.(manifest.id, { mailboxes: true });
  },
};

/** Daily: forget passwords nobody collected and requests past their retention. */
export const daily: ScheduledTask = {
  moduleId: manifest.id,
  async run(context) {
    const { db, orgId } = context;
    await db.delete(secretRows).where(and(eq(secretRows.orgId, orgId), like(secretRows.key, `${PASSWORD_PREFIX}%`), lt(secretRows.updatedAt, sql`now() - interval '24 hours'`)));
    const settings = await readSettings(db, orgId);
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - settings.retentionMonths);
    const old = await db.delete(requests).where(and(eq(requests.orgId, orgId), lt(requests.createdAt, cutoff), sql`${requests.status} <> 'creating'`)).returning({ id: requests.id });
    const oldChanges = await db.delete(changes).where(and(eq(changes.orgId, orgId), lt(changes.createdAt, cutoff), sql`${changes.status} <> 'applying'`)).returning({ id: changes.id });
    await db.delete(reviews).where(and(eq(reviews.orgId, orgId), lt(reviews.readAt, cutoff)));
    if (old.length || oldChanges.length) await audit(db, { orgId, actor: 'system', action: 'provisioning.retention', detail: { requests: old.length, changes: oldChanges.length }, requestId: 'daily' });
  },
};
