/** Reading Exchange takes minutes, so what it says is kept, shown with its age, and refreshed in the background. */
import { audit, type TaskContext } from '@platform/core';
import type { Db } from '@platform/db';
import { and, eq, lt, ne, or, sql } from 'drizzle-orm';
import { connections } from './directory.js';
import { mergeRead } from './mailbox.js';
import type { MailboxView, Settings } from './model.js';
import { mailboxCache } from './schema.js';
import { textOf } from './service.js';
import { readSettings } from './store.js';

export const STALE_AFTER_HOURS = 12;
/** A read still marked as running after this long has died: another may start. */
export const STUCK_AFTER_MINUTES = 40;

export const exchangeConfigured = (settings: Settings): boolean => Boolean(settings.exchangeAppId && settings.exchangeOrganization && settings.exchangeThumbprint);

export type CacheRow = typeof mailboxCache.$inferSelect;

export const sourceOf = (settings: Settings): string => settings.exchangeOrganization.toLowerCase();

/** What is kept for the organization that is connected now; what was read from another one counts as never read. */
export async function readCache(db: Pick<Db, 'select'>, orgId: string, settings: Settings): Promise<CacheRow | null> {
  const [row] = await db.select().from(mailboxCache).where(and(eq(mailboxCache.orgId, orgId), eq(mailboxCache.source, sourceOf(settings))));
  return row ?? null;
}

export const isRunning = (row: CacheRow | null, now = Date.now()): boolean => row?.status === 'syncing' && now - row.startedAt.getTime() < STUCK_AFTER_MINUTES * 60_000;

export function statusOf(row: CacheRow | null, configured: boolean, now = Date.now()): MailboxView['status'] {
  if (!configured) return 'off';
  if (!row) return 'never';
  if (!row.syncedAt) return isRunning(row, now) ? 'syncing' : 'failed';
  if (row.status === 'failed' || now - row.syncedAt.getTime() > STALE_AFTER_HOURS * 3_600_000) return 'stale';
  return 'ok';
}

/** Whether it is worth asking for a new read: what is there is old or missing, and nothing was tried in the last hour. */
export function wantsSync(row: CacheRow | null, configured: boolean, now = Date.now()): boolean {
  const status = statusOf(row, configured, now);
  if (status === 'off' || status === 'ok' || isRunning(row, now)) return false;
  return !row || now - row.startedAt.getTime() > 3_600_000;
}

/** Reads Exchange and keeps what it says. Only one read per company runs at a time; a failed one keeps the earlier data. */
export async function syncMailboxes(context: TaskContext, requestId: string): Promise<void> {
  const { db, orgId, secrets } = context;
  const settings = await readSettings(db, orgId);
  if (!exchangeConfigured(settings)) return;
  const exchange = await connections().exchange(orgId, settings, secrets);
  if (!exchange) return;
  const started = new Date();
  const source = sourceOf(settings);
  // Data of another organization is dropped here, so that a failed read cannot leave it behind.
  await db.delete(mailboxCache).where(and(eq(mailboxCache.orgId, orgId), ne(mailboxCache.source, source)));
  const [claimed] = await db.insert(mailboxCache).values({ orgId, source, status: 'syncing', startedAt: started })
    .onConflictDoUpdate({
      target: mailboxCache.orgId,
      set: { status: 'syncing', startedAt: started },
      setWhere: or(ne(mailboxCache.status, 'syncing'), lt(mailboxCache.startedAt, sql`now() - make_interval(mins => ${STUCK_AFTER_MINUTES})`)),
    })
    .returning();
  if (!claimed) return;
  // Only the run that claimed the row may write its result: a newer one must not be overwritten by a slow old one.
  const mine = and(eq(mailboxCache.orgId, orgId), eq(mailboxCache.startedAt, started));
  try {
    const data = mergeRead(claimed.data, await exchange.sharedMailboxes());
    await db.update(mailboxCache).set({ status: 'ready', syncedAt: new Date(), error: null, data }).where(mine);
    await audit(db, { orgId, actor: 'system', action: 'provisioning.mailboxes.read', detail: { mailboxes: data.mailboxes.length, grants: data.grants.length, unread: data.failed.length }, requestId });
  } catch (error) {
    await db.update(mailboxCache).set({ status: 'failed', error: textOf(error) }).where(mine);
    await audit(db, { orgId, actor: 'system', action: 'provisioning.mailboxes.failed', detail: { reason: textOf(error) }, requestId });
  }
}
