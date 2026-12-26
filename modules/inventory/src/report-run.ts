import { letterMail } from '@platform/contracts';
import { isClosed } from './lifecycle.js';
import { audit } from '@platform/core';
import type { Db } from '@platform/db';
import { and, eq } from 'drizzle-orm';
import { noteItems } from './notes.js';
import { overview } from './overview.js';
import { buildWorkbook, CoverageHeld, ReportBlocked } from './report-build.js';
import { monthlyName, reportMonth } from './report-name.js';
import { syncAll } from './sync.js';
import { reportOf, sectionsOf, type Settings } from './model.js';
import { type MailFacts, reportLetter, reportSubject } from './report-mail.js';
import { readScanMonth } from './scan-month.js';
import { findings, reportRuns } from './schema.js';
import { loadAssets, loadNotes, readSettings } from './store.js';
import type { TaskContext } from '@platform/core';
import { view } from './vulnerabilities-api.js';

export type Mail = typeof reportRuns.$inferSelect['mail'];

/** What the message says, taken from the same numbers as the screen. */
export async function mailFacts(db: Db, orgId: string, now: Date, topLimit = 5): Promise<MailFacts> {
  const [month, data, settings, assets, saved, rows] = await Promise.all([
    readScanMonth(db, orgId, now), overview(db, orgId, 90, now), readSettings(db, orgId), loadAssets(db, orgId), loadNotes(db, orgId), db.select().from(findings).where(eq(findings.orgId, orgId)),
  ]);
  const items = noteItems(assets, saved, settings.notes);
  const byProblem = new Map<string, number>();
  for (const item of items.filter((entry) => !entry.satisfied)) byProblem.set(item.problem, (byProblem.get(item.problem) ?? 0) + 1);
  const keys = new Set(assets.map((asset) => asset.key));
  const order = { critical: 0, high: 1, medium: 2, low: 3 };
  const open = rows.filter((row) => !isClosed(row.status) && month.counts(row) && (row.bucket === 'critical' || row.bucket === 'high'))
    .map((row) => ({ row, overdue: view(row, settings.vulnerabilities, keys, now.getTime()).sla.state === 'overdue' }))
    .sort((a, b) => order[a.row.bucket] - order[b.row.bucket] || Number(b.overdue) - Number(a.overdue) || b.row.severity - a.row.severity).slice(0, topLimit);
  const name = reportMonth(now, now, month.zone);
  return {
    month: name.month, year: name.year, summary: data.executive, observations: data.notes, classes: data.classes,
    actions: [...byProblem.entries()].map(([problem, devices]) => ({ problem, devices })).sort((a, b) => b.devices - a.devices),
    approvedExceptions: items.filter((entry) => entry.status === 'Approved Exception').length,
    topOpen: open.map(({ row, overdue }) => ({ device: row.hostname || row.ip, title: row.title, bucket: row.bucket, overdue })),
  };
}

/** The link to the reports screen, which asks for sign-in; none when it is off or the address is not set. */
const linkOf = (report: Settings['report']) => (report.link && report.publicBaseUrl ? `${report.publicBaseUrl.replace(/\/+$/, '')}/inventory` : '');

/** The message as it would go, and who it would go to, without sending anything. */
export async function previewMail(db: Db, orgId: string) {
  const now = new Date();
  const settings = await readSettings(db, orgId);
  const report = reportOf(settings);
  const facts = await mailFacts(db, orgId, now, report.topOpenLimit);
  return { subject: reportSubject(facts.month, facts.year, report.subject), to: report.recipients, cc: report.cc, body: letterMail(reportLetter(facts, sectionsOf(report), report.attach, '', linkOf(report))).text, attach: report.attach };
}

/** Builds the workbook of a queued run, keeps it, and sends it when asked. A run never stays queued. */
export async function runReport(context: Pick<TaskContext, 'db' | 'orgId' | 'secrets' | 'sendMail'>, runId: string, send: boolean, requestId: string): Promise<void> {
  const { db, orgId } = context;
  const started = Date.now();
  const finish = (changes: Partial<typeof reportRuns.$inferInsert>) => db.update(reportRuns).set({ finishedAt: new Date(), durationMs: Date.now() - started, ...changes }).where(and(eq(reportRuns.id, runId), eq(reportRuns.orgId, orgId)));
  try {
    // The report is of what the systems say now, not of the last daily read. A source that fails keeps its earlier data and says so.
    await syncAll(context, requestId);
    const built = await buildWorkbook(db, orgId);
    const fileName = monthlyName(built.now, built.now, built.zone);
    // The email takes its numbers as of this moment, so it counts the scans the workbook counts.
    await finish({ status: 'ok', finishedAt: built.now, fileName, content: built.content, devices: built.devices, findings: built.findings, uploads: built.uploads });
    if (send) await sendRun(context, runId, requestId);
    await audit(db, { orgId, actor: 'system', action: 'inventory.report.ready', target: runId, detail: { devices: built.devices, findings: built.findings }, requestId });
  } catch (error) {
    const blocked = error instanceof ReportBlocked;
    const held = error instanceof CoverageHeld;
    await finish({ status: 'failed', error: blocked ? `notes_required:${error.count}` : held ? `coverage_notes_required:${error.check.blockers.reduce((sum, entry) => sum + entry.count, 0)}` : 'failed' });
    await audit(db, { orgId, actor: 'system', action: 'inventory.report.failed', target: runId, detail: { reason: blocked ? 'notes_required' : held ? 'coverage_notes_required' : 'error' }, requestId });
  }
}

/** Sends the kept workbook of a run to the people set in the report settings, or says why it did not. */
export async function sendRun(context: Parameters<typeof runReport>[0], runId: string, requestId: string): Promise<Mail> {
  const { db, orgId } = context;
  const [run] = await db.select().from(reportRuns).where(and(eq(reportRuns.id, runId), eq(reportRuns.orgId, orgId)));
  const settings = await readSettings(db, orgId);
  const save = async (mail: Mail) => { await db.update(reportRuns).set({ mail }).where(and(eq(reportRuns.id, runId), eq(reportRuns.orgId, orgId))); return mail; };
  const at = new Date().toISOString();
  const report = reportOf(settings);
  const to = report.recipients;
  if (!run?.content) return save({ state: 'skipped', at, to, reason: 'no_workbook' });
  if (!to.length) return save({ state: 'skipped', at, to, reason: 'no_recipients' });
  const tooBig = run.content.length > report.maxAttachmentMb * 1024 * 1024;
  const attach = report.attach && !tooBig;
  const facts = await mailFacts(db, orgId, run.finishedAt ?? run.createdAt, report.topOpenLimit);
  try {
    const sent = await context.sendMail({
      to: to.join(', '), ...(report.cc.length ? { cc: report.cc.join(', ') } : {}), subject: reportSubject(facts.month, facts.year, report.subject),
      ...letterMail(reportLetter(facts, sectionsOf(report), attach, tooBig && report.attach ? 'The workbook is too big to attach: download it from the report history.' : 'Download the workbook from the report history.', linkOf(report))),
      attachments: attach ? [{ filename: run.fileName, content: run.content, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }] : [],
    });
    const mail = await save(sent === false ? { state: 'skipped', at, to, reason: 'mail_not_configured' } : { state: 'sent', at, to, reason: tooBig && report.attach ? 'too_big_to_attach' : '' });
    await audit(db, { orgId, actor: 'system', action: `inventory.report.email.${mail.state}`, target: runId, requestId });
    return mail;
  } catch {
    return save({ state: 'failed', at, to, reason: 'send_failed' });
  }
}
