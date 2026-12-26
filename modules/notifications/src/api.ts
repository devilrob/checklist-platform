import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Inject, Module, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { audit, readCompany, writeSetting } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import { auditEvents, type Db, users } from '@platform/db';
import { type Jobs, MODULE_JOB } from '@platform/jobs';
import { asSeen } from '@platform/mailer/brand';
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, like, not, or, type SQL, sql } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { attentionOf, type LastEmail } from './attention.js';
import { DEFAULT_TEMPLATES } from './defaults.js';
import { statusLink } from './job.js';
import { manifest } from './manifest.js';
import {
  CONTENT_VARIABLES, type EmailRow, FINISHED, INITIAL_STATUS, type IncidentDetail, type IncidentInput, type IncidentList, incidentSchema, type IncidentType, isLive, MAIL_PROBLEM_DAYS,
  type NowRow, PAGE_SIZE, type PreviewInput, previewSchema, SETTINGS_KEY, type Settings, settingsSchema, SPECS, statusRefusal, type Template, type TemplateInput, templateSchema, toEveryone, TYPES, type UpdateInput, type UpdateRow,
  updateSchema, variablesOf,
} from './model.js';
import { PublicController } from './public.js';
import { dropDeadImages, missingFields, render, sanitizeHtml, templateRefusal, toInstant } from './render.js';
import { emails, incidents, templates, updates } from './schema.js';
import { mailReady, organizationName, readSettings, zoneOf } from './store.js';

export { manifest } from './manifest.js';
export { migrations } from './migrations.js';

const notFound = () => new NotFoundException({ error: 'not_found' });
const isUnique = (error: unknown) => (error as { code?: string })?.code === '23505' || (error as { cause?: { code?: string } })?.cause?.code === '23505';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PREFIX: Record<IncidentType, string> = { outage: 'INC', maintenance: 'MNT', general: 'GEN', dlp: 'DLP' };
const MAX_SCHEDULE_DAYS = 366;
/** Nobody works through more open notices than this; the screen says how many there are. */
const NOW_LIMIT = 100;

const toTemplate = (row: typeof templates.$inferSelect): Template => ({ id: row.id, name: row.name, type: row.type, subject: row.subject, html: dropDeadImages(row.html), isDefault: row.isDefault, version: row.version, updatedAt: row.updatedAt.toISOString() });
const titleOf = (fields: Record<string, string>) => fields.services || fields.title || fields.email_subject || '';
const searchOf = (parts: string[]) => parts.join(' ').toLowerCase().slice(0, 20_000);
const recipientsOf = (input: Pick<IncidentInput, 'type' | 'to' | 'cc' | 'bcc'>, settings: Settings) => {
  const usual = toEveryone(input.type) ? settings : { to: [], cc: [], bcc: [] };
  return { to: input.to ?? usual.to, cc: input.cc ?? usual.cc, bcc: input.bcc ?? usual.bcc };
};
const domainOf = (base: string) => {
  try {
    return new URL(base).hostname;
  } catch {
    return 'notifications.invalid';
  }
};
const finishedSql = () => or(...Object.entries(FINISHED).filter(([type]) => isLive(type as IncidentType)).map(([type, statuses]) => and(eq(incidents.type, type as IncidentType), inArray(incidents.status, [...statuses]))))!;

/** Moments typed in the company's clock become instants, and what is required is checked. */
function normalizeFields(type: IncidentType, input: Record<string, string>, zone: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const spec of SPECS[type]) {
    const value = (input[spec.key] ?? '').trim();
    if (!value) {
      if (spec.required) throw new BadRequestException({ error: 'field_required', field: spec.key });
      continue;
    }
    if (value.length > spec.max) throw new BadRequestException({ error: 'invalid_field', field: spec.key });
    if (spec.kind === 'email' && !z.email().safeParse(value).success) throw new BadRequestException({ error: 'invalid_field', field: spec.key });
    if (spec.kind === 'when') {
      const instant = toInstant(value, zone);
      if (!instant) throw new BadRequestException({ error: 'invalid_field', field: spec.key });
      out[spec.key] = instant;
    } else out[spec.key] = spec.kind === 'html' ? sanitizeHtml(value) : value;
  }
  if (type === 'maintenance' && Date.parse(out.ends_at!) <= Date.parse(out.starts_at!)) throw new BadRequestException({ error: 'window_invalid', field: 'ends_at' });
  return out;
}

