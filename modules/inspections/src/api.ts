import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, Inject, Module, NotFoundException, Param,
  ParseUUIDPipe, PayloadTooLargeException, Post, Put, Query, Req, Res,
} from '@nestjs/common';
import { audit, type Environment, type EnvironmentSource, mimeFor, refusal as fileRefusal, type SecretStore, writeSetting } from '@platform/core';
import { type CurrentSession, DB, ENVIRONMENT, JOBS, Permission, RequestId, RequiresModule, SECRETS, Session, Validate } from '@platform/core/nest';
import { users, type Db } from '@platform/db';
import { type Jobs, MODULE_JOB } from '@platform/jobs';
import { and, asc, desc, eq, inArray, isNull, type SQL, sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { workbook } from './workbook.js';
import { manifest } from './manifest.js';
import {
  type Answer, type Closet, type ClosetInput, closetSchema, type Compliance, csvCell, type Range, type Summary, type DayState, type Draft, type DraftInput, draftSchema,
  type Field, type FieldInput, fieldSchema, type InspectionDetail, type InspectionInput, type InspectionList, type InspectionRow, inspectionSchema,
  MAX_UPLOAD_BYTES_PER_PERSON, MAX_UPLOADS_PER_PERSON, PAGE_SIZE, type PlanDay, refusal, type Settings, settingsSchema, SETTINGS_KEY, type Today, type UploadedFile, valueFor,
} from './model.js';
import { loadPlan } from './plan.js';
import { addDays, dayOf, daysBetween, daysOfMonth, minutesOf } from './schedule.js';
import { closets, drafts, fields, fieldValues, files, inspections } from './schema.js';
import { readSettings, zoneOf } from './store.js';

export { manifest } from './manifest.js';
export { migrations } from './migrations.js';

interface UploadRequest {
  file(): Promise<{ filename: string; toBuffer(): Promise<Buffer> } | undefined>;
}
interface Reply {
  header(name: string, value: string): Reply;
  send(body: Buffer | string): void;
}

const notFound = () => new NotFoundException({ error: 'not_found' });
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;
const RECENT_DAYS = 30;
const MAX_PLAN_DAYS = 62;

/** Turns the planner's refusal of a far date into the answer the screen understands. */
const rangeRefusal = (error: unknown): never => {
  if (error instanceof RangeError) throw new BadRequestException({ error: 'invalid_range' });
  throw error;
};
const MAX_EXPORT = 5000;
interface Query_ { from?: string; to?: string; closet?: string; q?: string; field?: string; value?: string; weekdays?: string }
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const BUCKETS = ['day', 'week', 'month'] as const;

const uploaded = (row: Pick<typeof files.$inferSelect, 'id' | 'name' | 'size' | 'mime'>): UploadedFile => ({ id: row.id, name: row.name, size: row.size, mime: row.mime });
const toCloset = (row: typeof closets.$inferSelect): Closet => ({ id: row.id, code: row.code, location: row.location, floor: row.floor, days: row.days, priority: row.priority, active: row.active });
const searchOf = (parts: string[]) => parts.join(' ').toLowerCase().slice(0, 20_000);
const unavailable = (summary: string): Environment => ({ available: false, summary, at: new Date().toISOString(), devices: [], temperatureF: null, humidityPct: null, chargePct: null });
const isUnique = (error: unknown) => (error as { code?: string })?.code === '23505' || (error as { cause?: { code?: string } })?.cause?.code === '23505';

@Controller('api/inspections')
@RequiresModule(manifest.id)
class InspectionsController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(SECRETS) private readonly secrets: SecretStore,
    @Inject(JOBS) private readonly jobs: Jobs,
    @Inject(ENVIRONMENT) private readonly sources: EnvironmentSource[],
  ) {}

  // ---- Closets ----

  @Get('closets')
  @Permission('inspections.read')
  async listClosets(@Session() session: CurrentSession): Promise<Closet[]> {
    const rows = await this.db.select().from(closets).where(eq(closets.orgId, session.orgId)).orderBy(asc(closets.priority), asc(sql`lower(${closets.code})`));
    return rows.map(toCloset);
  }

  @Post('closets')
  @Permission('inspections.manage')
  async createCloset(@Body(new Validate(closetSchema)) input: ClosetInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    try {
      const [row] = await this.db.insert(closets).values({ orgId: session.orgId, ...input }).returning();
      await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inspections.closet.created', target: row!.id, detail: { code: input.code }, requestId });
      return toCloset(row!);
    } catch (error) {
      if (isUnique(error)) throw new ConflictException({ error: 'code_in_use' });
      throw error;
    }
  }

  @Put('closets/:id')
  @Permission('inspections.manage')
  async saveCloset(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(closetSchema)) input: ClosetInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    try {
      const [row] = await this.db.update(closets).set(input).where(and(eq(closets.id, id), eq(closets.orgId, session.orgId))).returning();
      if (!row) throw notFound();
      await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inspections.closet.saved', target: id, detail: { code: input.code, active: input.active }, requestId });
      return toCloset(row);
    } catch (error) {
      if (isUnique(error)) throw new ConflictException({ error: 'code_in_use' });
      throw error;
    }
  }

  // ---- Fields ----

  @Get('fields')
  @Permission('inspections.read')
  listFields(@Session() session: CurrentSession): Promise<Field[]> {
    return this.loadFields(session.orgId);
  }

  @Post('fields')
  @Permission('inspections.manage')
  async createField(@Body(new Validate(fieldSchema)) input: FieldInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    try {
      const id = await this.db.transaction(async (tx) => {
        const [last] = await tx.select({ sort: sql<number>`coalesce(max(${fields.sort}), 0)::int` }).from(fields).where(eq(fields.orgId, session.orgId));
        const [row] = await tx.insert(fields).values({ orgId: session.orgId, name: input.name, reading: input.reading, required: input.required, active: input.active, sort: (last?.sort ?? 0) + 1 }).returning();
        await tx.insert(fieldValues).values(input.values.map((value, sort) => ({ fieldId: row!.id, orgId: session.orgId, label: value.label, color: value.color, min: value.min, max: value.max, active: value.active, sort })));
        return row!.id;
      });
      await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inspections.field.created', target: id, detail: { name: input.name }, requestId });
      return (await this.loadFields(session.orgId)).find((field) => field.id === id);
    } catch (error) {
      if (isUnique(error)) throw new ConflictException({ error: 'name_in_use' });
      throw error;
    }
  }

  @Put('fields/:id')
  @Permission('inspections.manage')
  async saveField(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(fieldSchema)) input: FieldInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    try {
      await this.db.transaction(async (tx) => {
        const [row] = await tx.update(fields).set({ name: input.name, reading: input.reading, required: input.required, active: input.active })
          .where(and(eq(fields.id, id), eq(fields.orgId, session.orgId))).returning();
        if (!row) throw notFound();
        const current = await tx.select({ id: fieldValues.id }).from(fieldValues).where(eq(fieldValues.fieldId, id));
        const kept = new Set(input.values.flatMap((value) => (value.id ? [value.id] : [])));
        if (input.values.some((value) => value.id && !current.some((entry) => entry.id === value.id))) throw new BadRequestException({ error: 'invalid_input' });
        // Past inspections keep the labels they were answered with, so a value can go.
        const removed = current.filter((entry) => !kept.has(entry.id)).map((entry) => entry.id);
        if (removed.length) await tx.delete(fieldValues).where(inArray(fieldValues.id, removed));
        for (const [sort, value] of input.values.entries()) {
          const values = { label: value.label, color: value.color, min: value.min, max: value.max, active: value.active, sort };
          if (value.id) await tx.update(fieldValues).set(values).where(eq(fieldValues.id, value.id));
          else await tx.insert(fieldValues).values({ fieldId: id, orgId: session.orgId, ...values });
        }
      });
      await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inspections.field.saved', target: id, detail: { name: input.name, required: input.required }, requestId });
      return (await this.loadFields(session.orgId)).find((field) => field.id === id);
    } catch (error) {
      if (isUnique(error)) throw new ConflictException({ error: 'name_in_use' });
      throw error;
    }
  }

  // ---- Rotation ----

  @Get('plan')
  @Permission('inspections.read')
  async plan(@Session() session: CurrentSession, @Query('from') from?: string, @Query('to') to?: string): Promise<PlanDay[]> {
    const zone = await zoneOf(this.db, session.orgId);
    const first = from && DAY.test(from) ? from : dayOf(new Date(), zone);
    const last = to && DAY.test(to) ? to : addDays(first, 13);
    if (last < first || daysBetween(first, last) >= MAX_PLAN_DAYS) throw new BadRequestException({ error: 'invalid_range' });
    const settings = await readSettings(this.db, session.orgId);
    const { days, done } = await loadPlan(this.db, session.orgId, zone, first, last, settings.perDay).catch(rangeRefusal);
    return days.map((day) => ({
      date: day.date, weekday: day.weekday, eligible: day.eligible, done: done.get(day.date) ?? [],
      proposals: day.proposals.map(({ id, code, location, floor }) => ({ id, code, location, floor })),
    }));
  }

  /** What there is to inspect today, for the first screen. Nobody sees another person's draft here. */
  @Get('today')
  @Permission('inspections.read')
  async today(@Session() session: CurrentSession): Promise<Today> {
    const now = new Date();
    const zone = await zoneOf(this.db, session.orgId);
    const today = dayOf(now, zone);
    const settings = await readSettings(this.db, session.orgId);
    const { days } = await loadPlan(this.db, session.orgId, zone, today, addDays(today, 7), settings.perDay);
    const due = days[0]?.proposals.map((closet) => closet.id) ?? [];
    const next = days.slice(1).find((day) => day.proposals.length);
    const active = await this.db.select().from(closets).where(and(eq(closets.orgId, session.orgId), eq(closets.active, true))).orderBy(asc(sql`lower(${closets.code})`));
    const last = await this.db.select({ closetId: inspections.closetId, day: sql<string>`max(${inspections.localDate})::text` })
      .from(inspections).where(eq(inspections.orgId, session.orgId)).groupBy(inspections.closetId);
    const made = await this.db.select({ id: inspections.id, closetId: inspections.closetId, inspector: inspections.inspector, at: inspections.at })
      .from(inspections).where(and(eq(inspections.orgId, session.orgId), eq(inspections.localDate, today))).orderBy(desc(inspections.at));
    const own = await this.db.select().from(drafts).where(and(eq(drafts.orgId, session.orgId), eq(drafts.userId, session.userId)));
    const points = (await this.loadFields(session.orgId)).filter((field) => field.active);
    const [hours = 0, minutes = 0] = (settings.dueTime ?? '').split(':').map(Number);
    return {
      today,
      late: settings.dueTime !== null && minutesOf(now, zone) > hours * 60 + minutes + settings.graceMinutes,
      next: next ? { date: next.date, codes: next.proposals.map((closet) => closet.code) } : null,
      closets: active.map((closet) => {
        const seen = last.find((entry) => entry.closetId === closet.id)?.day;
        const sent = made.find((entry) => entry.closetId === closet.id);
        const draft = own.find((entry) => entry.closetId === closet.id);
        return {
          id: closet.id, code: closet.code, location: closet.location, floor: closet.floor,
          daysSince: seen ? daysBetween(seen, today) : null, due: due.includes(closet.id), turn: due.includes(closet.id) ? due.indexOf(closet.id) : null,
          sent: sent ? { id: sent.id, inspector: sent.inspector, at: sent.at.toISOString() } : null,
          draft: draft && (draft.answers.length || draft.notes.trim() || draft.fileIds.length)
            ? { answered: points.filter((field) => draft.answers.some((answer) => answer.fieldId === field.id && field.values.some((value) => value.id === answer.valueId))).length, total: points.length } : null,
        };
      }),
    };
  }

  @Get('config')
  @Permission('inspections.read')
  async config(@Session() session: CurrentSession) {
    const { unit, maxPhotos, perDay } = await readSettings(this.db, session.orgId);
    // The company's own calendar day, which the screen must not guess from the browser.
    return { unit, maxPhotos, perDay, today: dayOf(new Date(), await zoneOf(this.db, session.orgId)) };
  }

  /** The readings of a closet, for the person to see before choosing. It asks LibreNMS, so it is a POST. */
  @Post('closets/:id/environment')
  @Permission('inspections.run')
  async environment(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<Environment> {
    const [closet] = await this.db.select().from(closets).where(and(eq(closets.id, id), eq(closets.orgId, session.orgId)));
    if (!closet) throw notFound();
    return this.read(closet.code, session);
  }

  // ---- Drafts ----

  @Get('closets/:id/draft')
  @Permission('inspections.run')
  async draft(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<Draft | null> {
    const [row] = await this.db.select().from(drafts).where(and(eq(drafts.closetId, id), eq(drafts.userId, session.userId), eq(drafts.orgId, session.orgId)));
    if (!row) return null;
    const known = new Set((await this.db.select({ id: fieldValues.id }).from(fieldValues).where(eq(fieldValues.orgId, session.orgId))).map((value) => value.id));
    return { answers: row.answers.filter((answer) => known.has(answer.valueId)), notes: row.notes, files: await this.pendingFiles(session, row.fileIds), updatedAt: row.updatedAt.toISOString() };
  }

  @Put('closets/:id/draft')
  @Permission('inspections.run')
  async saveDraft(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(draftSchema)) input: DraftInput, @Session() session: CurrentSession) {
    const [closet] = await this.db.select({ id: closets.id }).from(closets).where(and(eq(closets.id, id), eq(closets.orgId, session.orgId)));
    if (!closet) throw notFound();
    const kept = (await this.pendingFiles(session, input.fileIds)).map((file) => file.id);
    const values = { answers: input.answers, notes: input.notes, fileIds: kept, updatedAt: new Date() };
    await this.db.insert(drafts).values({ closetId: id, userId: session.userId, orgId: session.orgId, ...values })
      .onConflictDoUpdate({ target: [drafts.closetId, drafts.userId], set: values });
    return { ok: true };
  }

  @Delete('closets/:id/draft')
  @Permission('inspections.run')
  async discardDraft(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession) {
    await this.db.delete(drafts).where(and(eq(drafts.closetId, id), eq(drafts.userId, session.userId), eq(drafts.orgId, session.orgId)));
    return { ok: true };
  }

  // ---- Photos ----

  @Post('files')
  @Permission('inspections.run')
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
    if (!mimeFor(name).startsWith('image/')) throw new BadRequestException({ error: 'photo_required' });
    const stored = await this.db.transaction(async (tx) => {
      // One upload at a time per person, so that the quota cannot be passed by two at once.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`inspections.upload.${session.userId}`}))`);
      const [held] = await tx.select({ n: sql<number>`count(*)::int`, bytes: sql<number>`coalesce(sum(${files.size}), 0)::float8` }).from(files)
        .where(and(eq(files.orgId, session.orgId), eq(files.kind, 'photo'), isNull(files.inspectionId), eq(files.uploadedBy, session.email)));
      if (held!.n >= MAX_UPLOADS_PER_PERSON || held!.bytes + content.length > MAX_UPLOAD_BYTES_PER_PERSON) throw new ConflictException({ error: 'quota_exceeded' });
      const [file] = await tx.insert(files).values({ orgId: session.orgId, kind: 'photo', name, mime: mimeFor(name), size: content.length, content, uploadedBy: session.email }).returning();
      return file!;
    });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inspections.file.uploaded', target: stored.id, detail: { name }, requestId });
    return uploaded(stored);
  }

  @Get('files/:id')
  @Permission('inspections.read')
  async download(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @Res() reply: Reply) {
    const [file] = await this.db.select().from(files).where(and(eq(files.id, id), eq(files.orgId, session.orgId)));
    if (!file) throw notFound();
    // A photo still waiting for its inspection belongs to the person who uploaded it.
    if (!file.inspectionId && file.uploadedBy !== session.email) throw notFound();
    reply
      .header('content-type', file.mime)
      .header('content-disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`)
      .header('x-content-type-options', 'nosniff')
      .header('cache-control', 'private, max-age=3600')
      .send(file.content);
  }

  @Delete('files/:id')
  @Permission('inspections.run')
  async removeFile(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession) {
    const removed = await this.db.delete(files)
      .where(and(eq(files.id, id), eq(files.orgId, session.orgId), eq(files.kind, 'photo'), isNull(files.inspectionId), eq(files.uploadedBy, session.email)))
      .returning({ id: files.id });
    if (!removed.length) throw notFound();
    return { ok: true };
  }

  // ---- Sending ----

  @Post('inspections')
  @Permission('inspections.run')
  async submit(@Body(new Validate(inspectionSchema)) input: InspectionInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [closet] = await this.db.select().from(closets).where(and(eq(closets.id, input.closetId), eq(closets.orgId, session.orgId)));
    if (!closet) throw notFound();
    const requestHash = createHash('sha256').update(JSON.stringify({
      user: session.userId, closet: closet.id, answers: input.answers.map((answer) => `${answer.fieldId}:${answer.valueId}`).sort(), notes: input.notes.trim(), files: [...input.fileIds].sort(),
    })).digest('hex');
    // A send whose answer was lost is found again whatever has changed since.
    const replay = await this.replay(input.id, session.orgId, requestHash);
    if (replay) return replay;
    if (!closet.active) throw new ConflictException({ error: 'closet_inactive' });

    const settings = await readSettings(this.db, session.orgId);
    const known = (await this.loadFields(session.orgId)).filter((field) => field.active);
    if (new Set(input.answers.map((answer) => answer.fieldId)).size !== input.answers.length) throw new BadRequestException({ error: 'invalid_answers' });
    const chosen = input.answers.map((answer) => {
      const field = known.find((entry) => entry.id === answer.fieldId);
      const value = field?.values.find((entry) => entry.id === answer.valueId && entry.active);
      if (!field || !value) throw new BadRequestException({ error: 'invalid_answers' });
      return { field, value };
    });
    const early = refusal(known, chosen.map(({ field }) => ({ fieldId: field.id, name: field.name, label: '', color: '' })));
    if (early) throw new BadRequestException({ error: early.code, fieldId: early.fieldId });
    // A record with no answer at all says nothing; V7 refused it too. A missing required field is named first.
    if (!chosen.length) throw new BadRequestException({ error: 'no_fields' });
    const ids = [...new Set(input.fileIds)];
    if (ids.length > settings.maxPhotos) throw new BadRequestException({ error: 'too_many_photos' });
    const attached = ids.length
      ? await this.db.select({ id: files.id }).from(files).where(and(inArray(files.id, ids), eq(files.orgId, session.orgId), eq(files.kind, 'photo'), isNull(files.inspectionId), eq(files.uploadedBy, session.email)))
      : [];
    if (attached.length !== ids.length) throw new ConflictException({ error: 'photo_missing' });

    const now = new Date();
    const zone = await zoneOf(this.db, session.orgId);
    const localDate = dayOf(now, zone);

    const environment = await this.read(closet.code, session);
    const reading = { temperature: environment.temperatureF, humidity: environment.humidityPct, charge: environment.chargePct };
    const answers: Answer[] = chosen.map(({ field, value }) => {
      const measured = field.reading ? reading[field.reading] : undefined;
      return {
        fieldId: field.id, name: field.name, label: value.label, color: value.color,
        ...(field.reading && { kind: field.reading, reading: measured, overridden: measured !== null && measured !== undefined && valueFor(field, measured)?.id !== value.id }),
      };
    });
    const [account] = await this.db.select({ name: users.displayName }).from(users).where(eq(users.id, session.userId));
    const inspector = account?.name || session.email;
    try {
      await this.db.transaction(async (tx) => {
        if (!input.confirmRepeat) {
          // Checked and saved under one lock, so that two people sending the same closet at once cannot both pass.
          await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`inspections.day.${session.orgId}.${closet.id}.${localDate}`}))`);
          const [same] = await tx.select({ id: inspections.id }).from(inspections)
            .where(and(eq(inspections.orgId, session.orgId), eq(inspections.closetId, closet.id), eq(inspections.localDate, localDate))).limit(1);
          if (same) throw new ConflictException({ error: 'already_inspected_today', existingId: same.id });
        }
        await tx.insert(inspections).values({
          id: input.id, orgId: session.orgId, closetId: closet.id, closetCode: closet.code, closetLocation: closet.location, closetFloor: closet.floor,
          submittedBy: session.email, inspector, at: now, localDate, answers, notes: input.notes.trim(), environment, requestHash,
          searchText: searchOf([closet.code, closet.location, closet.floor, inspector, input.notes, ...answers.flatMap((answer) => [answer.name, answer.label])]),
        });
        if (ids.length) {
          // Claimed here, in the same step, so that two sends can never share one photo.
          const claimed = await tx.update(files).set({ inspectionId: input.id })
            .where(and(inArray(files.id, ids), eq(files.orgId, session.orgId), eq(files.kind, 'photo'), isNull(files.inspectionId), eq(files.uploadedBy, session.email)))
            .returning({ id: files.id });
          if (claimed.length !== ids.length) throw new ConflictException({ error: 'photo_missing' });
        }
        await tx.delete(drafts).where(and(eq(drafts.closetId, closet.id), eq(drafts.userId, session.userId)));
      });
    } catch (error) {
      // The same inspection sent twice at once: the second finds the first.
      const again = await this.replay(input.id, session.orgId, requestHash);
      if (again) return again;
      throw error;
    }
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inspections.submitted', target: input.id, detail: { closet: closet.code }, requestId });
    // If the queue is down the record is safe: the catch-up task finishes the report within minutes.
    await this.jobs.send(MODULE_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { inspectionId: input.id }, requestId }).catch(() => undefined);
    return { id: input.id, replay: false };
  }

  @Post('inspections/:id/deliver')
  @Permission('inspections.run')
  async deliverAgain(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(z.object({ again: z.boolean().optional() }))) body: { again?: boolean },
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const [row] = await this.db.select().from(inspections).where(and(eq(inspections.id, id), eq(inspections.orgId, session.orgId)));
    if (!row) throw notFound();
    const doubtful = row.emailStatus === 'sending' || row.emailStatus === 'sent';
    // An email that may have left is only repeated on purpose.
    if (doubtful && !body.again) throw new ConflictException({ error: 'may_have_been_sent' });
    if (row.emailStatus === 'pending' && row.reportStatus !== 'failed') throw new ConflictException({ error: 'already_waiting' });
    await this.db.update(inspections).set({
      emailStatus: 'pending', emailError: null,
      ...(row.reportStatus === 'failed' && { reportStatus: 'pending', reportError: null, reportAttemptedAt: null }),
    }).where(eq(inspections.id, id));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inspections.email.requeued', target: id, detail: { again: Boolean(body.again) }, requestId });
    await this.jobs.send(MODULE_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { inspectionId: id }, requestId }).catch(() => undefined);
    return { ok: true };
  }

  // ---- History ----

  @Get('inspections')
  @Permission('inspections.read')
  async list(@Session() session: CurrentSession, @Query() query: Query_ & { page?: string }): Promise<InspectionList> {
    const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
    const rows = await this.db.select({ row: inspections, total: sql<number>`count(*) over ()::int`, photos: this.photoCount }).from(inspections)
      .where(and(...this.filters(session, query))).orderBy(desc(inspections.at)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
    return { items: rows.map(({ row, photos }) => this.summary(row, photos)), total: rows[0]?.total ?? 0, page, pageSize: PAGE_SIZE };
  }

  /** The filtered history as a spreadsheet file. Cells that would run as formulas are written as text. */
  @Get('inspections/export')
  @Permission('inspections.read')
  async exportCsv(@Session() session: CurrentSession, @Query() query: Query_ & { format?: string }, @Res() reply: Reply) {
    const rows = await this.db.select().from(inspections).where(and(...this.filters(session, query))).orderBy(desc(inspections.at)).limit(MAX_EXPORT);
    const names = [...new Set(rows.flatMap((row) => row.answers.map((answer) => answer.name)))].sort();
    if (query.format === 'xlsx') {
      reply.header('content-type', XLSX).header('content-disposition', 'attachment; filename="inspections.xlsx"').send(await workbook(rows, names));
      return;
    }
    const lines = [['Date', 'Closet', 'Location', 'Floor', 'Inspector', ...names, 'Notes'].map(csvCell).join(',')];
    for (const row of rows) {
      lines.push([row.localDate, row.closetCode, row.closetLocation, row.closetFloor, row.inspector, ...names.map((name) => row.answers.find((answer) => answer.name === name)?.label ?? ''), row.notes].map(csvCell).join(','));
    }
    reply.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', 'attachment; filename="inspections.csv"').send(`\uFEFF${lines.join('\r\n')}\r\n`);
  }

  /** How many inspections chose each value, for one field, by closet or by day: what the history screen draws. */
  @Get('inspections/summary')
  @Permission('inspections.read')
  async summary_(@Session() session: CurrentSession, @Query() query: Query_ & { by?: string }): Promise<Summary> {
    const rows = await this.db.select({ answers: inspections.answers, closet: inspections.closetCode, day: inspections.localDate }).from(inspections)
      .where(and(...this.filters(session, query))).limit(MAX_EXPORT);
    const counts = new Map<string, { label: string; color: string; count: number }>();
    for (const row of rows) {
      const keys = query.by === 'closet' ? [{ label: row.closet, color: '' }] : query.by === 'day' ? [{ label: row.day, color: '' }]
        : row.answers.filter((answer) => answer.fieldId === query.by).map((answer) => ({ label: answer.label, color: answer.color }));
      for (const key of keys) {
        const found = counts.get(key.label) ?? { ...key, count: 0 };
        found.count += 1;
        counts.set(key.label, found);
      }
    }
    return { total: rows.length, groups: [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)) };
  }

  @Get('inspections/:id')
  @Permission('inspections.read')
  async detail(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<InspectionDetail> {
    const [row] = await this.db.select().from(inspections).where(and(eq(inspections.id, id), eq(inspections.orgId, session.orgId)));
    if (!row) throw notFound();
    const photos = await this.db.select({ id: files.id, name: files.name, size: files.size, mime: files.mime }).from(files).where(and(eq(files.inspectionId, id), eq(files.kind, 'photo'))).orderBy(asc(files.name));
    return {
      ...this.summary(row, photos.length), closetFloor: row.closetFloor, submittedBy: row.submittedBy, answers: row.answers, notes: row.notes, environment: row.environment,
      files: photos, pdf: Boolean(row.pdfFileId), zip: Boolean(row.zipFileId), reportError: row.reportError, emailError: row.emailError, emailedAt: row.emailedAt?.toISOString() ?? null,
    };
  }

  @Get('inspections/:id/:kind')
  @Permission('inspections.read')
  async report(@Param('id', ParseUUIDPipe) id: string, @Param('kind') kind: string, @Session() session: CurrentSession, @Res() reply: Reply) {
    if (kind !== 'pdf' && kind !== 'zip') throw notFound();
    const [row] = await this.db.select().from(inspections).where(and(eq(inspections.id, id), eq(inspections.orgId, session.orgId)));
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

  /** How many days had the inspections the rotation asks for, and how long each closet has gone without one. */
  @Get('compliance')
  @Permission('inspections.read')
  async compliance(@Session() session: CurrentSession, @Query('month') month?: string): Promise<Compliance> {
    const zone = await zoneOf(this.db, session.orgId);
    const settings = await readSettings(this.db, session.orgId);
    const today = dayOf(new Date(), zone);
    const shown = month && MONTH.test(month) ? month : today.slice(0, 7);
    const monthDays = daysOfMonth(shown);
    const recentFrom = addDays(today, -(RECENT_DAYS - 1));
    const from = [monthDays[0]!, recentFrom].sort()[0]!;
    const to = [monthDays.at(-1)!, today].sort().at(-1)!;
    const { days, done } = await loadPlan(this.db, session.orgId, zone, from, to, settings.perDay).catch(rangeRefusal);
    const stateOf = (day: (typeof days)[number]): DayState => {
      const made = done.get(day.date)?.length ?? 0;
      const expected = Math.min(settings.perDay, day.eligible);
      if (made > 0) return made >= expected ? 'complete' : 'partial';
      if (expected === 0 || day.date > today) return 'none';
      return day.date === today ? 'pending' : 'missed';
    };
    const states = new Map(days.map((day) => [day.date, stateOf(day)]));
    // Today counts only once something was done: it is not over yet.
    const recent = days.filter((day) => day.date >= recentFrom && day.date <= today && (day.date < today || states.get(day.date) !== 'pending'));
    const last = await this.db.select({ closetId: inspections.closetId, last: sql<string>`max(${inspections.localDate})::text`, count: sql<number>`count(*) filter (where ${inspections.localDate} between ${recentFrom} and ${today})::int` })
      .from(inspections).where(eq(inspections.orgId, session.orgId)).groupBy(inspections.closetId);
    const active = await this.db.select().from(closets).where(and(eq(closets.orgId, session.orgId), eq(closets.active, true))).orderBy(asc(sql`lower(${closets.code})`));
    return {
      month: shown, today,
      days: Object.fromEntries(monthDays.map((day) => [day, states.get(day) ?? 'none'])),
      expected: recent.reduce((total, day) => total + Math.min(settings.perDay, day.eligible), 0),
      done: recent.reduce((total, day) => total + Math.min(settings.perDay, day.eligible, done.get(day.date)?.length ?? 0), 0),
      closets: active.map((closet) => {
        const seen = last.find((entry) => entry.closetId === closet.id);
        return { id: closet.id, code: closet.code, location: closet.location, last: seen?.last ?? null, daysSince: seen ? daysBetween(seen.last, today) : null, count: seen?.count ?? 0 };
      }),
    };
  }

  /** Planned against done over any period, closet by closet and as a trend; `format=csv` hands it over as a spreadsheet. */
  @Get('compliance/range')
  @Permission('inspections.read')
  async range(@Session() session: CurrentSession, @Query() query: { from?: string; to?: string; bucket?: string; format?: string }, @Res() reply: Reply) {
    const zone = await zoneOf(this.db, session.orgId);
    const settings = await readSettings(this.db, session.orgId);
    const today = dayOf(new Date(), zone);
    const to = query.to && DAY.test(query.to) ? query.to : today;
    const from = query.from && DAY.test(query.from) ? query.from : addDays(to, -(RECENT_DAYS - 1));
    const bucket = BUCKETS.find((entry) => entry === query.bucket) ?? 'day';
    if (to < from) throw new BadRequestException({ error: 'invalid_range' });
    const { days, done } = await loadPlan(this.db, session.orgId, zone, from, to, settings.perDay).catch(rangeRefusal);
    const upTo = days.filter((day) => day.date <= today);
    const trend = new Map<string, { planned: number; done: number }>();
    const perCloset = new Map<string, { code: string; planned: number; done: number }>();
    for (const day of upTo) {
      const made = done.get(day.date) ?? [];
      const expected = Math.min(settings.perDay, day.eligible);
      const key = bucket === 'day' ? day.date : bucket === 'month' ? day.date.slice(0, 7) : addDays(day.date, -((new Date(`${day.date}T12:00:00Z`).getUTCDay() + 6) % 7));
      const entry = trend.get(key) ?? { planned: 0, done: 0 };
      entry.planned += expected;
      entry.done += Math.min(expected, made.length);
      trend.set(key, entry);
      // A day's plan is what was done and what the rotation still asks for.
      for (const closet of [...made, ...day.proposals.map((proposal) => ({ id: proposal.id, code: proposal.code }))].filter((item, at, list) => list.findIndex((other) => other.id === item.id) === at)) {
        const counted = perCloset.get(closet.id) ?? { code: closet.code, planned: 0, done: 0 };
        counted.planned += 1;
        if (made.some((item) => item.id === closet.id)) counted.done += 1;
        perCloset.set(closet.id, counted);
      }
    }
    const result: Range = {
      from, to, bucket,
      planned: [...trend.values()].reduce((total, entry) => total + entry.planned, 0), done: [...trend.values()].reduce((total, entry) => total + entry.done, 0),
      trend: [...trend.entries()].map(([period, entry]) => ({ period, ...entry })),
      closets: [...perCloset.entries()].map(([id, entry]) => ({ id, ...entry })).sort((a, b) => a.code.localeCompare(b.code)),
    };
    if (query.format !== 'csv') return reply.header('content-type', 'application/json').send(JSON.stringify(result));
    const percent = (entry: { planned: number; done: number }) => (entry.planned ? `${Math.round((entry.done / entry.planned) * 100)} %` : '');
    const lines = [
      ['Closet', 'Planned', 'Done', 'Percent'], ...result.closets.map((entry) => [entry.code, String(entry.planned), String(entry.done), percent(entry)]),
      [], ['Period', 'Planned', 'Done', 'Percent'], ...result.trend.map((entry) => [entry.period, String(entry.planned), String(entry.done), percent(entry)]),
    ].map((line) => line.map(csvCell).join(','));
    return reply.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', `attachment; filename="compliance-${from}-${to}.csv"`).send(`\uFEFF${lines.join('\r\n')}\r\n`);
  }

  // ---- Settings ----

  @Get('settings')
  @Permission('inspections.manage')
  settings(@Session() session: CurrentSession): Promise<Settings> {
    return readSettings(this.db, session.orgId);
  }

  @Put('settings')
  @Permission('inspections.manage')
  async saveSettings(@Body(new Validate(settingsSchema)) input: Settings, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await writeSetting(this.db, session.orgId, SETTINGS_KEY, input);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inspections.settings.saved', detail: { recipients: input.recipients.length, retentionMonths: input.retentionMonths }, requestId });
    return { ok: true };
  }

  // ---- Helpers ----

  private get photoCount() {
    return sql<number>`(select count(*)::int from ${files} where ${files.inspectionId} = ${inspections.id} and ${files.kind} = 'photo')`;
  }

  private filters(session: CurrentSession, query: Query_): (SQL | undefined)[] {
    const search = (query.q ?? '').trim().toLowerCase().slice(0, 100);
    const weekdays = (query.weekdays ?? '').split(',').filter((day) => /^[0-6]$/.test(day)).map(Number);
    return [
      // One field and one value, as they were recorded; a past inspection keeps the label it was answered with.
      query.field && UUID.test(query.field) && query.value ? sql`${inspections.answers} @> ${JSON.stringify([{ fieldId: query.field, label: query.value.slice(0, 80) }])}::jsonb` : undefined,
      weekdays.length ? sql`extract(dow from ${inspections.localDate})::int in (${sql.join(weekdays.map((day) => sql`${day}`), sql`, `)})` : undefined,
      eq(inspections.orgId, session.orgId),
      query.from && DAY.test(query.from) ? sql`${inspections.localDate} >= ${query.from}` : undefined,
      query.to && DAY.test(query.to) ? sql`${inspections.localDate} <= ${query.to}` : undefined,
      query.closet && UUID.test(query.closet) ? eq(inspections.closetId, query.closet) : undefined,
      search ? sql`position(${search} in ${inspections.searchText}) > 0` : undefined,
    ];
  }

  private summary(row: typeof inspections.$inferSelect, photos: number): InspectionRow {
    return {
      id: row.id, at: row.at.toISOString(), localDate: row.localDate, closetCode: row.closetCode, closetLocation: row.closetLocation, inspector: row.inspector,
      reportStatus: row.reportStatus, emailStatus: row.emailStatus, imported: row.imported, photos,
      answers: row.answers.map(({ name, label, color }) => ({ name, label, color })),
    };
  }

  private async loadFields(orgId: string): Promise<Field[]> {
    const rows = await this.db.select().from(fields).where(eq(fields.orgId, orgId)).orderBy(asc(fields.sort), asc(sql`lower(${fields.name})`));
    const values = rows.length ? await this.db.select().from(fieldValues).where(eq(fieldValues.orgId, orgId)).orderBy(asc(fieldValues.sort)) : [];
    return rows.map((row) => ({
      id: row.id, name: row.name, reading: row.reading, required: row.required, active: row.active,
      values: values.filter((value) => value.fieldId === row.id).map((value) => ({ id: value.id, label: value.label, color: value.color, min: value.min, max: value.max, active: value.active })),
    }));
  }

  private async pendingFiles(session: CurrentSession, ids: string[]): Promise<UploadedFile[]> {
    if (!ids.length) return [];
    const rows = await this.db.select({ id: files.id, name: files.name, size: files.size, mime: files.mime }).from(files).where(and(
      inArray(files.id, ids), eq(files.orgId, session.orgId), eq(files.kind, 'photo'), isNull(files.inspectionId), eq(files.uploadedBy, session.email),
    ));
    return rows.map(uploaded);
  }

  /** The record of an earlier send of this same inspection, or null. A different one with the same id is refused. */
  private async replay(id: string, orgId: string, requestHash: string) {
    const [existing] = await this.db.select({ orgId: inspections.orgId, requestHash: inspections.requestHash }).from(inspections).where(eq(inspections.id, id));
    if (!existing) return null;
    if (existing.orgId !== orgId || existing.requestHash !== requestHash) throw new ConflictException({ error: 'submission_id_used' });
    return { id, replay: true };
  }

  /** What the readings of a closet are now. A source that fails says so: nothing is filled in. */
  private async read(closet: string, session: CurrentSession): Promise<Environment> {
    const source = this.sources[0];
    if (!source) return unavailable('No source of readings is installed, so nothing was filled in.');
    return source.read({ db: this.db, orgId: session.orgId, secrets: this.secrets }, closet, session.email)
      .catch(() => unavailable('The readings could not be read, so nothing was filled in.'));
  }
}

@Module({ controllers: [InspectionsController] })
export class InspectionsModule {}
