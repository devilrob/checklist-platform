import { letterMail } from '@platform/contracts';
import { audit, type ScheduledTask } from '@platform/core';
import { and, eq, isNull, lt, sql } from 'drizzle-orm';
import { deliver, waiting } from './job.js';
import { manifest } from './manifest.js';
import { addDays, dayOf, minutesOf, weekdayOf } from './schedule.js';
import { readSettings, zoneOf } from './store.js';
import { drafts, files, notices, submissions, templates } from './schema.js';

const CATCH_UP_AFTER_MS = 5 * 60_000;
const UPLOAD_KEPT_DAYS = 2;
const DRAFT_KEPT_DAYS = 30;

/** Every quarter hour: finish reports left waiting and tell the recipients about a checklist nobody sent. */
export const frequent: ScheduledTask = {
  moduleId: manifest.id,
  async run(context) {
    const { db, orgId } = context;
    const left = await db.select({ id: submissions.id }).from(submissions)
      .where(and(eq(submissions.orgId, orgId), waiting(new Date(Date.now() - CATCH_UP_AFTER_MS)))).limit(20);
    for (const { id } of left) await deliver(context, id, 'catch-up');

    const settings = await readSettings(db, orgId);
    const now = new Date();
    const zone = await zoneOf(db, orgId);
    const today = dayOf(now, zone);
    for (const template of await db.select().from(templates).where(and(eq(templates.orgId, orgId), eq(templates.active, true)))) {
      if (!template.dueTime) continue;
      const [hours = 0, minutes = 0] = template.dueTime.split(':').map(Number);
      const deadline = hours * 60 + minutes + template.graceMinutes;
      // A deadline after 23:59 (a late due time plus its grace) falls on the next day: yesterday is still checked until then.
      for (const [day, elapsed] of [[today, minutesOf(now, zone)], [addDays(today, -1), minutesOf(now, zone) + 1440]] as const) {
        if (!template.days.includes(weekdayOf(day)) || dayOf(template.createdAt, zone) > day || elapsed <= deadline) continue;
        const [sent] = await db.select({ id: submissions.id }).from(submissions)
          .where(and(eq(submissions.orgId, orgId), eq(submissions.templateId, template.id), eq(submissions.localDate, day))).limit(1);
        if (sent) continue;
        // Claimed first, so that a slow run or two workers never send the notice twice.
        const [claimed] = await db.insert(notices).values({ templateId: template.id, localDate: day, orgId }).onConflictDoNothing().returning();
        if (!claimed) continue;
        await audit(db, { orgId, actor: 'system', action: 'checklist.missed', target: template.id, detail: { day }, requestId: 'schedule' });
        if (!settings.missedNotice || !settings.recipients.length) continue;
        await context.sendMail({
          to: settings.recipients.join(', '),
          subject: `${settings.subjectPrefix}: not sent ${day}`,
          ...letterMail({ title: 'Checklist not sent', status: 'Missing', tone: 'attention', parts: [{ text: `Nobody has sent the checklist "${template.name}" for ${day}. It was due at ${template.dueTime}.` }] }),
        }).catch(() => false);
      }
    }
  },
};

/** Daily: forget what is past its retention, uploads nobody used and old drafts. */
export const daily: ScheduledTask = {
  moduleId: manifest.id,
  async run(context) {
    const { db, orgId } = context;
    const settings = await readSettings(db, orgId);
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - settings.retentionMonths);
    const zone = await zoneOf(db, orgId);
    const old = await db.delete(submissions).where(and(eq(submissions.orgId, orgId), lt(submissions.at, cutoff))).returning({ id: submissions.id });
    const unused = await db.delete(files)
      .where(and(eq(files.orgId, orgId), eq(files.kind, 'evidence'), isNull(files.submissionId), lt(files.uploadedAt, sql`now() - make_interval(days => ${UPLOAD_KEPT_DAYS})`)))
      .returning({ id: files.id });
    await db.delete(drafts).where(and(eq(drafts.orgId, orgId), lt(drafts.updatedAt, sql`now() - make_interval(days => ${DRAFT_KEPT_DAYS})`)));
    await db.delete(notices).where(and(eq(notices.orgId, orgId), lt(notices.localDate, dayOf(cutoff, zone))));
    if (old.length || unused.length) {
      await audit(context.db, { orgId, actor: 'system', action: 'checklist.retention', detail: { checklists: old.length, uploads: unused.length }, requestId: 'daily' });
    }
  },
};
