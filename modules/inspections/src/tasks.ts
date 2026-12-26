import { letterMail } from '@platform/contracts';
import { audit, type ScheduledTask } from '@platform/core';
import { and, eq, isNull, lt, sql } from 'drizzle-orm';
import { deliver, waiting } from './job.js';
import { manifest } from './manifest.js';
import { loadPlan } from './plan.js';
import { addDays, dayOf, minutesOf } from './schedule.js';
import { readSettings, zoneOf } from './store.js';
import { drafts, files, inspections, notices } from './schema.js';

const CATCH_UP_AFTER_MS = 5 * 60_000;
const UPLOAD_KEPT_DAYS = 2;
const DRAFT_KEPT_DAYS = 30;

/** Every quarter hour: finish reports left waiting and tell the recipients when a day's inspection was not made. */
export const frequent: ScheduledTask = {
  moduleId: manifest.id,
  async run(context) {
    const { db, orgId } = context;
    const left = await db.select({ id: inspections.id }).from(inspections)
      .where(and(eq(inspections.orgId, orgId), waiting(new Date(Date.now() - CATCH_UP_AFTER_MS)))).limit(20);
    for (const { id } of left) await deliver(context, id, 'catch-up');

    const settings = await readSettings(db, orgId);
    if (!settings.dueTime) return;
    const now = new Date();
    const zone = await zoneOf(db, orgId);
    const today = dayOf(now, zone);
    const [hours = 0, minutes = 0] = settings.dueTime.split(':').map(Number);
    const deadline = hours * 60 + minutes + settings.graceMinutes;
    // A deadline after 23:59 falls on the next day: yesterday is still checked until then.
    for (const [day, elapsed] of [[today, minutesOf(now, zone)], [addDays(today, -1), minutesOf(now, zone) + 1440]] as const) {
      if (elapsed <= deadline) continue;
      const { days, done } = await loadPlan(db, orgId, zone, day, day, settings.perDay);
      const planned = days[0];
      if (done.get(day)?.length || !planned?.proposals.length) continue;
      // Claimed first, so that a slow run or two workers never send the notice twice.
      const [claimed] = await db.insert(notices).values({ localDate: day, orgId }).onConflictDoNothing().returning();
      if (!claimed) continue;
      await audit(db, { orgId, actor: 'system', action: 'inspections.missed', detail: { day }, requestId: 'schedule' });
      if (!settings.missedNotice || !settings.recipients.length) continue;
      await context.sendMail({
        to: settings.recipients.join(', '),
        subject: `${settings.subjectPrefix}: not made ${day}`,
        ...letterMail({ title: 'Closet inspection not made', status: 'Missing', tone: 'attention', parts: [{ text: `No closet was inspected on ${day}. The rotation proposed: ${planned.proposals.map((closet) => closet.code).join(', ')}.` }] }),
      }).catch(() => false);
    }
  },
};

/** A photo a saved draft still holds is not an unused upload. */
const notInDraft = sql`not exists (select 1 from ${drafts} where ${files.id} = any(${drafts.fileIds}))`;

/** Daily: forget what is past its retention, uploads nobody used and old drafts. */
export const daily: ScheduledTask = {
  moduleId: manifest.id,
  async run(context) {
    const { db, orgId } = context;
    const settings = await readSettings(db, orgId);
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - settings.retentionMonths);
    const zone = await zoneOf(db, orgId);
    const old = await db.delete(inspections).where(and(eq(inspections.orgId, orgId), lt(inspections.at, cutoff))).returning({ id: inspections.id });
    const unused = await db.delete(files)
      .where(and(eq(files.orgId, orgId), eq(files.kind, 'photo'), isNull(files.inspectionId), notInDraft, lt(files.uploadedAt, sql`now() - make_interval(days => ${UPLOAD_KEPT_DAYS})`)))
      .returning({ id: files.id });
    await db.delete(drafts).where(and(eq(drafts.orgId, orgId), lt(drafts.updatedAt, sql`now() - make_interval(days => ${DRAFT_KEPT_DAYS})`)));
    await db.delete(notices).where(and(eq(notices.orgId, orgId), lt(notices.localDate, dayOf(cutoff, zone))));
    if (old.length || unused.length) {
      await audit(db, { orgId, actor: 'system', action: 'inspections.retention', detail: { inspections: old.length, uploads: unused.length }, requestId: 'daily' });
    }
  },
};
