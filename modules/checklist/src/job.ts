/** Builds the report of a sent checklist and emails it, outside the request that saved it. */
import { letterMail } from '@platform/contracts';
import { audit, type ModuleJob, readCompany, type TaskContext } from '@platform/core';
import { and, eq, inArray, isNull, lt, or } from 'drizzle-orm';
import { count, stateOf } from './model.js';
import { outcome, renderPdf, renderZip } from './report.js';
import { files, submissions } from './schema.js';
import { readSettings } from './store.js';
import { manifest } from './manifest.js';

/** Both files together stay under what mail servers usually accept. The ZIP is left out first. */
const MAIL_LIMIT = 15 * 1024 * 1024;
const RETRY_AFTER_MS = 2 * 60_000;
const MESSAGE = (error: unknown) => (error instanceof Error ? error.message : 'Unknown error').slice(0, 300);
const size = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

async function buildReport(context: TaskContext, id: string): Promise<boolean> {
  const { db, orgId } = context;
  // One builder at a time: the queue and the catch-up task can both reach the same checklist.
  const [claimed] = await db.update(submissions)
    .set({ reportAttemptedAt: new Date() })
    .where(and(
      eq(submissions.id, id), eq(submissions.orgId, orgId), eq(submissions.reportStatus, 'pending'),
      or(isNull(submissions.reportAttemptedAt), lt(submissions.reportAttemptedAt, new Date(Date.now() - RETRY_AFTER_MS))),
    ))
    .returning();
  if (!claimed) return false;
  try {
    const evidenceFiles = await db.select().from(files).where(and(eq(files.orgId, orgId), eq(files.submissionId, id), eq(files.kind, 'evidence')));
    const settings = await readSettings(db, orgId);
    const pdf = await renderPdf({
      id, company: await readCompany(db, orgId), title: settings.subjectPrefix, templateName: claimed.templateName, templateVersion: claimed.templateVersion,
      responsible: claimed.responsible, at: claimed.at, answers: claimed.answers, evidence: claimed.evidence,
      fileNames: evidenceFiles.map((file) => file.name), imported: claimed.imported,
    });
    const zip = await renderZip({ name: `checklist-${claimed.localDate}.pdf`, content: pdf }, evidenceFiles.map((file) => ({ name: file.name, content: file.content })));
    await db.transaction(async (tx) => {
      await tx.delete(files).where(and(eq(files.submissionId, id), inArray(files.kind, ['pdf', 'zip'])));
      const row = (kind: 'pdf' | 'zip', content: Buffer, mime: string) => ({
        orgId, kind, submissionId: id, name: `checklist-${claimed.localDate}.${kind}`, mime, size: content.length, content, uploadedBy: 'system',
      });
      const [pdfFile] = await tx.insert(files).values(row('pdf', pdf, 'application/pdf')).returning({ id: files.id });
      const [zipFile] = await tx.insert(files).values(row('zip', zip, 'application/zip')).returning({ id: files.id });
      await tx.update(submissions).set({ pdfFileId: pdfFile!.id, zipFileId: zipFile!.id, reportStatus: 'ready', reportError: null }).where(eq(submissions.id, id));
    });
    return true;
  } catch (error) {
    await db.update(submissions).set({ reportStatus: 'failed', reportError: MESSAGE(error) }).where(eq(submissions.id, id));
    return false;
  }
}

async function sendEmail(context: TaskContext, id: string, requestId: string): Promise<void> {
  const { db, orgId } = context;
  const settings = await readSettings(db, orgId);
  const where = and(eq(submissions.id, id), eq(submissions.orgId, orgId), eq(submissions.emailStatus, 'pending'), eq(submissions.reportStatus, 'ready'));
  if (!settings.recipients.length) {
    await db.update(submissions).set({ emailStatus: 'not_configured', emailError: null }).where(where);
    return;
  }
  // From here on whether the email left is unknown if the process stops: it is never sent again by itself.
  const [claimed] = await db.update(submissions).set({ emailStatus: 'sending', emailError: null }).where(where).returning();
  if (!claimed) return;
  const attached = await db.select().from(files).where(and(eq(files.orgId, orgId), eq(files.submissionId, id), inArray(files.kind, ['pdf', 'zip'])));
  const pdf = attached.find((file) => file.kind === 'pdf');
  const zip = attached.find((file) => file.kind === 'zip');
  const evidenceCount = (await db.select({ id: files.id }).from(files).where(and(eq(files.submissionId, id), eq(files.kind, 'evidence')))).length;
  const withZip = Boolean(zip) && (pdf?.size ?? 0) + (zip?.size ?? 0) <= MAIL_LIMIT;
  const totals = count(claimed.answers, claimed.evidence);
  const attention = claimed.answers.flatMap((answer) => {
    const state = stateOf(answer, claimed.evidence);
    if (state === 'fail') return [`${answer.label}: FAILED. ${answer.note}`];
    return state === 'attention' || state === 'unverified' ? [`${answer.label}: ${state === 'unverified' ? 'NOT VERIFIED' : 'ATTENTION'}. ${claimed.evidence[answer.source ?? '']?.summary ?? ''}`] : [];
  });
  const result = outcome(claimed.answers, claimed.evidence);
  const message = letterMail({
    title: settings.subjectPrefix, status: result.text, tone: result.tone === 'ok' ? 'ok' : result.tone === 'bad' ? 'attention' : 'plain',
    parts: [
      { facts: [
        ['Checklist', `${claimed.templateName} (version ${claimed.templateVersion})`], ['Day', claimed.localDate], ['Responsible', claimed.responsible],
        ['Result', `${totals.ok} OK, ${totals.fail} failed, ${totals.attention} need attention, ${totals.na} not applicable, ${totals.unanswered} not answered`],
      ] },
      attention.length ? { heading: 'Needs attention', items: attention } : { text: 'Nothing needs attention.' },
      { heading: 'Attached', items: [
        `The PDF report (${size(pdf?.size ?? 0)})`,
        withZip ? `The ZIP with ${evidenceCount} evidence files (${size(zip?.size ?? 0)})` : 'The ZIP with the evidence is too large to attach: download it from the application.',
      ] },
    ],
  });
  try {
    const sent = await context.sendMail({
      to: settings.recipients.join(', '),
      subject: `${settings.subjectPrefix} ${claimed.localDate}`,
      ...message,
      attachments: [
        ...(pdf ? [{ filename: pdf.name, content: pdf.content, contentType: pdf.mime }] : []),
        ...(withZip && zip ? [{ filename: zip.name, content: zip.content, contentType: zip.mime }] : []),
      ],
    });
    await db.update(submissions).set(sent ? { emailStatus: 'sent', emailedAt: new Date() } : { emailStatus: 'not_configured' }).where(eq(submissions.id, id));
    await audit(db, { orgId, actor: 'system', action: sent ? 'checklist.email.sent' : 'checklist.email.not_configured', target: id, requestId });
  } catch (error) {
    await db.update(submissions).set({ emailStatus: 'failed', emailError: MESSAGE(error) }).where(eq(submissions.id, id));
    await audit(db, { orgId, actor: 'system', action: 'checklist.email.failed', target: id, requestId });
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
    if (typeof data.submissionId === 'string') await deliver(context, data.submissionId, requestId);
  },
};

/** Checklists whose report or email was left waiting, for the catch-up task. */
export const waiting = (olderThan: Date) =>
  and(
    or(eq(submissions.reportStatus, 'pending'), and(eq(submissions.emailStatus, 'pending'), eq(submissions.reportStatus, 'ready'))),
    lt(submissions.at, olderThan),
  );
