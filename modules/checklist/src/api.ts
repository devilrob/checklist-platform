import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, Inject, Module, NotFoundException, Param,
  ParseIntPipe, ParseUUIDPipe, PayloadTooLargeException, Post, Put, Query, Req, Res,
} from '@nestjs/common';
import { audit, type Evidence, type EvidenceSource, mimeFor, refusal as fileRefusal, type SecretStore, writeSetting } from '@platform/core';
import { type CurrentSession, DB, EVIDENCE, Permission, RequestId, RequiresModule, SECRETS, Session, Validate, JOBS } from '@platform/core/nest';
import { users, type Db } from '@platform/db';
import { type Jobs, MODULE_JOB } from '@platform/jobs';
import { and, asc, desc, eq, inArray, isNull, type SQL, sql } from 'drizzle-orm';
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { manifest } from './manifest.js';
import { renderArchive } from './report.js';
import {
  type Answer, type ArchiveInput, archiveSchema, count, type Compliance, type Draft, type DraftInput, draftSchema, MAX_UPLOAD_BYTES_PER_PERSON, MAX_UPLOADS_PER_PERSON, PAGE_SIZE,
  refusal, type Row, type Settings, settingsSchema, SETTINGS_KEY, type SubmissionDetail, type SubmissionInput, type SubmissionList,
  type SubmissionRow, submissionSchema, type Template, type TemplateInput, templateSchema, type Today, type UploadedFile, type VersionSummary,
} from './model.js';
import { addDays, dayOf, daysOfMonth, nextDue, stateOf } from './schedule.js';
import { drafts, files, submissions, templates, templateVersions } from './schema.js';
import { readSettings, zoneOf } from './store.js';

export { manifest } from './manifest.js';
export { migrations } from './migrations.js';

interface UploadRequest {
  file(): Promise<{ filename: string; toBuffer(): Promise<Buffer> } | undefined>;
}
interface Reply {
  header(name: string, value: string): Reply;
  send(body: Buffer): void;
}

const notFound = () => new NotFoundException({ error: 'not_found' });
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const RECENT_DAYS = 30;

const toTemplate = (row: typeof templates.$inferSelect, rows: Row[]): Template => ({
  id: row.id, name: row.name, days: row.days, dueTime: row.dueTime, graceMinutes: row.graceMinutes, active: row.active, version: row.version, rows,
});

const uploaded = (row: Pick<typeof files.$inferSelect, 'id' | 'name' | 'size' | 'mime'>): UploadedFile =>
  ({ id: row.id, name: row.name, size: row.size, mime: row.mime });

/** The rows as a comparison sees them: the same whatever order the fields arrived in. */
const fingerprint = (rows: Row[]) => JSON.stringify(rows.map((row) => [row.id, row.label, row.minutes, row.link, row.kind, row.source ?? null, row.required]));

const searchOf = (parts: string[]) => parts.join(' ').toLowerCase().slice(0, 20_000);

/** What the person answered in each row, with the row as it was then. */
const answersOf = (rows: (Pick<Answer, 'label' | 'kind' | 'source' | 'required'> & { id: string })[], input: SubmissionInput): Answer[] => rows.map((row) => {
  const given = input.answers.find((answer) => answer.rowId === row.id);
  return {
    rowId: row.id, label: row.label, kind: row.kind, ...(row.source && { source: row.source }), required: row.required,
    status: row.kind === 'manual' ? (given?.status ?? null) : null, note: (given?.note ?? '').trim(),
  };
});

/** The same for the same person sending the same thing again, so that a repeated send is recognised. */
const hashOf = (userId: string, input: SubmissionInput, answers: Answer[]) => createHash('sha256')
  .update(JSON.stringify({ user: userId, template: input.templateId, version: input.version, answers, files: [...input.fileIds].sort() }))
  .digest('hex');

