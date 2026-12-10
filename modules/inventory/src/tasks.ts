import { audit, type ScheduledTask } from '@platform/core';
import { and, desc, eq, lt, notInArray } from 'drizzle-orm';
import { manifest } from './manifest.js';
import { SOURCES } from './model.js';
import { snapshots } from './schema.js';
import { readSettings } from './store.js';

const DAY = 86_400_000;

/** Daily: remove uploads past retention, always keeping the newest of each source, which is the one in use. */
export const daily: ScheduledTask = {
  moduleId: manifest.id,
  async run({ db, orgId }) {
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
