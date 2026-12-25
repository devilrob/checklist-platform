/** Mails a notice from the queue, outside the request that saved it. */
import { audit, type ModuleJob, type TaskContext } from '@platform/core';
import { and, asc, desc, eq, inArray, lt, lte, ne, notExists, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { INITIAL_STATUS, isLive } from './model.js';
import { manifest } from './manifest.js';
import { htmlToText, render, type TimelineEntry } from './render.js';
import { emails, incidents, updates } from './schema.js';
import { organizationName, readSettings, zoneOf } from './store.js';

const MESSAGE = (error: unknown) => (error instanceof Error ? error.message : 'Unknown error').slice(0, 300);
const REFERENCES_KEPT = 12;

/** The public address of a notice, or empty when it has no live page or the link was revoked. */
export const statusLink = (base: string, token: string | null, revoked: boolean) => (base && token && !revoked ? `${base.replace(/\/+$/, '')}/status/${token}` : '');

async function build(context: TaskContext, email: typeof emails.$inferSelect) {
  const { db, orgId } = context;
  if (email.kind === 'test' || !email.incidentId) return { subject: email.subject, html: email.html ?? '', text: htmlToText(email.html ?? ''), inReplyTo: undefined, references: undefined };
  const [incident] = await db.select().from(incidents).where(and(eq(incidents.id, email.incidentId), eq(incidents.orgId, orgId)));
  if (!incident) throw new Error('The notice no longer exists.');
  const settings = await readSettings(db, orgId);
  const all = await db.select().from(updates).where(and(eq(updates.incidentId, incident.id), eq(updates.visibility, 'public'), ne(updates.kind, 'initial'))).orderBy(desc(updates.createdAt));
  const upTo = email.updateId ? all.find((entry) => entry.id === email.updateId) : undefined;
  // The first notice says what was true when it was made; an update says what was true when it was posted; a resend says what is true now.
  const shown = email.kind === 'initial' ? [] : email.kind === 'update' && upTo ? all.filter((entry) => entry.createdAt <= upTo.createdAt) : all;
  const timeline: TimelineEntry[] = shown.map((entry) => ({ text: entry.text, at: entry.createdAt.toISOString(), status: entry.kind === 'status' ? entry.status : null }));
  const rendered = render({
    type: incident.type, template: { subject: incident.templateSubject, html: incident.templateHtml }, number: incident.number, status: email.kind === 'initial' ? INITIAL_STATUS[incident.type] : email.kind === 'update' && upTo?.status ? upTo.status : incident.status, fields: incident.fields,
    zone: await zoneOf(db, orgId), organization: await organizationName(db, orgId), serviceDeskContact: settings.serviceDeskContact,
    statusLink: isLive(incident.type) ? statusLink(settings.publicBaseUrl, incident.publicToken, Boolean(incident.linkRevokedAt)) : '', timeline, announce: email.kind === 'update' || (email.kind === 'resend' && shown.length > 0),
  });
  // The first message that left (or may have) opens the thread; everything after answers it. One that failed was never received, so nothing answers it.
  const [first] = await db.select({ messageId: emails.messageId }).from(emails)
    .where(and(eq(emails.incidentId, incident.id), inArray(emails.status, ['sent', 'sending']), ne(emails.id, email.id), lt(emails.createdAt, email.createdAt))).orderBy(asc(emails.createdAt)).limit(1);
  const earlier = await db.select({ messageId: emails.messageId }).from(emails)
    .where(and(eq(emails.incidentId, incident.id), eq(emails.status, 'sent'), ne(emails.id, email.id))).orderBy(desc(emails.createdAt)).limit(REFERENCES_KEPT);
  return {
    subject: first ? `Re: ${rendered.subject}` : rendered.subject, html: rendered.html, text: rendered.text,
    inReplyTo: first?.messageId, references: first && [...new Set([first.messageId, ...earlier.map((row) => row.messageId).reverse()])],
  };
}

/** An update waits a second behind the first notice, so that its own job does not find it early. */
const SLACK_MS = 2000;

/** Sends an email, then the updates that were waiting behind it. */
export async function deliver(context: TaskContext, id: string, requestId: string): Promise<void> {
  const { db, orgId } = context;
  let next: string | undefined = id;
  while (next) {
    const incidentId: string | null | undefined = await deliverOne(context, next, requestId);
    const [behind]: { id: string }[] = incidentId ? await db.select({ id: emails.id }).from(emails)
      .where(and(eq(emails.orgId, orgId), eq(emails.incidentId, incidentId), eq(emails.kind, 'update'), eq(emails.status, 'pending'), lte(emails.dueAt, new Date(Date.now() + SLACK_MS)))).orderBy(asc(emails.createdAt)).limit(1) : [];
    next = behind?.id;
  }
}

/** Idempotent: an email is claimed before it is sent, and one that may have left is never sent again by itself. Answers whose email it was, or nothing if it was not its turn. */
async function deliverOne(context: TaskContext, id: string, requestId: string): Promise<string | null | undefined> {
  const { db, orgId } = context;
  const first = alias(emails, 'first_notice');
  const [claimed] = await db.update(emails).set({ status: 'sending', error: null, attemptedAt: new Date() })
    .where(and(eq(emails.id, id), eq(emails.orgId, orgId), eq(emails.status, 'pending'), lte(emails.dueAt, new Date(Date.now() + SLACK_MS)),
      // An update never overtakes an earlier notice or update: it waits while that one is queued or being sent (a sending that stalled for ten minutes was abandoned).
      or(ne(emails.kind, 'update'), notExists(db.select({ one: sql`1` }).from(first).where(and(
        eq(first.incidentId, emails.incidentId), inArray(first.kind, ['initial', 'update']), lt(first.createdAt, emails.createdAt),
        or(eq(first.status, 'pending'), and(eq(first.status, 'sending'), sql`${first.attemptedAt} > now() - interval '10 minutes'`)),
      )))))).returning();
  if (!claimed) return undefined;
  const settings = await readSettings(db, orgId);
  try {
    const content = await build(context, claimed);
    await db.update(emails).set({ subject: content.subject }).where(eq(emails.id, id));
    const result = await context.sendMail({
      to: claimed.toList.join(', '), ...(claimed.ccList.length && { cc: claimed.ccList.join(', ') }), ...(claimed.bccList.length && { bcc: claimed.bccList.join(', ') }),
      ...(settings.replyTo && { replyTo: settings.replyTo }), subject: content.subject, text: content.text, html: content.html, messageId: claimed.messageId,
      ...(content.inReplyTo && { inReplyTo: content.inReplyTo }), ...(content.references?.length && { references: content.references }),
    });
    if (result === false) {
      await db.update(emails).set({ status: 'not_configured' }).where(eq(emails.id, id));
      await audit(db, { orgId, actor: 'system', action: 'notifications.email.not_configured', target: id, requestId });
      return claimed.incidentId;
    }
    const rejected = typeof result === 'object' ? result.rejected : [];
    const nobody = typeof result === 'object' && result.accepted.length === 0 && rejected.length > 0;
    await db.update(emails).set(nobody
      ? { status: 'failed', error: `The mail server rejected every address: ${rejected.join(', ')}`.slice(0, 300), rejected }
      : { status: 'sent', sentAt: new Date(), rejected }).where(eq(emails.id, id));
    await audit(db, { orgId, actor: 'system', action: nobody ? 'notifications.email.failed' : 'notifications.email.sent', target: id, detail: { rejected: rejected.length }, requestId });
  } catch (error) {
    await db.update(emails).set({ status: 'failed', error: MESSAGE(error) }).where(eq(emails.id, id));
    await audit(db, { orgId, actor: 'system', action: 'notifications.email.failed', target: id, requestId });
  }
  return claimed.incidentId;
}

export const job: ModuleJob = {
  moduleId: manifest.id,
  async run(context, data, requestId) {
    if (typeof data.emailId === 'string') await deliver(context, data.emailId, requestId);
  },
};

/** Emails left waiting: the queue lost them, or they are scheduled and the time has come. */
export const waiting = (olderThan: Date) =>
  and(eq(emails.status, 'pending'), lte(emails.dueAt, new Date()), or(eq(emails.scheduled, true), lt(emails.dueAt, olderThan)));