@Controller('api/checklist')
@RequiresModule(manifest.id)
class ChecklistController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(SECRETS) private readonly secrets: SecretStore,
    @Inject(JOBS) private readonly jobs: Jobs,
    @Inject(EVIDENCE) private readonly sources: EvidenceSource[],
  ) {}

  // ---- Templates ----

  @Get('sources')
  @Permission('checklist.read')
  listSources() {
    return this.sources.map((source) => ({ id: source.id }));
  }

  @Get('templates')
  @Permission('checklist.read')
  async listTemplates(@Session() session: CurrentSession): Promise<Template[]> {
    const rows = await this.db.select().from(templates).where(eq(templates.orgId, session.orgId)).orderBy(asc(sql`lower(${templates.name})`));
    if (!rows.length) return [];
    const versions = await this.db.select().from(templateVersions).where(inArray(templateVersions.templateId, rows.map((row) => row.id)));
    return rows.map((row) => toTemplate(row, versions.find((version) => version.templateId === row.id && version.version === row.version)?.rows ?? []));
  }

  /** What there is to do today: each active checklist, whether it was sent, and how far the person asking has got. */
  @Get('today')
  @Permission('checklist.read')
  async today(@Session() session: CurrentSession): Promise<Today> {
    const now = new Date();
    const zone = await zoneOf(this.db, session.orgId);
    const today = dayOf(now, zone);
    const [list, sent, mine] = await Promise.all([
      this.db.select({ template: templates, rows: templateVersions.rows }).from(templates)
        .innerJoin(templateVersions, and(eq(templateVersions.templateId, templates.id), eq(templateVersions.version, templates.version)))
        .where(and(eq(templates.orgId, session.orgId), eq(templates.active, true))).orderBy(asc(sql`lower(${templates.name})`)),
      this.db.select({ id: submissions.id, templateId: submissions.templateId, at: submissions.at, responsible: submissions.responsible }).from(submissions)
        .where(and(eq(submissions.orgId, session.orgId), eq(submissions.localDate, today))).orderBy(desc(submissions.at)),
      this.db.select().from(drafts).where(and(eq(drafts.orgId, session.orgId), eq(drafts.userId, session.userId))),
    ]);
    return {
      today,
      items: list.map(({ template, rows }) => {
        const last = sent.find((entry) => entry.templateId === template.id);
        const draft = mine.find((entry) => entry.templateId === template.id);
        const known = draft?.answers.filter((answer) => rows.some((row) => row.id === answer.rowId)) ?? [];
        const manual = rows.filter((row) => row.kind === 'manual');
        const schedule = { days: template.days, dueTime: template.dueTime, graceMinutes: template.graceMinutes, since: dayOf(template.createdAt, zone) };
        return {
          id: template.id, name: template.name, days: template.days, dueTime: template.dueTime, points: rows.length,
          state: stateOf(schedule, today, new Set(last ? [today] : []), now, zone),
          sent: last ? { id: last.id, at: last.at.toISOString(), responsible: last.responsible } : null,
          draft: draft && (known.some((answer) => answer.status || answer.note) || draft.fileIds.length)
            ? { answered: manual.filter((row) => known.some((answer) => answer.rowId === row.id && answer.status)).length, total: manual.length } : null,
          next: nextDue(template.days, today),
        };
      }),
    };
  }

  @Get('templates/:id/versions')
  @Permission('checklist.read')
  async versions(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<VersionSummary[]> {
    await this.ownTemplate(this.db, id, session.orgId);
    const rows = await this.db.select().from(templateVersions).where(eq(templateVersions.templateId, id)).orderBy(desc(templateVersions.version));
    return rows.map((row) => ({ version: row.version, savedBy: row.savedBy, savedAt: row.savedAt.toISOString(), rows: row.rows.length }));
  }

  @Get('templates/:id/versions/:version')
  @Permission('checklist.read')
  async oldVersion(@Param('id', ParseUUIDPipe) id: string, @Param('version', ParseIntPipe) version: number, @Session() session: CurrentSession) {
    await this.ownTemplate(this.db, id, session.orgId);
    const [row] = await this.db.select().from(templateVersions).where(and(eq(templateVersions.templateId, id), eq(templateVersions.version, version)));
    if (!row) throw notFound();
    return { version, rows: row.rows };
  }

  @Post('templates')
  @Permission('checklist.manage')
  async createTemplate(@Body(new Validate(templateSchema)) input: TemplateInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const rows = this.checkRows(input);
    const created = await this.db.transaction(async (tx) => {
      const [template] = await tx.insert(templates).values({
        orgId: session.orgId, name: input.name, days: input.days, dueTime: input.dueTime, graceMinutes: input.graceMinutes, active: input.active,
      }).returning();
      await tx.insert(templateVersions).values({ templateId: template!.id, version: 1, orgId: session.orgId, rows, savedBy: session.email });
      return template!;
    });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'checklist.template.created', target: created.id, detail: { name: input.name }, requestId });
    return toTemplate(created, rows);
  }

  @Put('templates/:id')
  @Permission('checklist.manage')
  async saveTemplate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(templateSchema)) input: TemplateInput,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const rows = this.checkRows(input);
    const saved = await this.db.transaction(async (tx) => {
      const [current] = await tx.select().from(templates).where(and(eq(templates.id, id), eq(templates.orgId, session.orgId))).for('update');
      if (!current) throw notFound();
      const [last] = await tx.select().from(templateVersions).where(and(eq(templateVersions.templateId, id), eq(templateVersions.version, current.version)));
      // Only a change of rows is a new version; the schedule and the name apply to all.
      const changed = fingerprint(last?.rows ?? []) !== fingerprint(rows);
      const version = changed ? current.version + 1 : current.version;
      if (changed) await tx.insert(templateVersions).values({ templateId: id, version, orgId: session.orgId, rows, savedBy: session.email });
      const [template] = await tx.update(templates)
        .set({ name: input.name, days: input.days, dueTime: input.dueTime, graceMinutes: input.graceMinutes, active: input.active, version })
        .where(eq(templates.id, id)).returning();
      return template!;
    });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'checklist.template.saved', target: id, detail: { name: input.name, version: saved.version }, requestId });
    return toTemplate(saved, rows);
  }

  /**
   * Takes the list away, with what people had half filled in. The checklists already sent stay in the history, with their name,
   * answers and reports, because they are the proof that the work was done.
   */
  @Delete('templates/:id')
  @Permission('checklist.manage')
  async removeTemplate(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [removed] = await this.db.delete(templates).where(and(eq(templates.id, id), eq(templates.orgId, session.orgId))).returning({ name: templates.name });
    if (!removed) throw notFound();
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'checklist.template.deleted', target: id, detail: { name: removed.name }, requestId });
    return { ok: true };
  }

  // ---- Drafts ----

  /** What a source reads right now, so the person sees what a send would record. Reading may take a new check, so it is a POST. */
  @Post('evidence/:source')
  @Permission('checklist.run')
  async preview(@Param('source') source: string, @Session() session: CurrentSession): Promise<Evidence> {
    const found = this.sources.find((entry) => entry.id === source);
    if (!found) throw new NotFoundException({ error: 'not_found' });
    return found.capture({ db: this.db, orgId: session.orgId, secrets: this.secrets }, session.email)
      .catch((): Evidence => ({ status: 'unverified', summary: 'This could not be read, so it was not verified.', lines: [], at: new Date().toISOString() }));
  }

  @Get('templates/:id/draft')
  @Permission('checklist.run')
  async draft(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<Draft | null> {
    const [row] = await this.db.select().from(drafts).where(and(eq(drafts.templateId, id), eq(drafts.userId, session.userId), eq(drafts.orgId, session.orgId)));
    if (!row) return null;
    return { version: row.version, answers: row.answers, files: await this.pendingFiles(session, row.fileIds), updatedAt: row.updatedAt.toISOString() };
  }

  @Put('templates/:id/draft')
  @Permission('checklist.run')
  async saveDraft(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(draftSchema)) input: DraftInput, @Session() session: CurrentSession) {
    await this.ownTemplate(this.db, id, session.orgId);
    const kept = (await this.pendingFiles(session, input.fileIds)).map((file) => file.id);
    const values = { version: input.version, answers: input.answers, fileIds: kept, updatedAt: new Date() };
    await this.db.insert(drafts).values({ templateId: id, userId: session.userId, orgId: session.orgId, ...values })
      .onConflictDoUpdate({ target: [drafts.templateId, drafts.userId], set: values });
    return { ok: true };
  }

  @Delete('templates/:id/draft')
  @Permission('checklist.run')
  async discardDraft(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession) {
    await this.db.delete(drafts).where(and(eq(drafts.templateId, id), eq(drafts.userId, session.userId), eq(drafts.orgId, session.orgId)));
    return { ok: true };
  }

  // ---- Evidence files ----

  @Post('files')
  @Permission('checklist.run')
  async upload(@Req() request: UploadRequest, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<UploadedFile> {
    const part = await request.file();
    if (!part) throw new BadRequestException({ error: 'file_required' });
    const content = await part.toBuffer().catch((error: { statusCode?: number }) => {
      if (error.statusCode === 413) throw new PayloadTooLargeException({ error: 'file_too_large' });
      throw error;
    });
    const name = part.filename.replace(/[\p{Cc}\\/]/gu, '_').slice(-255);
    const reason = fileRefusal(name, content);
    if (reason) throw new BadRequestException({ error: reason });
    const stored = await this.db.transaction(async (tx) => {
      // One upload at a time per person, so that the quota cannot be passed by two at once.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`checklist.upload.${session.userId}`}))`);
      const [held] = await tx.select({ n: sql<number>`count(*)::int`, bytes: sql<number>`coalesce(sum(${files.size}), 0)::float8` }).from(files)
        .where(and(eq(files.orgId, session.orgId), eq(files.kind, 'evidence'), isNull(files.submissionId), eq(files.uploadedBy, session.email)));
      if (held!.n >= MAX_UPLOADS_PER_PERSON || held!.bytes + content.length > MAX_UPLOAD_BYTES_PER_PERSON) throw new ConflictException({ error: 'quota_exceeded' });
      const [file] = await tx.insert(files).values({
        orgId: session.orgId, kind: 'evidence', name, mime: mimeFor(name), size: content.length, content, uploadedBy: session.email,
      }).returning();
      return file!;
    });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'checklist.file.uploaded', target: stored.id, detail: { name }, requestId });
    return uploaded(stored);
  }

  @Get('files/:id')
  @Permission('checklist.read')
  async download(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @Res() reply: Reply) {
    const [file] = await this.db.select().from(files).where(and(eq(files.id, id), eq(files.orgId, session.orgId)));
    if (!file) throw notFound();
    // A file still waiting for its checklist belongs to the person who uploaded it.
    if (!file.submissionId && file.uploadedBy !== session.email) throw notFound();
    const shown = file.mime.startsWith('image/') || file.mime === 'application/pdf';
    reply
      .header('content-type', file.mime)
      .header('content-disposition', `${shown ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`)
      .header('cache-control', 'private, max-age=3600')
      .send(file.content);
  }

  @Delete('files/:id')
  @Permission('checklist.run')
  async removeFile(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession) {
    const removed = await this.db.delete(files)
      .where(and(eq(files.id, id), eq(files.orgId, session.orgId), eq(files.kind, 'evidence'), isNull(files.submissionId), eq(files.uploadedBy, session.email)))
      .returning({ id: files.id });
    if (!removed.length) throw notFound();
    return { ok: true };
  }

  // ---- Sending ----

  @Post('submissions')
  @Permission('checklist.run')
  async submit(@Body(new Validate(submissionSchema)) input: SubmissionInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [template] = await this.db.select().from(templates).where(and(eq(templates.id, input.templateId), eq(templates.orgId, session.orgId)));
    if (!template) {
      // Deleted since. A send that did arrive, and whose answer was lost, is still found by what it recorded.
      const [sent] = await this.db.select({ answers: submissions.answers }).from(submissions).where(and(eq(submissions.id, input.id), eq(submissions.orgId, session.orgId)));
      if (!sent) throw notFound();
      const again = await this.replay(input.id, session.orgId, hashOf(session.userId, input, answersOf(sent.answers.map(({ rowId, ...row }) => ({ ...row, id: rowId })), input)));
      if (again) return again;
      throw notFound();
    }
    // The version the person filled in, so that a send whose answer was lost can be found again after the template changed.
    const [current] = await this.db.select().from(templateVersions).where(and(eq(templateVersions.templateId, template.id), eq(templateVersions.version, input.version)));
    if (!current) throw new ConflictException({ error: 'template_changed' });
    const rows = current.rows;

    // The server decides what each row is: the screen only says how it was answered.
    if (input.answers.some((answer) => !rows.some((row) => row.id === answer.rowId))) throw new BadRequestException({ error: 'invalid_answers' });
    const answers = answersOf(rows, input);
    const requestHash = hashOf(session.userId, input, answers);
    const replay = await this.replay(input.id, session.orgId, requestHash);
    if (replay) return replay;
    if (!template.active) throw new ConflictException({ error: 'template_inactive' });
    if (template.version !== input.version) throw new ConflictException({ error: 'template_changed' });

    const early = refusal(answers, {});
    if (early) throw new BadRequestException({ error: early.code, rowId: early.rowId });
    const ids = [...new Set(input.fileIds)];
    const attached = ids.length
      ? await this.db.select({ id: files.id }).from(files).where(and(
        inArray(files.id, ids), eq(files.orgId, session.orgId), eq(files.kind, 'evidence'), isNull(files.submissionId), eq(files.uploadedBy, session.email),
      ))
      : [];
    if (attached.length !== ids.length) throw new ConflictException({ error: 'evidence_missing' });

    const evidence = await this.capture(answers, session);
    const late = refusal(answers, evidence);
    if (late) throw new BadRequestException({ error: late.code, rowId: late.rowId });

    const now = new Date();
    const zone = await zoneOf(this.db, session.orgId);
    const [account] = await this.db.select({ name: users.displayName }).from(users).where(eq(users.id, session.userId));
    const responsible = account?.name || session.email;
    try {
      await this.db.transaction(async (tx) => {
        await tx.insert(submissions).values({
          id: input.id, orgId: session.orgId, templateId: template.id, templateName: template.name, templateVersion: template.version,
          submittedBy: session.email, responsible, at: now, localDate: dayOf(now, zone), answers, evidence, requestHash,
          searchText: searchOf([template.name, responsible, ...answers.flatMap((answer) => [answer.label, answer.note])]),
        });
        if (ids.length) {
          // Claimed here, in the same step, so that two sends can never share one upload.
          const claimed = await tx.update(files).set({ submissionId: input.id })
            .where(and(inArray(files.id, ids), eq(files.orgId, session.orgId), eq(files.kind, 'evidence'), isNull(files.submissionId), eq(files.uploadedBy, session.email)))
            .returning({ id: files.id });
          if (claimed.length !== ids.length) throw new ConflictException({ error: 'evidence_missing' });
        }
        await tx.delete(drafts).where(and(eq(drafts.templateId, template.id), eq(drafts.userId, session.userId)));
      });
    } catch (error) {
      // The same checklist sent twice at once: the second finds the first.
      const again = await this.replay(input.id, session.orgId, requestHash);
      if (again) return again;
      throw error;
    }
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'checklist.submitted', target: input.id, detail: { template: template.name, version: template.version }, requestId });
    // If the queue is down the record is safe: the catch-up task finishes the report within minutes.
    await this.jobs.send(MODULE_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { submissionId: input.id }, requestId }).catch(() => undefined);
    return { id: input.id, replay: false };
  }

  @Post('submissions/:id/deliver')
  @Permission('checklist.run')
  async deliverAgain(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(z.object({ again: z.boolean().optional() }))) body: { again?: boolean },
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const [row] = await this.db.select().from(submissions).where(and(eq(submissions.id, id), eq(submissions.orgId, session.orgId)));
    if (!row) throw notFound();
    const doubtful = row.emailStatus === 'sending' || row.emailStatus === 'sent';
    // An email that may have left is only repeated on purpose.
    if (doubtful && !body.again) throw new ConflictException({ error: 'may_have_been_sent' });
    if (row.emailStatus === 'pending' && row.reportStatus !== 'failed') throw new ConflictException({ error: 'already_waiting' });
    await this.db.update(submissions).set({
      emailStatus: 'pending', emailError: null,
      ...(row.reportStatus === 'failed' && { reportStatus: 'pending', reportError: null, reportAttemptedAt: null }),
    }).where(eq(submissions.id, id));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'checklist.email.requeued', target: id, detail: { again: Boolean(body.again) }, requestId });
    await this.jobs.send(MODULE_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { submissionId: id }, requestId }).catch(() => undefined);
    return { ok: true };
  }

  // ---- History ----

  @Get('submissions')
  @Permission('checklist.read')
  async list(
    @Session() session: CurrentSession,
    @Query() query: { from?: string; to?: string; template?: string; q?: string; problems?: string; page?: string },
  ): Promise<SubmissionList> {
    const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
    const search = (query.q ?? '').trim().toLowerCase().slice(0, 100);
    const conditions: (SQL | undefined)[] = [
      eq(submissions.orgId, session.orgId),
      query.from && DAY.test(query.from) ? sql`${submissions.localDate} >= ${query.from}` : undefined,
      query.to && DAY.test(query.to) ? sql`${submissions.localDate} <= ${query.to}` : undefined,
      query.template && /^[0-9a-f-]{36}$/i.test(query.template) ? eq(submissions.templateId, query.template) : undefined,
      search ? sql`position(${search} in ${submissions.searchText}) > 0` : undefined,
      query.problems === '1'
        ? sql`(jsonb_path_exists(${submissions.answers}, '$[*] ? (@.status == "fail")') or jsonb_path_exists(${submissions.evidence}, '$.* ? (@.status != "ok")'))`
        : undefined,
    ];
    const rows = await this.db.select({ row: submissions, total: sql<number>`count(*) over ()::int` }).from(submissions)
      .where(and(...conditions)).orderBy(desc(submissions.at)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
    return { items: rows.map(({ row }) => ({ ...this.summary(row), attention: Object.values(row.evidence).filter((found) => found.status !== 'ok').length })), total: rows[0]?.total ?? 0, page, pageSize: PAGE_SIZE };
  }

  @Get('submissions/:id')
  @Permission('checklist.read')
  async detail(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<SubmissionDetail> {
    const [row] = await this.db.select().from(submissions).where(and(eq(submissions.id, id), eq(submissions.orgId, session.orgId)));
    if (!row) throw notFound();
    const evidenceFiles = await this.db.select({ id: files.id, name: files.name, size: files.size, mime: files.mime }).from(files)
      .where(and(eq(files.submissionId, id), eq(files.kind, 'evidence'))).orderBy(asc(files.name));
    return {
      ...this.summary(row), templateVersion: row.templateVersion, submittedBy: row.submittedBy, answers: row.answers, evidence: row.evidence,
      files: evidenceFiles, pdf: Boolean(row.pdfFileId), zip: Boolean(row.zipFileId), reportError: row.reportError, emailError: row.emailError,
      emailedAt: row.emailedAt?.toISOString() ?? null,
    };
  }

  @Get('submissions/:id/:kind')
  @Permission('checklist.read')
  async report(@Param('id', ParseUUIDPipe) id: string, @Param('kind') kind: string, @Session() session: CurrentSession, @Res() reply: Reply) {
    if (kind !== 'pdf' && kind !== 'zip') throw notFound();
    const [row] = await this.db.select().from(submissions).where(and(eq(submissions.id, id), eq(submissions.orgId, session.orgId)));
    const fileId = kind === 'pdf' ? row?.pdfFileId : row?.zipFileId;
    if (!fileId) throw notFound();
    const [file] = await this.db.select().from(files).where(and(eq(files.id, fileId), eq(files.orgId, session.orgId)));
    if (!file) throw notFound();
    reply
      .header('content-type', file.mime)
      .header('content-disposition', `${kind === 'pdf' ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`)
      .header('cache-control', 'private, max-age=3600')
      .send(file.content);
  }

  /**
   * Hands over a ZIP of the sends up to a date (their reports and an index) and then deletes them. The ZIP is built
   * before anything is deleted, and the deletion is one step, so a failure leaves the history as it was.
   */
  @Post('history/archive')
  @Permission('checklist.manage')
  async archive(@Body(new Validate(archiveSchema)) input: ArchiveInput, @Session() session: CurrentSession, @RequestId() requestId: string, @Res() reply: Reply) {
    const where = and(
      eq(submissions.orgId, session.orgId), sql`${submissions.localDate} <= ${input.before}`,
      input.templateId ? eq(submissions.templateId, input.templateId) : undefined,
    );
    const rows = await this.db.select().from(submissions).where(where).orderBy(asc(submissions.at));
    if (!rows.length) throw new NotFoundException({ error: 'nothing_to_archive' });
    const reports = await this.db.select().from(files).where(and(eq(files.orgId, session.orgId), inArray(files.id, rows.flatMap((row) => (row.pdfFileId ? [row.pdfFileId] : [])))));
    const byId = new Map(reports.map((file) => [file.id, file]));
    const entries: { name: string; content: Buffer }[] = [{
      name: 'index.json',
      content: Buffer.from(JSON.stringify(rows.map((row) => ({
        id: row.id, at: row.at.toISOString(), localDate: row.localDate, template: row.templateName, version: row.templateVersion,
        responsible: row.responsible, answers: row.answers, evidence: row.evidence,
      })), null, 2)),
    }];
    for (const row of rows) {
      const pdf = row.pdfFileId ? byId.get(row.pdfFileId) : undefined;
      if (pdf) entries.push({ name: `${row.localDate}-${row.templateName}-${row.id.slice(0, 8)}.pdf`, content: pdf.content });
    }
    const content = await renderArchive(entries);
    await this.db.delete(submissions).where(and(inArray(submissions.id, rows.map((row) => row.id)), eq(submissions.orgId, session.orgId)));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'checklist.history.archived', detail: { before: input.before, templateId: input.templateId ?? null, checklists: rows.length }, requestId });
    reply
      .header('content-type', 'application/zip')
      .header('content-disposition', `attachment; filename="checklist-history-until-${input.before}.zip"`)
      .header('cache-control', 'no-store')
      .header('x-archived', String(rows.length))
      .send(content);
  }

  @Get('compliance')
  @Permission('checklist.read')
  async compliance(@Session() session: CurrentSession, @Query('month') month?: string): Promise<Compliance> {
    const zone = await zoneOf(this.db, session.orgId);
    const now = new Date();
    const today = dayOf(now, zone);
    const shown = month && MONTH.test(month) ? month : today.slice(0, 7);
    const days = daysOfMonth(shown);
    const recentFrom = addDays(today, -(RECENT_DAYS - 1));
    const from = [days[0]!, recentFrom].sort()[0]!;
    const to = [days.at(-1)!, today].sort().at(-1)!;
    const scheduled = (await this.db.select().from(templates).where(and(eq(templates.orgId, session.orgId), eq(templates.active, true)))).filter((row) => row.days.length);
    const sent = scheduled.length
      ? await this.db.selectDistinct({ templateId: submissions.templateId, day: submissions.localDate }).from(submissions)
        .where(and(eq(submissions.orgId, session.orgId), inArray(submissions.templateId, scheduled.map((row) => row.id)), sql`${submissions.localDate} between ${from} and ${to}`))
      : [];
    const first = scheduled.length
      ? await this.db.select({ templateId: submissions.templateId, day: sql<string>`min(${submissions.localDate})::text` }).from(submissions)
        .where(and(eq(submissions.orgId, session.orgId), inArray(submissions.templateId, scheduled.map((row) => row.id)))).groupBy(submissions.templateId)
      : [];
    return {
      month: shown,
      today,
      templates: scheduled.map((template) => {
        const done = new Set(sent.filter((entry) => entry.templateId === template.id).map((entry) => entry.day));
        // The first day it counted: the day it was made, or the day of its oldest record if that is earlier.
        const since = [dayOf(template.createdAt, zone), first.find((entry) => entry.templateId === template.id)?.day ?? '9999-12-31'].sort()[0]!;
        const schedule = { days: template.days, dueTime: template.dueTime, graceMinutes: template.graceMinutes, since };
        const states = Object.fromEntries(days.map((day) => [day, stateOf(schedule, day, done, now, zone)]));
        const recent = Array.from({ length: RECENT_DAYS }, (_, index) => stateOf(schedule, addDays(recentFrom, index), done, now, zone));
        return {
          id: template.id, name: template.name, days: states,
          expected: recent.filter((state) => state === 'submitted' || state === 'missed').length,
          submitted: recent.filter((state) => state === 'submitted').length,
        };
      }),
    };
  }

  // ---- Settings ----

  @Get('settings')
  @Permission('checklist.manage')
  settings(@Session() session: CurrentSession): Promise<Settings> {
    return readSettings(this.db, session.orgId);
  }

  @Put('settings')
  @Permission('checklist.manage')
  async saveSettings(@Body(new Validate(settingsSchema)) input: Settings, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await writeSetting(this.db, session.orgId, SETTINGS_KEY, input);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'checklist.settings.saved', detail: { recipients: input.recipients.length, retentionMonths: input.retentionMonths }, requestId });
    return { ok: true };
  }

  // ---- Helpers ----

  private summary(row: typeof submissions.$inferSelect): Omit<SubmissionRow, 'attention'> {
    return {
      id: row.id, at: row.at.toISOString(), localDate: row.localDate, templateName: row.templateName, responsible: row.responsible,
      counts: count(row.answers, row.evidence),
      reportStatus: row.reportStatus, emailStatus: row.emailStatus, imported: row.imported,
    };
  }

  private async ownTemplate(db: Pick<Db, 'select'>, id: string, orgId: string) {
    const [row] = await db.select().from(templates).where(and(eq(templates.id, id), eq(templates.orgId, orgId)));
    if (!row) throw notFound();
    return row;
  }

  private checkRows(input: TemplateInput): Row[] {
    const known = new Set(this.sources.map((source) => source.id));
    const rows = input.rows.map((row) => ({ ...row, id: row.id ?? randomUUID() }));
    if (rows.some((row) => row.source && !known.has(row.source))) throw new BadRequestException({ error: 'unknown_source' });
    if (new Set(rows.map((row) => row.id)).size !== rows.length) throw new BadRequestException({ error: 'invalid_input' });
    return rows;
  }

  private async pendingFiles(session: CurrentSession, ids: string[]): Promise<UploadedFile[]> {
    if (!ids.length) return [];
    const rows = await this.db.select({ id: files.id, name: files.name, size: files.size, mime: files.mime }).from(files).where(and(
      inArray(files.id, ids), eq(files.orgId, session.orgId), eq(files.kind, 'evidence'), isNull(files.submissionId), eq(files.uploadedBy, session.email),
    ));
    return rows.map(uploaded);
  }

  /** The record of an earlier send of this same checklist, or null. A different one with the same id is refused. */
  private async replay(id: string, orgId: string, requestHash: string) {
    const [existing] = await this.db.select({ orgId: submissions.orgId, requestHash: submissions.requestHash }).from(submissions).where(eq(submissions.id, id));
    if (!existing) return null;
    if (existing.orgId !== orgId || existing.requestHash !== requestHash) throw new ConflictException({ error: 'submission_id_used' });
    return { id, replay: true };
  }

  /** What each source finds now. A source that fails is written down as not verified, never left out. */
  private async capture(answers: Answer[], session: CurrentSession): Promise<Record<string, Evidence>> {
    const found: Record<string, Evidence> = {};
    for (const id of new Set(answers.flatMap((answer) => (answer.source ? [answer.source] : [])))) {
      const source = this.sources.find((entry) => entry.id === id);
      found[id] = await (source
        ? source.capture({ db: this.db, orgId: session.orgId, secrets: this.secrets }, session.email)
        : Promise.reject(new Error('unknown source'))
      ).catch((): Evidence => ({ status: 'unverified', summary: 'This could not be read, so it was not verified.', lines: [], at: new Date().toISOString() }));
    }
    return found;
  }
}

@Module({ controllers: [ChecklistController] })
export class ChecklistModule {}