@Controller('api/notifications')
@RequiresModule(manifest.id)
class NotificationsController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(JOBS) private readonly jobs: Jobs) {}

  // ---- Templates ----

  /** The templates of a company start as the four plain ones; a type without any gets its own again. */
  private async ensureTemplates(orgId: string): Promise<(typeof templates.$inferSelect)[]> {
    const rows = await this.db.select().from(templates).where(eq(templates.orgId, orgId)).orderBy(asc(templates.type), asc(sql`lower(${templates.name})`));
    const missing = TYPES.filter((type) => !rows.some((row) => row.type === type));
    if (!missing.length) return rows;
    await this.db.insert(templates).values(missing.map((type) => ({ orgId, ...DEFAULT_TEMPLATES[type], isDefault: true }))).onConflictDoNothing();
    return this.db.select().from(templates).where(eq(templates.orgId, orgId)).orderBy(asc(templates.type), asc(sql`lower(${templates.name})`));
  }

  private checked(input: TemplateInput): TemplateInput {
    const html = dropDeadImages(sanitizeHtml(input.html));
    const problem = templateRefusal(input.type, input.subject, html);
    if (problem) throw new BadRequestException({ error: 'template_invalid', unknown: problem.unknown, missing: problem.missing });
    return { ...input, html };
  }

  @Get('templates')
  @Permission('notifications.read')
  async listTemplates(@Session() session: CurrentSession): Promise<Template[]> {
    // A read never writes: the plain templates are created when something is saved or sent, or by `templates/defaults`.
    const rows = await this.db.select().from(templates).where(eq(templates.orgId, session.orgId)).orderBy(asc(templates.type), asc(sql`lower(${templates.name})`));
    return rows.map(toTemplate);
  }

  @Post('templates/defaults')
  @Permission('notifications.manage')
  async seedTemplates(@Session() session: CurrentSession, @RequestId() requestId: string): Promise<Template[]> {
    const before = await this.db.select({ id: templates.id }).from(templates).where(eq(templates.orgId, session.orgId));
    const rows = await this.ensureTemplates(session.orgId);
    if (rows.length > before.length) await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.template.seeded', detail: { added: rows.length - before.length }, requestId });
    return rows.map(toTemplate);
  }

  @Post('templates')
  @Permission('notifications.manage')
  async createTemplate(@Body(new Validate(templateSchema)) input: TemplateInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await this.ensureTemplates(session.orgId);
    const [row] = await this.db.insert(templates).values({ orgId: session.orgId, ...this.checked(input), isDefault: false }).returning();
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.template.saved', target: row!.id, detail: { name: input.name, type: input.type }, requestId });
    return toTemplate(row!);
  }

  @Put('templates/:id')
  @Permission('notifications.manage')
  async saveTemplate(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(templateSchema)) input: TemplateInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [current] = await this.db.select().from(templates).where(and(eq(templates.id, id), eq(templates.orgId, session.orgId)));
    if (!current) throw notFound();
    // A type is fixed: notices already sent were built for it.
    if (current.type !== input.type) throw new BadRequestException({ error: 'invalid_input' });
    const [row] = await this.db.update(templates).set({ ...this.checked(input), version: current.version + 1, updatedAt: new Date() }).where(and(eq(templates.id, id), eq(templates.orgId, session.orgId))).returning();
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.template.saved', target: id, detail: { name: input.name, version: row!.version }, requestId });
    return toTemplate(row!);
  }

  @Post('templates/:id/default')
  @Permission('notifications.manage')
  async makeDefault(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [row] = await this.db.select().from(templates).where(and(eq(templates.id, id), eq(templates.orgId, session.orgId)));
    if (!row) throw notFound();
    await this.db.transaction(async (tx) => {
      await tx.update(templates).set({ isDefault: false }).where(and(eq(templates.orgId, session.orgId), eq(templates.type, row.type)));
      await tx.update(templates).set({ isDefault: true }).where(and(eq(templates.id, id), eq(templates.orgId, session.orgId)));
    });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.template.default', target: id, requestId });
    return { ok: true };
  }

  @Post('templates/:id/duplicate')
  @Permission('notifications.manage')
  async duplicate(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [row] = await this.db.select().from(templates).where(and(eq(templates.id, id), eq(templates.orgId, session.orgId)));
    if (!row) throw notFound();
    const [copy] = await this.db.insert(templates).values({ orgId: session.orgId, name: `${row.name} (copy)`.slice(0, 120), type: row.type, subject: row.subject, html: row.html, isDefault: false }).returning();
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.template.saved', target: copy!.id, detail: { name: copy!.name, copiedFrom: id }, requestId });
    return toTemplate(copy!);
  }

  @Delete('templates/:id')
  @Permission('notifications.manage')
  async removeTemplate(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [row] = await this.db.select().from(templates).where(and(eq(templates.id, id), eq(templates.orgId, session.orgId)));
    if (!row) throw notFound();
    if (row.isDefault) throw new ConflictException({ error: 'default_template' });
    // Notices keep the copy they were sent with, so a template that was used can still go.
    // The default is judged in the same statement that deletes, so a template made the default a moment ago is never removed.
    const gone = await this.db.delete(templates).where(and(eq(templates.id, id), eq(templates.orgId, session.orgId), eq(templates.isDefault, false))).returning({ id: templates.id });
    if (!gone.length) throw new ConflictException({ error: 'default_template' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.template.removed', target: id, detail: { name: row.name }, requestId });
    return { ok: true };
  }

  // ---- Settings and what the screens need ----

  @Get('config')
  @Permission('notifications.read')
  async config(@Session() session: CurrentSession) {
    const settings = await readSettings(this.db, session.orgId);
    return {
      zone: await zoneOf(this.db, session.orgId),
      defaults: { to: settings.to, cc: settings.cc, bcc: settings.bcc },
      publicUrlSet: Boolean(settings.publicBaseUrl),
      mailReady: await mailReady(this.db, session.orgId),
      variables: Object.fromEntries(TYPES.map((type) => [type, variablesOf(type)])),
      required: CONTENT_VARIABLES,
      specs: SPECS,
    };
  }

  @Get('settings')
  @Permission('notifications.manage')
  settings(@Session() session: CurrentSession): Promise<Settings> {
    return readSettings(this.db, session.orgId);
  }

  @Put('settings')
  @Permission('notifications.manage')
  async saveSettings(@Body(new Validate(settingsSchema)) input: Settings, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await writeSetting(this.db, session.orgId, SETTINGS_KEY, { ...input, publicBaseUrl: input.publicBaseUrl.replace(/\/+$/, '') });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.settings.saved', requestId });
    return readSettings(this.db, session.orgId);
  }

  // ---- Preview and test ----

  /** The notice as it would go, built from what is typed. Nothing is saved or sent, so a missing value only shows up in the answer. */
  private async build(orgId: string, input: PreviewInput) {
    const zone = await zoneOf(this.db, orgId);
    const settings = await readSettings(this.db, orgId);
    // A preview never writes: with no template saved yet it uses the plain one that would be created.
    const rows = await this.db.select().from(templates).where(eq(templates.orgId, orgId));
    const found = input.templateId ? rows.find((row) => row.id === input.templateId && row.type === input.type) : (rows.find((row) => row.type === input.type && row.isDefault) ?? { ...DEFAULT_TEMPLATES[input.type], id: '', orgId, isDefault: true, version: 0, createdAt: new Date(), updatedAt: new Date(), type: input.type });
    if (!found) throw notFound();
    // A template being edited is previewed as typed, not as last saved.
    const chosen = input.draft ? { ...found, subject: input.draft.subject, html: sanitizeHtml(input.draft.html) } : found;
    const missing = missingFields(input.type, input.fields).map((spec) => spec.key);
    const typed: Record<string, string> = {};
    for (const spec of SPECS[input.type]) {
      const value = (input.fields[spec.key] ?? '').trim();
      if (!value) continue;
      typed[spec.key] = spec.kind === 'when' ? (toInstant(value, zone) ?? value) : spec.kind === 'html' ? sanitizeHtml(value) : value;
    }
    const rendered = render({
      type: input.type, template: { subject: chosen.subject, html: chosen.html }, number: input.number || '(assigned when sent)', status: input.status || INITIAL_STATUS[input.type], fields: typed,
      zone, organization: await organizationName(this.db, orgId), serviceDeskContact: settings.serviceDeskContact,
      statusLink: isLive(input.type) ? statusLink(settings.publicBaseUrl, 'preview', false) : '', timeline: input.news ? [{ text: input.news, at: new Date().toISOString(), status: input.status || INITIAL_STATUS[input.type] }] : [], announce: Boolean(input.news),
    });
    return { rendered, chosen, settings, zone, missing, ...recipientsOf(input, settings) };
  }

  @Post('incidents/preview')
  @Permission('notifications.read')
  async preview(@Body(new Validate(previewSchema)) input: PreviewInput, @Session() session: CurrentSession) {
    const built = await this.build(session.orgId, input);
    return {
      subject: built.rendered.subject, html: asSeen(built.rendered.html, await readCompany(this.db, session.orgId)), missing: built.missing, templateName: built.chosen.name,
      to: built.to, cc: built.cc, bcc: built.bcc, publicUrlMissing: isLive(input.type) && !built.settings.publicBaseUrl,
    };
  }

  /** The same notice, to the person who asks and nobody else. */
  @Post('incidents/test')
  @Permission('notifications.send')
  async test(@Body(new Validate(previewSchema)) input: PreviewInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const built = await this.build(session.orgId, input);
    if (built.missing.length) throw new BadRequestException({ error: 'field_required', field: built.missing[0] });
    const [email] = await this.db.insert(emails).values({
      orgId: session.orgId, kind: 'test', toList: [session.email], subject: `[Test] ${built.rendered.subject}`, html: built.rendered.html,
      messageId: `<${crypto.randomUUID()}@${domainOf(built.settings.publicBaseUrl)}>`, createdBy: session.email,
    }).returning({ id: emails.id });
    await this.jobs.send(MODULE_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { emailId: email!.id }, requestId }).catch(() => undefined);
    return { id: email!.id, to: session.email };
  }

  // ---- Sending ----

  private async replay(id: string, orgId: string, hash: string) {
    const [row] = await this.db.select({ id: incidents.id, number: incidents.number, requestHash: incidents.requestHash }).from(incidents).where(and(eq(incidents.id, id), eq(incidents.orgId, orgId)));
    if (!row) return null;
    if (row.requestHash !== hash) throw new ConflictException({ error: 'submission_id_used' });
    return { id: row.id, number: row.number, replay: true };
  }

  @Post('incidents')
  @Permission('notifications.send')
  async send(@Body(new Validate(incidentSchema)) input: IncidentInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const requestHash = createHash('sha256').update(JSON.stringify([input.type, input.number ?? '', input.templateId ?? '', input.fields, input.to ?? null, input.cc ?? null, input.bcc ?? null, input.sendAt ?? ''])).digest('hex');
    const again = await this.replay(input.id, session.orgId, requestHash);
    if (again) return again;

    const zone = await zoneOf(this.db, session.orgId);
    const settings = await readSettings(this.db, session.orgId);
    const fields = normalizeFields(input.type, input.fields, zone);
    const { to, cc, bcc } = recipientsOf(input, settings);
    if (!to.length) throw new BadRequestException({ error: 'recipients_required' });
    if (isLive(input.type) && !settings.publicBaseUrl) throw new ConflictException({ error: 'public_url_required' });
    const rows = await this.ensureTemplates(session.orgId);
    const chosen = input.templateId ? rows.find((row) => row.id === input.templateId && row.type === input.type) : rows.find((row) => row.type === input.type && row.isDefault);
    if (!chosen) throw notFound();
    const problem = templateRefusal(input.type, chosen.subject, chosen.html);
    if (problem) throw new BadRequestException({ error: 'template_invalid', unknown: problem.unknown, missing: problem.missing });

    const now = new Date();
    let dueAt = now;
    if (input.sendAt?.trim()) {
      const instant = toInstant(input.sendAt, zone);
      if (!instant) throw new BadRequestException({ error: 'invalid_field', field: 'sendAt' });
      if (Date.parse(instant) - now.getTime() > MAX_SCHEDULE_DAYS * 86_400_000) throw new BadRequestException({ error: 'invalid_field', field: 'sendAt' });
      if (Date.parse(instant) > now.getTime()) dueAt = new Date(instant);
    }
    const scheduled = dueAt.getTime() > now.getTime();
    const [account] = await this.db.select({ name: users.displayName }).from(users).where(eq(users.id, session.userId));
    const author = account?.name || session.email;
    const emailId = crypto.randomUUID();
    const initial = INITIAL_STATUS[input.type];

    try {
      const result = await this.db.transaction(async (tx) => {
        // One number at a time per company, so that two sends never take the same one.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`notifications.number.${session.orgId}`}))`);
        // Two identical submissions can both pass the first look: the second one finds the first here.
        const [mine] = await tx.select({ id: incidents.id, number: incidents.number, hash: incidents.requestHash }).from(incidents).where(and(eq(incidents.id, input.id), eq(incidents.orgId, session.orgId)));
        if (mine) {
          if (mine.hash !== requestHash) throw new ConflictException({ error: 'submission_id_used' });
          return { id: mine.id, number: mine.number, replay: true, scheduled: false };
        }
        let number = input.number?.trim() ?? '';
        if (number) {
          const [taken] = await tx.select({ id: incidents.id }).from(incidents).where(and(eq(incidents.orgId, session.orgId), sql`lower(${incidents.number}) = lower(${number})`));
          if (taken) throw new ConflictException({ error: 'number_in_use' });
        } else {
          const day = now.toLocaleDateString('sv-SE', { timeZone: zone }).replaceAll('-', '');
          // After the highest suffix already used today, so a number typed by hand never blocks the automatic ones.
          const prefix = `${PREFIX[input.type]}-${day}-`;
          const [top] = await tx.select({ n: sql<number>`coalesce(max((substring(${incidents.number} from '[0-9]+$'))::int), 0)` }).from(incidents)
            .where(and(eq(incidents.orgId, session.orgId), sql`${incidents.number} ~* ${`^${prefix}[0-9]{1,6}$`}`));
          number = `${prefix}${String((top?.n ?? 0) + 1).padStart(2, '0')}`;
        }
        await tx.insert(incidents).values({
          id: input.id, orgId: session.orgId, number, type: input.type, status: initial, fields, toList: to, ccList: cc, bccList: bcc,
          templateId: chosen.id, templateName: chosen.name, templateSubject: chosen.subject, templateHtml: chosen.html,
          publicToken: isLive(input.type) ? randomBytes(24).toString('hex') : null, createdBy: session.email, createdByName: author, requestHash,
          searchText: searchOf([number, ...Object.values(fields), author]),
        });
        const [update] = await tx.insert(updates).values({
          incidentId: input.id, orgId: session.orgId, kind: 'initial', visibility: 'public', text: fields.description ?? fields.body ?? fields.details ?? '', status: initial, authorName: author, authorEmail: session.email, emailId,
        }).returning({ id: updates.id });
        await tx.insert(emails).values({
          id: emailId, orgId: session.orgId, incidentId: input.id, updateId: update!.id, kind: 'initial', toList: to, ccList: cc, bccList: bcc,
          messageId: `<${emailId}@${domainOf(settings.publicBaseUrl)}>`, dueAt, scheduled, createdBy: session.email,
        });
        return { id: input.id, number, replay: false, scheduled };
      });
      await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.sent', target: input.id, detail: { number: result.number, type: input.type, scheduled }, requestId });
      // A scheduled one leaves at its time; if the queue loses it, the round of every quarter hour sends it.
      await this.jobs.send(MODULE_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { emailId }, requestId }, scheduled ? new Date(dueAt.getTime() + 1000) : undefined).catch(() => undefined);
      return result;
    } catch (error) {
      if (isUnique(error)) {
        const found = await this.replay(input.id, session.orgId, requestHash);
        if (found) return found;
        throw new ConflictException({ error: 'number_in_use' });
      }
      throw error;
    }
  }

  // ---- Updates ----

  @Post('incidents/:id/updates')
  @Permission('notifications.send')
  async addUpdate(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(updateSchema)) input: UpdateInput, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [incident] = await this.db.select().from(incidents).where(and(eq(incidents.id, id), eq(incidents.orgId, session.orgId)));
    if (!incident) throw notFound();
    if (incident.archivedAt) throw new ConflictException({ error: 'archived' });
    const internal = input.visibility === 'internal';
    if (internal && input.status) throw new BadRequestException({ error: 'internal_cannot_change_status' });
    if (!internal && !isLive(incident.type)) throw new ConflictException({ error: 'not_live' });
    /** What an update does to a notice in its present state; checked again under the row lock. */
    const judge = (status: string) => {
      const target = input.status && input.status !== status ? input.status : null;
      if (!internal) {
        const refused = target ? statusRefusal(incident.type, status, target, Boolean(input.reopen)) : FINISHED[incident.type].includes(status) ? 'reopen_required' : null;
        // A note on a finished notice is also a reopening: it needs saying.
        if (refused && !(refused === 'reopen_required' && !target && input.reopen)) throw new ConflictException({ error: refused });
      }
      return target;
    };
    judge(incident.status);
    const [account] = await this.db.select({ name: users.displayName }).from(users).where(eq(users.id, session.userId));
    const author = account?.name || session.email;
    const mail = !internal && (input.email ?? true);
    const emailId = mail ? crypto.randomUUID() : null;
    const settings = await readSettings(this.db, session.orgId);
    let later = false;
    const update = await this.db.transaction(async (tx) => {
      const [locked] = await tx.select({ status: incidents.status, archivedAt: incidents.archivedAt }).from(incidents).where(and(eq(incidents.id, id), eq(incidents.orgId, session.orgId))).for('update');
      if (!locked) throw notFound();
      if (locked.archivedAt) throw new ConflictException({ error: 'archived' });
      const target = judge(locked.status);
      // Stamped after the lock is held (the database's own default is the start of the transaction), so the order of the stamps is the order of the updates.
      const at = new Date();
      const [row] = await tx.insert(updates).values({
        createdAt: at, incidentId: id, orgId: session.orgId, kind: internal ? 'internal' : target ? 'status' : 'progress', visibility: input.visibility, text: input.text,
        status: internal ? null : target ?? locked.status, authorName: author, authorEmail: session.email, emailId,
      }).returning();
      await tx.update(incidents).set(target ? { status: target, updatedAt: new Date() } : { updatedAt: new Date() }).where(and(eq(incidents.id, id), eq(incidents.orgId, session.orgId)));
      if (emailId) {
        // The first notice may still be waiting to go (scheduled, or just queued): nothing can reach people before it.
        const [first] = await tx.select({ dueAt: emails.dueAt, status: emails.status }).from(emails).where(and(eq(emails.incidentId, id), eq(emails.kind, 'initial')));
        const holdUntil = first && (first.status === 'pending' || first.status === 'sending') ? new Date(Math.max(first.dueAt.getTime(), Date.now()) + 1000) : null;
        later = Boolean(holdUntil);
        await tx.insert(emails).values({
          id: emailId, orgId: session.orgId, incidentId: id, updateId: row!.id, kind: 'update', toList: incident.toList, ccList: incident.ccList, bccList: incident.bccList,
          messageId: `<${emailId}@${domainOf(settings.publicBaseUrl)}>`, createdBy: session.email, createdAt: at, ...(holdUntil ? { dueAt: holdUntil, scheduled: true } : {}),
        });
      }
      return row!;
    });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.updated', target: id, detail: { visibility: input.visibility, status: update.kind === 'status' ? update.status : null }, requestId });
    if (emailId && !later) await this.jobs.send(MODULE_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { emailId }, requestId }).catch(() => undefined);
    return { id: update.id };
  }

  @Post('incidents/:id/resend')
  @Permission('notifications.send')
  async resend(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(z.object({ to: z.array(z.email()).max(50).optional() }))) body: { to?: string[] },
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const [incident] = await this.db.select().from(incidents).where(and(eq(incidents.id, id), eq(incidents.orgId, session.orgId)));
    if (!incident) throw notFound();
    const settings = await readSettings(this.db, session.orgId);
    const emailId = crypto.randomUUID();
    // Looking for a waiting email and making the new one happen together, so two clicks make one.
    await this.db.transaction(async (tx) => {
      await tx.select({ id: incidents.id }).from(incidents).where(and(eq(incidents.id, id), eq(incidents.orgId, session.orgId))).for('update');
      const [open] = await tx.select({ id: emails.id }).from(emails).where(and(
        eq(emails.incidentId, id),
        // An email stuck in `sending` for ten minutes was abandoned by a worker that stopped: it no longer blocks a resend the person chose to make.
        or(eq(emails.status, 'pending'), and(eq(emails.status, 'sending'), gt(emails.attemptedAt, sql`now() - interval '10 minutes'`))),
      )).limit(1);
      if (open) throw new ConflictException({ error: 'already_waiting' });
      await tx.insert(emails).values({
        id: emailId, orgId: session.orgId, incidentId: id, kind: 'resend', toList: body.to?.length ? body.to : incident.toList, ccList: body.to?.length ? [] : incident.ccList, bccList: body.to?.length ? [] : incident.bccList,
        messageId: `<${emailId}@${domainOf(settings.publicBaseUrl)}>`, createdBy: session.email,
      });
    });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.resent', target: id, requestId });
    await this.jobs.send(MODULE_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { emailId }, requestId }).catch(() => undefined);
    return { id: emailId };
  }

  // ---- The public link ----

  /** A new link: the one sent before stops working. */
  @Post('incidents/:id/link')
  @Permission('notifications.send')
  async newLink(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [incident] = await this.db.select({ type: incidents.type }).from(incidents).where(and(eq(incidents.id, id), eq(incidents.orgId, session.orgId)));
    if (!incident) throw notFound();
    if (!isLive(incident.type)) throw new ConflictException({ error: 'not_live' });
    const settings = await readSettings(this.db, session.orgId);
    if (!settings.publicBaseUrl) throw new ConflictException({ error: 'public_url_required' });
    const token = randomBytes(24).toString('hex');
    await this.db.update(incidents).set({ publicToken: token, linkRevokedAt: null, updatedAt: new Date() }).where(and(eq(incidents.id, id), eq(incidents.orgId, session.orgId)));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.link.renewed', target: id, requestId });
    return { link: statusLink(settings.publicBaseUrl, token, false) };
  }

  @Delete('incidents/:id/link')
  @Permission('notifications.send')
  async revokeLink(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [row] = await this.db.update(incidents).set({ linkRevokedAt: new Date(), updatedAt: new Date() }).where(and(eq(incidents.id, id), eq(incidents.orgId, session.orgId))).returning({ id: incidents.id });
    if (!row) throw notFound();
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.link.revoked', target: id, requestId });
    return { ok: true };
  }

  // ---- Archive ----

  @Post('incidents/archive')
  @Permission('notifications.send')
  async archive(
    @Body(new Validate(z.object({ ids: z.array(z.uuid()).min(1).max(100), reason: z.string().trim().min(1).max(300) }))) body: { ids: string[]; reason: string },
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const rows = await this.db.transaction(async (tx) => {
      const archived = await tx.update(incidents).set({ archivedAt: new Date(), archivedBy: session.email, archiveReason: body.reason })
        .where(and(eq(incidents.orgId, session.orgId), inArray(incidents.id, body.ids), isNull(incidents.archivedAt))).returning({ id: incidents.id });
      // What was scheduled for later no longer goes out; what is leaving now does.
      if (archived.length) await tx.update(emails).set({ status: 'cancelled' })
        .where(and(eq(emails.orgId, session.orgId), inArray(emails.incidentId, archived.map((row) => row.id)), eq(emails.status, 'pending'), eq(emails.scheduled, true), gt(emails.dueAt, new Date(Date.now() + 2000))));
      return archived;
    });
    // One entry per notification, so that each one's own history shows who archived it and why.
    for (const row of rows) await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.archived', target: row.id, detail: { reason: body.reason }, requestId });
    return { archived: rows.length };
  }

  @Post('incidents/restore')
  @Permission('notifications.send')
  async restore(@Body(new Validate(z.object({ ids: z.array(z.uuid()).min(1).max(100) }))) body: { ids: string[] }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const rows = await this.db.update(incidents).set({ archivedAt: null, archivedBy: null, archiveReason: null })
      .where(and(eq(incidents.orgId, session.orgId), inArray(incidents.id, body.ids), isNotNull(incidents.archivedAt))).returning({ id: incidents.id });
    for (const row of rows) await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'notifications.restored', target: row.id, requestId });
    return { restored: rows.length };
  }

  // ---- Lists ----

  /** What each notice needs to say whether it asks for a look: its last email and the last thing said to everyone. */
  private async withAttention(orgId: string, rows: (typeof incidents.$inferSelect)[]): Promise<NowRow[]> {
    if (!rows.length) return [];
    const ids = rows.map((row) => row.id);
    const latest = await this.db.selectDistinctOn([emails.incidentId], { incidentId: emails.incidentId, status: emails.status, rejected: emails.rejected, attemptedAt: emails.attemptedAt, scheduled: emails.scheduled, dueAt: emails.dueAt }).from(emails)
      .where(and(inArray(emails.incidentId, ids), eq(emails.orgId, orgId))).orderBy(emails.incidentId, desc(emails.createdAt));
    const firsts = await this.db.select({ incidentId: emails.incidentId, dueAt: emails.dueAt }).from(emails)
      .where(and(inArray(emails.incidentId, ids), eq(emails.orgId, orgId), eq(emails.kind, 'initial'), eq(emails.status, 'pending'), eq(emails.scheduled, true)));
    const news = await this.db.selectDistinctOn([updates.incidentId], { incidentId: updates.incidentId, at: updates.createdAt }).from(updates)
      .where(and(inArray(updates.incidentId, ids), eq(updates.orgId, orgId), eq(updates.visibility, 'public'))).orderBy(updates.incidentId, desc(updates.createdAt));
    return rows.map((row) => {
      const mail = latest.find((entry) => entry.incidentId === row.id);
      const first = firsts.find((entry) => entry.incidentId === row.id);
      const lastNews = news.find((entry) => entry.incidentId === row.id)?.at ?? row.createdAt;
      return {
        id: row.id, number: row.number, type: row.type, status: row.status, title: titleOf(row.fields), at: row.createdAt.toISOString(), createdByName: row.createdByName,
        archived: Boolean(row.archivedAt), imported: row.imported, email: mail?.status ?? null, scheduledFor: first?.dueAt.toISOString() ?? null,
        open: !row.archivedAt && isLive(row.type) && !FINISHED[row.type].includes(row.status),
        attention: row.archivedAt ? [] : attentionOf({ type: row.type, status: row.status, fields: row.fields, lastNews, waiting: Boolean(first) }, mail satisfies LastEmail | undefined),
        lastNews: lastNews.toISOString(),
      };
    });
  }

  /** What somebody is waiting on: open notices, those not gone out yet and those whose email failed lately. The ones that ask for a look come first. */
  @Get('now')
  @Permission('notifications.read')
  async now(@Session() session: CurrentSession): Promise<{ items: NowRow[]; open: number }> {
    const mine = and(eq(incidents.orgId, session.orgId), isNull(incidents.archivedAt));
    const open = and(not(finishedSql()), or(...TYPES.filter(isLive).map((entry) => eq(incidents.type, entry))))!;
    const [{ total } = { total: 0 }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(incidents).where(and(mine, open));
    const waiting = this.db.select({ id: emails.incidentId }).from(emails).where(and(eq(emails.orgId, session.orgId), eq(emails.status, 'pending'), eq(emails.scheduled, true)));
    // Only the last email of each notice counts. What went out well is left out here, before the limit, so that it cannot crowd out what did not.
    const last = this.db.selectDistinctOn([emails.incidentId], { id: emails.incidentId, status: emails.status, rejected: emails.rejected }).from(emails)
      .where(and(eq(emails.orgId, session.orgId), gt(emails.createdAt, new Date(Date.now() - MAIL_PROBLEM_DAYS * 86_400_000)))).orderBy(emails.incidentId, desc(emails.createdAt)).as('last');
    const troubled = this.db.select({ id: last.id }).from(last)
      .where(or(inArray(last.status, ['failed', 'not_configured', 'sending']), and(eq(last.status, 'sent'), sql`cardinality(${last.rejected}) > 0`)));
    const pick = (where: SQL | undefined) => this.db.select().from(incidents).where(and(mine, where)).orderBy(desc(incidents.createdAt)).limit(NOW_LIMIT);
    const found = await Promise.all([pick(open), pick(and(not(open), inArray(incidents.id, waiting))), pick(and(not(open), inArray(incidents.id, troubled)))]);
    const rows = [...new Map(found.flat().map((row) => [row.id, row])).values()];
    const items = (await this.withAttention(session.orgId, rows)).filter((item) => item.open || item.attention.length > 0 || item.scheduledFor);
    return { items: items.sort((a, b) => Number(b.attention.length > 0) - Number(a.attention.length > 0) || Number(b.open) - Number(a.open)), open: total };
  }

  @Get('incidents')
  @Permission('notifications.read')
  async list(
    @Session() session: CurrentSession,
    @Query('q') q?: string,
    @Query('state') state?: string,
    @Query('type') type?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
  ): Promise<IncidentList> {
    const zone = await zoneOf(this.db, session.orgId);
    const open = and(isNull(incidents.archivedAt), not(finishedSql()), or(...TYPES.filter(isLive).map((entry) => eq(incidents.type, entry))))!;
    const filters: (SQL | undefined)[] = [eq(incidents.orgId, session.orgId)];
    if (state === 'open') filters.push(open);
    else if (state === 'finished') filters.push(isNull(incidents.archivedAt), not(open));
    else if (state === 'archived') filters.push(isNotNull(incidents.archivedAt));
    else if (state !== 'all') filters.push(isNull(incidents.archivedAt));
    if (type && (TYPES as readonly string[]).includes(type)) filters.push(eq(incidents.type, type as IncidentType));
    if (q?.trim()) filters.push(sql`${incidents.searchText} like ${`%${q.trim().toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`}`);
    if (from && DAY.test(from)) filters.push(sql`(${incidents.createdAt} at time zone ${zone})::date >= ${from}`);
    if (to && DAY.test(to)) filters.push(sql`(${incidents.createdAt} at time zone ${zone})::date <= ${to}`);
    const where = and(...filters);
    const current = Math.max(1, Number(page) || 1);
    const [{ total } = { total: 0 }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(incidents).where(where);
    const rows = await this.db.select().from(incidents).where(where)
      .orderBy(sql`case when ${open} then 0 else 1 end`, desc(incidents.createdAt)).limit(PAGE_SIZE).offset((current - 1) * PAGE_SIZE);
    const items = await this.withAttention(session.orgId, rows);
    return { items, total, page: current, pageSize: PAGE_SIZE };
  }

  @Get('incidents/:id')
  @Permission('notifications.read')
  async detail(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<IncidentDetail> {
    const [row] = await this.db.select().from(incidents).where(and(eq(incidents.id, id), eq(incidents.orgId, session.orgId)));
    if (!row) throw notFound();
    const settings = await readSettings(this.db, session.orgId);
    const timeline = await this.db.select().from(updates).where(eq(updates.incidentId, id)).orderBy(asc(updates.createdAt));
    const sent = await this.db.select().from(emails).where(eq(emails.incidentId, id)).orderBy(desc(emails.createdAt));
    const [summary] = await this.withAttention(session.orgId, [row]);
    const history = await this.db.select({ action: auditEvents.action, actor: auditEvents.actor, at: auditEvents.at, detail: auditEvents.detail }).from(auditEvents)
      .where(and(eq(auditEvents.orgId, session.orgId), eq(auditEvents.target, id), like(auditEvents.action, 'notifications.%'))).orderBy(desc(auditEvents.id)).limit(100);
    return {
      ...summary!,
      fields: row.fields, to: row.toList, cc: row.ccList, bcc: row.bccList, templateName: row.templateName,
      updates: timeline.map((entry): UpdateRow => ({ id: entry.id, kind: entry.kind, visibility: entry.visibility, text: entry.text, status: entry.status, author: entry.authorName, at: entry.createdAt.toISOString(), emailId: entry.emailId })),
      emails: sent.map((entry): EmailRow => ({
        id: entry.id, kind: entry.kind, to: entry.toList, cc: entry.ccList, bcc: entry.bccList, subject: entry.subject, status: entry.status, error: entry.error, rejected: entry.rejected,
        dueAt: entry.dueAt.toISOString(), sentAt: entry.sentAt?.toISOString() ?? null, createdBy: entry.createdBy,
      })),
      link: isLive(row.type) ? statusLink(settings.publicBaseUrl, row.publicToken, Boolean(row.linkRevokedAt)) || null : null,
      linkRevoked: Boolean(row.linkRevokedAt), archiveReason: row.archiveReason,
      audit: history.map((entry) => ({ action: entry.action, actor: entry.actor, at: entry.at.toISOString(), detail: entry.detail })),
    };
  }
}

@Module({ controllers: [NotificationsController, PublicController] })
export class NotificationsModule {}
