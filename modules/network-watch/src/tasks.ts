/** The module's scheduled work: a check every quarter hour and, daily, forgetting old ones. */
import type { ScheduledTask } from '@platform/core';
import { and, eq, sql } from 'drizzle-orm';
import { runCheck } from './check.js';
import { manifest } from './manifest.js';
import { HISTORY_DAYS } from './model.js';
import { checks } from './schema.js';

export const frequent: ScheduledTask = {
  moduleId: manifest.id,
  async run({ db, secrets, orgId }) {
    await runCheck(db, secrets, orgId, null);
  },
};

export const daily: ScheduledTask = {
  moduleId: manifest.id,
  async run({ db, orgId }) {
    await db.delete(checks).where(and(eq(checks.orgId, orgId), sql`${checks.at} < now() - make_interval(days => ${HISTORY_DAYS})`));
  },
};
