/** Builds the report of a sent inspection and emails it, outside the request that saved it. */
import { letterMail } from '@platform/contracts';
import { audit, type ModuleJob, readCompany, type TaskContext } from '@platform/core';
import { and, eq, inArray, isNull, lt, or } from 'drizzle-orm';
import { manifest } from './manifest.js';
import { renderPdf, renderZip } from './report.js';
import { files, inspections } from './schema.js';
import { readSettings } from './store.js';

/** Both files together stay under what mail servers usually accept. The ZIP is left out first. */
const MAIL_LIMIT = 15 * 1024 * 1024;
const RETRY_AFTER_MS = 2 * 60_000;
const MESSAGE = (error: unknown) => (error instanceof Error ? error.message : 'Unknown error').slice(0, 300);
const size = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

async function buildReport(context: TaskContext, id: string): Promise<boolean> {
  const { db, orgId } = context;
  // One builder at a time: the queue and the catch-up task can both reach the same inspection.
  const [claimed] = await db.update(inspections)
    .set({ reportAttemptedAt: new Date() })
    .where(and(
      eq(inspections.id, id), eq(inspections.orgId, orgId), eq(inspections.reportStatus, 'pending'),
      or(isNull(inspections.reportAttemptedAt), lt(inspections.reportAttemptedAt, new Date(Date.now() - RETRY_AFTER_MS))),
    ))
    .returning();
  if (!claimed) return false;
  try {
    const photos = await db.select().from(files).where(and(eq(files.orgId, orgId), eq(files.inspectionId, id), eq(files.kind, 'photo')));
    const settings = await readSettings(db, orgId);
    const pdf = await renderPdf({
      company: await readCompany(db, orgId), title: settings.subjectPrefix, closet: claimed.closetCode, location: [claimed.closetLocation, claimed.closetFloor].filter(Boolean).join(', '),
      inspector: claimed.inspector, at: claimed.at, answers: claimed.answers, notes: claimed.notes, environment: claimed.environment,
      photos: photos.map((photo) => ({ name: photo.name, content: photo.content, mime: photo.mime })), imported: claimed.imported, unit: settings.unit,
    });
    const zip = await renderZip({ name: `inspection-${claimed.closetCode}-${claimed.localDate}.pdf`, content: pdf }, photos.map((photo) => ({ name: photo.name, content: photo.content })));
    await db.transaction(async (tx) => {
      await tx.delete(files).where(and(eq(files.inspectionId, id), inArray(files.kind, ['pdf', 'zip'])));
      const row = (kind: 'pdf' | 'zip', content: Buffer, mime: string) => ({
        orgId, kind, inspectionId: id, name: `inspection-${claimed.closetCode}-${claimed.localDate}.${kind}`, mime, size: content.length, content, uploadedBy: 'system',
      });
      const [pdfFile] = await tx.insert(files).values(row('pdf', pdf, 'application/pdf')).returning({ id: files.id });
      const [zipFile] = await tx.insert(files).values(row('zip', zip, 'application/zip')).returning({ id: files.id });
      await tx.update(inspections).set({ pdfFileId: pdfFile!.id, zipFileId: zipFile!.id, reportStatus: 'ready', reportError: null }).where(eq(inspections.id, id));
    });
    return true;
  } catch (error) {
    await db.update(inspections).set({ reportStatus: 'failed', reportError: MESSAGE(error) }).where(eq(inspections.id, id));
    return false;
  }
}

async function sendEmail(context: TaskContext, id: string, requestId: string): Promise<void> {
  const { db, orgId } = context;
  const settings = await readSettings(db, orgId);
  const where = and(eq(inspections.id, id), eq(inspections.orgId, orgId), eq(inspections.emailStatus, 'pending'), eq(inspections.reportStatus, 'ready'));
  if (!settings.recipients.length) {
    await db.update(inspections).set({ emailStatus: 'not_configured', emailError: null }).where(where);
    return;
  }
  // From here on whether the email left is unknown if the process stops: it is never sent again by itself.
  const [claimed] = await db.update(inspections).set({ emailStatus: 'sending', emailError: null }).where(where).returning();
  if (!claimed) return;
  const attached = await db.select().from(files).where(and(eq(files.orgId, orgId), eq(files.inspectionId, id), inArray(files.kind, ['pdf', 'zip'])));
  const pdf = attached.find((file) => file.kind === 'pdf');
  const zip = attached.find((file) => file.kind === 'zip');
  const photoCount = (await db.select({ id: files.id }).from(files).where(and(eq(files.inspectionId, id), eq(files.kind, 'photo')))).length;
  const withZip = Boolean(zip) && (pdf?.size ?? 0) + (zip?.size ?? 0) <= MAIL_LIMIT;
  const message = letterMail({
    title: settings.subjectPrefix, status: claimed.closetCode, tone: 'plain',
    parts: [
      { facts: [['Closet', claimed.closetCode], ...(claimed.closetLocation ? [['Place', claimed.closetLocation] as [string, string]] : []), ['Day', claimed.localDate], ['Inspector', claimed.inspector]] },
      ...(claimed.answers.length ? [{ facts: claimed.answers.map((answer): [string, string] => [answer.name, answer.label]) }] : []),
      ...(claimed.notes ? [{ facts: [['Notes', claimed.notes] as [string, string]] }] : []),
      { heading: 'Attached', items: [
        `The PDF report (${size(pdf?.size ?? 0)})`,
        withZip ? `The ZIP with ${photoCount} photos (${size(zip?.size ?? 0)})` : 'The ZIP with the photos is too large to attach: download it from the application.',
      ] },
    ],
  });
  try {
    const sent = await context.sendMail({
      to: settings.recipients.join(', '),
      subject: `${settings.subjectPrefix} ${claimed.closetCode} ${claimed.localDate}`,
      ...message,
      attachments: [
        ...(pdf ? [{ filename: pdf.name, content: pdf.content, contentType: pdf.mime }] : []),
        ...(withZip && zip ? [{ filename: zip.name, content: zip.content, contentType: zip.mime }] : []),
      ],
    });
    await db.update(inspections).set(sent ? { emailStatus: 'sent', emailedAt: new Date() } : { emailStatus: 'not_configured' }).where(eq(inspections.id, id));
    await audit(db, { orgId, actor: 'system', action: sent ? 'inspections.email.sent' : 'inspections.email.not_configured', target: id, requestId });
  } catch (error) {
    await db.update(inspections).set({ emailStatus: 'failed', emailError: MESSAGE(error) }).where(eq(inspections.id, id));
    await audit(db, { orgId, actor: 'system', action: 'inspections.email.failed', target: id, requestId });
  }
}

/** Idempotent: building a report twice is harmless and an email is claimed before it is sent. */
export async function deliver(context: TaskContext, id: string, requestId: string): Promise<void> {
  await buildReport(context, id);
  await sendEmail(context, id, requestId);
}

export const job: ModuleJob = {
  moduleId: manifest.id,
  async run(context, data, requestId) {
    if (typeof data.inspectionId === 'string') await deliver(context, data.inspectionId, requestId);
  },
};

/** Inspections whose report or email was left waiting, for the catch-up task. */
export const waiting = (olderThan: Date) =>
  and(
    or(eq(inspections.reportStatus, 'pending'), and(eq(inspections.emailStatus, 'pending'), eq(inspections.reportStatus, 'ready'))),
    lt(inspections.at, olderThan),
    eq(inspections.imported, false),
  );
