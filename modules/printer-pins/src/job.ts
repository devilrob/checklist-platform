/** Sends the queued PIN emails of one batch, one person at a time. */
import { audit, type ModuleJob, type TaskContext } from '@platform/core';
import { and, asc, eq } from 'drizzle-orm';
import { render } from './pin.js';
import { manifest } from './manifest.js';
import { printerUsers, sends } from './schema.js';
import { loadPerson, readTemplate } from './store.js';

/** One line of at most 240 characters; a mail server's answer that names a credential is replaced, not shown. */
export function safeError(error: unknown): string {
  const line = (error instanceof Error ? error.message : 'Unknown error').replace(/\s+/g, ' ').trim().slice(0, 240);
  return /pass(word|wd)?|token|secret|credential|api[-_ ]?key|bearer|authorization/i.test(line) ? 'The mail server refused the message (details hidden)' : line || 'Unknown error';
}

async function sendOne(context: TaskContext, send: typeof sends.$inferSelect, requestId: string) {
  const { db, orgId, secrets } = context;
  // Only the run that takes the row sends it.
  const claimed = await db
    .update(sends)
    .set({ status: 'sending', startedAt: new Date() })
    .where(and(eq(sends.id, send.id), eq(sends.status, 'queued')))
    .returning({ id: sends.id });
  if (!claimed.length) return;
  const finish = (status: 'sent' | 'failed' | 'skipped', error = '') => db.update(sends).set({ status, error }).where(eq(sends.id, send.id));

  // Read now: a PIN replaced or a person deactivated since the request counts.
  const [user] = await db.select().from(printerUsers).where(and(eq(printerUsers.id, send.userId), eq(printerUsers.orgId, orgId)));
  if (!user || user.deletedAt || user.status !== 'active') return finish('skipped', 'left_out');
  try {
    const message = render(await readTemplate(db, orgId), await loadPerson(db, secrets, user));
    const delivered = await context.sendMail({ to: user.email, subject: message.subject, text: message.body });
    if (!delivered) return finish('failed', 'Mail is not configured');
  } catch (error) {
    return finish('failed', safeError(error));
  }
  // Before the send is closed: a new PIN is refused while it is open, so this is never written over one.
  await db.update(printerUsers).set({ lastEmailedAt: new Date(), toldAt: new Date() }).where(eq(printerUsers.id, user.id));
  await finish('sent');
  await audit(db, { orgId, actor: send.requestedBy, action: 'printer.pin.emailed', target: user.id, requestId });
}

export const job: ModuleJob = {
  moduleId: manifest.id,
  async run(context, data, requestId) {
    const batch = await context.db
      .select()
      .from(sends)
      .where(and(eq(sends.orgId, context.orgId), eq(sends.batchId, String(data.batchId)), eq(sends.status, 'queued')))
      .orderBy(asc(sends.createdAt));
    for (const send of batch) await sendOne(context, send, requestId);
  },
};
