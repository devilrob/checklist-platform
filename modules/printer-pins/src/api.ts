import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, Header, Inject, Module, NotFoundException, Param,
  ParseUUIDPipe, PayloadTooLargeException, Post, Put, Query, Req, Res,
} from '@nestjs/common';
import { audit, readSetting, type SecretStore, writeSetting } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, SECRETS, Session, Validate } from '@platform/core/nest';
import { auditEvents, type Db } from '@platform/db';
import { type Jobs, MODULE_JOB } from '@platform/jobs';
import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, or, type SQL, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { hpCsv, hpRow, risky, zip, zipName } from './export.js';
import { LegacyFileError, MAX_IMPORT_BYTES, parseUpload, recordOf } from './legacy-file.js';
import { manifest } from './manifest.js';
import {
  type ActivityRow, assignSchema, baseUsername, type Batch, type ImportResult, type PreviewRow, createSchema, type Department, departmentSchema, type Filters, filtersSchema, type HistoryRow,
  MASKED_PIN, PAGE_SIZE, type PrinterUser, regenerateSchema, render, revealSchema, type Selection, selectionSchema, type SendResult,
  type Settings, settingsSchema, type Template, templateSchema, type TrashRow, updateSchema, type UserInput, type UserList,
  type UserUpdate,
} from './pin.js';
import { departments, printerUsers, sends } from './schema.js';
import {
  DRAFT_KEY, departmentId, loadPerson, newPin, pinHasher, pinName, readPin, readSettings, readTemplate, SETTINGS_KEY, TEMPLATE_KEY, type Tx,
} from './store.js';

export { manifest } from './manifest.js';
export { migrations } from './migrations.js';

interface UploadRequest {
  file(): Promise<{ filename: string; toBuffer(): Promise<Buffer> } | undefined>;
}
interface Reply {
  header(name: string, value: string): Reply;
  send(body: Buffer): void;
}

const PREVIEW_LIMIT = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new NotFoundException({ error: 'not_found' });
const bad = (error: string, extra: object = {}) => new BadRequestException({ error, ...extra });

const CONFLICTS: Record<string, string> = {
  printer_users_email: 'email_in_use',
  printer_users_username: 'username_in_use',
  printer_users_pin: 'pin_in_use',
  printer_departments_name: 'already_exists',
};

/** A uniqueness rule broken by this write, said in words the screen can show. */
function explain(error: unknown): never {
  const cause = (error as { cause?: { code?: string; constraint?: string } }).cause;
  const code = cause?.code === '23505' ? CONFLICTS[cause.constraint ?? ''] : undefined;
  if (code) throw new ConflictException({ error: code });
  // 23001 is what PostgreSQL 18 reports for ON DELETE RESTRICT; earlier versions say 23503.
  if (cause?.code === '23001' || cause?.code === '23503') throw new ConflictException({ error: 'in_use' });
  throw error;
}

const current = (orgId: string) => and(eq(printerUsers.orgId, orgId), isNull(printerUsers.deletedAt))!;

/** Imported records keep V7's spelling, and domain names do not depend on case. */
const sameDomain = (domain: string) => sql`lower(${printerUsers.domain}) = ${domain.toLowerCase()}`;

function matching(orgId: string, filters: Filters): SQL {
  const search = filters.q?.toLowerCase();
  return and(
    current(orgId),
    filters.domain ? sameDomain(filters.domain) : undefined,
    filters.status ? eq(printerUsers.status, filters.status) : undefined,
    filters.departmentId ? eq(printerUsers.departmentId, filters.departmentId) : undefined,
    // The PIN is never searched: it is not readable from the table.
    search
      ? sql`position(${search} in lower(concat_ws(' ', ${printerUsers.firstName}, ${printerUsers.lastName}, ${printerUsers.email}, ${printerUsers.username}, ${departments.name}))) > 0`
      : undefined,
  )!;
}

const byName = [asc(sql`lower(${printerUsers.lastName})`), asc(sql`lower(${printerUsers.firstName})`), asc(printerUsers.username)];

@Controller('api/printers')
@RequiresModule(manifest.id)
class PeopleController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(SECRETS) private readonly secrets: SecretStore,
    @Inject(JOBS) private readonly jobs: Jobs,
  ) {}

  @Get('users')
  @Permission('printers.manage')
  async list(@Session() session: CurrentSession, @Query() query: Record<string, string>): Promise<UserList> {
    const parsed = filtersSchema.safeParse(Object.fromEntries(Object.entries(query).filter(([key, value]) => key !== 'page' && value)));
    if (!parsed.success) throw bad('invalid_input');
    const page = Math.max(0, Number.parseInt(query.page ?? '', 10) || 0);
    const rows = await this.db
      .select({ user: printerUsers, department: departments.name, total: sql<number>`count(*) over ()::int` })
      .from(printerUsers)
      .innerJoin(departments, eq(departments.id, printerUsers.departmentId))
      .where(matching(session.orgId, parsed.data))
      .orderBy(...byName)
      .limit(PAGE_SIZE)
      .offset(page * PAGE_SIZE);
    const domains = await this.db
      .selectDistinct({ domain: printerUsers.domain })
      .from(printerUsers)
      .where(current(session.orgId))
      .orderBy(asc(printerUsers.domain));
    return {
      total: rows[0]?.total ?? 0,
      domains: domains.map((row) => row.domain),
      items: rows.map((row) => this.shown(row.user, row.department)),
    };
  }

  /** What went out and what was exported, newest first, for everyone (a person's own history is on their page). */
  @Get('activity')
  @Permission('printers.manage')
  async activity(@Session() session: CurrentSession): Promise<ActivityRow[]> {
    const events = await this.db
      .select({ id: auditEvents.id, at: auditEvents.at, actor: auditEvents.actor, action: auditEvents.action, target: auditEvents.target, detail: auditEvents.detail })
      .from(auditEvents)
      .where(and(eq(auditEvents.orgId, session.orgId), inArray(auditEvents.action, ['printer.pin.emailed', 'printer.users.exported'])))
      .orderBy(desc(auditEvents.id))
      .limit(100);
    const ids = [...new Set(events.flatMap((event) => (event.action === 'printer.pin.emailed' ? [event.target] : ((event.detail as { userIds?: string[] })?.userIds ?? []))))].filter((id) => UUID.test(id));
    const people = ids.length
      ? await this.db.select({ id: printerUsers.id, firstName: printerUsers.firstName, lastName: printerUsers.lastName }).from(printerUsers).where(and(eq(printerUsers.orgId, session.orgId), inArray(printerUsers.id, ids)))
      : [];
    const names = new Map(people.map((person) => [person.id, `${person.firstName} ${person.lastName}`.trim()]));
    return events.map((event) => {
      const exported = event.action === 'printer.users.exported';
      const targets = exported ? ((event.detail as { userIds?: string[] })?.userIds ?? []) : [event.target];
      return { at: event.at.toISOString(), actor: event.actor, kind: exported ? 'export' : 'email', count: targets.length, people: targets.slice(0, 3).map((id) => names.get(id) ?? '') .filter(Boolean) };
    });
  }

  /** The emails the chosen people would get, as they would read them, with the PIN hidden. */
  @Post('bulk/preview')
  @Permission('printers.manage')
  async previewSelection(@Body(new Validate(selectionSchema)) selection: Selection, @Session() session: CurrentSession): Promise<PreviewRow[]> {
    const rows = (await this.selected(session.orgId, selection)).slice(0, PREVIEW_LIMIT);
    const template = await readTemplate(this.db, session.orgId);
    const out: PreviewRow[] = [];
    for (const row of rows) {
      const person = await loadPerson(this.db, this.secrets, row);
      out.push({ id: row.id, name: `${person.firstName} ${person.lastName}`.trim(), email: person.email, ...render(template, { ...person, pin: MASKED_PIN }) });
    }
    return out;
  }

  /** People from an older HP tool's file (CSV, JSON or ZIP, up to 8 MB). Each valid row is created; each refused row says why. */
  @Post('import')
  @Permission('printers.manage')
  async importFile(
    @Req() request: UploadRequest,
    @Query('domain') domain: string | undefined,
    @Query('department') department: string | undefined,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ): Promise<ImportResult> {
    const part = await request.file();
    if (!part) throw bad('file_missing');
    const content = await part.toBuffer().catch((error: { statusCode?: number }) => {
      if (error.statusCode === 413) throw new PayloadTooLargeException({ error: 'file_too_large' });
      throw error;
    });
    if (content.length > MAX_IMPORT_BYTES) throw new PayloadTooLargeException({ error: 'file_too_large' });
    const settings = await readSettings(this.db, session.orgId);
    const parsed = await parseUpload(part.filename, content).catch((error) => {
      throw error instanceof LegacyFileError ? bad(error.code) : error;
    });
    if (!parsed.rows.length) throw bad('no_rows');
    const hash = await pinHasher(this.secrets, session.orgId);
    const refused: ImportResult['refused'] = [];
    let created = 0;
    for (const [index, row] of parsed.rows.entries()) {
      const record = recordOf(row, (domain ?? settings.defaultDomain).trim(), department ?? '');
      if ('refused' in record) { refused.push({ row: index + 1, reason: record.refused }); continue; }
      try {
        await this.db.transaction(async (tx) => {
          const [saved] = await tx.insert(printerUsers).values({
            orgId: session.orgId, departmentId: await departmentId(tx, session.orgId, record.department), firstName: record.firstName,
            lastName: record.lastName, email: record.email, domain: record.domain, username: record.username, status: record.status,
            notes: record.notes, pinHash: hash(record.pin), createdBy: session.email, updatedBy: session.email,
          }).returning({ id: printerUsers.id });
          await this.secrets.set(session.orgId, pinName(saved!.id), record.pin, tx);
        });
        created += 1;
      } catch (error) {
        try { explain(error); } catch (known) {
          const code = (known as { getResponse?: () => { error?: string } }).getResponse?.().error;
          refused.push({ row: index + 1, username: record.username, reason: code ?? 'not_saved' });
        }
      }
    }
    await this.record(session, requestId, 'printer.users.imported', 'import', { kind: parsed.kind, rows: parsed.rows.length, created, refused: refused.length });
    return { kind: parsed.kind, rows: parsed.rows.length, created, refused };
  }

  @Get('users/:id')
  @Permission('printers.manage')
  async read(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<PrinterUser & { history: HistoryRow[] }> {
    const [row] = await this.db
      .select({ user: printerUsers, department: departments.name })
      .from(printerUsers)
      .innerJoin(departments, eq(departments.id, printerUsers.departmentId))
      .where(and(eq(printerUsers.id, id), current(session.orgId)));
    if (!row) throw notFound();
    const history = await this.db
      .select({ at: auditEvents.at, actor: auditEvents.actor, action: auditEvents.action, detail: auditEvents.detail })
      .from(auditEvents)
      .where(and(eq(auditEvents.orgId, session.orgId), eq(auditEvents.target, id)))
      .orderBy(desc(auditEvents.id))
      .limit(100);
    return { ...this.shown(row.user, row.department), history: history.map((event) => ({ ...event, at: event.at.toISOString() })) };
  }

  @Post('users')
  @Permission('printers.manage')
  async create(@Body(new Validate(createSchema)) input: UserInput & { send: boolean }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const { send, ...values } = input;
    await this.checkDepartment(session.orgId, values.departmentId);
    const settings = await readSettings(this.db, session.orgId);
    const hash = await pinHasher(this.secrets, session.orgId);
    const created = await this.db
      .transaction(async (tx) => {
        const { pin, pinHash } = await newPin(tx, session.orgId, hash, settings.pinLength);
        const username = await this.freeUsername(tx, session.orgId, values.domain, baseUsername(values.firstName, values.lastName));
        const [row] = await tx
          .insert(printerUsers)
          .values({ ...values, orgId: session.orgId, username, pinHash, createdBy: session.email, updatedBy: session.email })
          .returning({ id: printerUsers.id });
        await this.secrets.set(session.orgId, pinName(row!.id), pin, tx);
        return { id: row!.id, username };
      })
      .catch(explain);
    await this.record(session, requestId, 'printer.user.created', created.id, { username: created.username, domain: values.domain });
    const email = send ? await this.queue(session, [created.id], requestId) : null;
    return { ...created, email };
  }

  @Put('users/:id')
  @Permission('printers.manage')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(updateSchema)) input: UserUpdate,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    await this.checkDepartment(session.orgId, input.departmentId);
    // Parsing leaves out `version`, which is not typed by the person.
    const values = updateSchema.omit({ version: true }).parse(input);
    const changed = await this.db
      .transaction(async (tx) => {
        const [before] = await tx.select().from(printerUsers).where(and(eq(printerUsers.id, id), current(session.orgId))).for('update');
        if (!before) throw notFound();
        if (before.version !== input.version) throw new ConflictException({ error: 'edit_conflict' });
        const fields = (Object.keys(values) as (keyof typeof values)[]).filter((key) => before[key] !== values[key]);
        // The username stays: it is what the printers know.
        await tx.update(printerUsers)
          .set({ ...values, version: before.version + 1, updatedBy: session.email, updatedAt: new Date() })
          .where(eq(printerUsers.id, id));
        return Object.fromEntries(fields.map((key) => [key, { from: before[key], to: values[key] }]));
      })
      .catch(explain);
    await this.record(session, requestId, 'printer.user.updated', id, { changed });
    return { ok: true };
  }

  /** A POST, so that seeing a PIN needs the CSRF token and is always recorded. */
  @Post('users/:id/pin')
  @Permission('printers.manage')
  @Header('cache-control', 'no-store')
  async reveal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(revealSchema)) input: { purpose: string },
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    await this.find(session.orgId, id);
    await this.record(session, requestId, 'printer.pin.revealed', id, { purpose: input.purpose });
    return { pin: await readPin(this.secrets, session.orgId, id) };
  }

  @Post('users/:id/pin/regenerate')
  @Permission('printers.manage')
  async regenerate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(regenerateSchema)) input: { send: boolean },
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const settings = await readSettings(this.db, session.orgId);
    const hash = await pinHasher(this.secrets, session.orgId);
    await this.expireStale(session.orgId);
    await this.db
      .transaction(async (tx) => {
        const [row] = await tx.select().from(printerUsers).where(and(eq(printerUsers.id, id), current(session.orgId))).for('update');
        if (!row) throw notFound();
        const [onItsWay] = await tx.select({ id: sends.id }).from(sends).where(and(eq(sends.userId, id), eq(sends.status, 'sending')));
        if (onItsWay) throw new ConflictException({ error: 'send_in_progress' });
        const { pin, pinHash } = await newPin(tx, session.orgId, hash, settings.pinLength);
        await tx.update(printerUsers)
          .set({ pinHash, lastEmailedAt: null, lastExportedAt: null, version: row.version + 1, updatedBy: session.email, updatedAt: new Date() })
          .where(eq(printerUsers.id, id));
        await this.secrets.set(session.orgId, pinName(id), pin, tx);
      })
      .catch(explain);
    await this.record(session, requestId, 'printer.pin.regenerated', id);
    return { email: input.send ? await this.queue(session, [id], requestId) : null };
  }

  @Delete('users/:id')
  @Permission('printers.manage')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    if (!(await this.trashRecords(session, [id], requestId))) throw notFound();
    return { ok: true };
  }

  @Post('bulk/delete')
  @Permission('printers.manage')
  async bulkRemove(@Body(new Validate(selectionSchema)) selection: Selection, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const ids = (await this.selected(session.orgId, selection)).map((row) => row.id);
    return { deleted: await this.trashRecords(session, ids, requestId) };
  }

  @Post('bulk/department')
  @Permission('printers.manage')
  async assign(
    @Body(new Validate(assignSchema)) input: { selection: Selection; departmentId: string },
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    await this.checkDepartment(session.orgId, input.departmentId);
    const ids = (await this.selected(session.orgId, input.selection)).map((row) => row.id);
    await this.db.update(printerUsers)
      .set({ departmentId: input.departmentId, version: sql`${printerUsers.version} + 1`, updatedBy: session.email, updatedAt: new Date() })
      .where(inArray(printerUsers.id, ids));
    for (const id of ids) await this.record(session, requestId, 'printer.user.department_assigned', id, { departmentId: input.departmentId });
    return { updated: ids.length };
  }

  @Post('bulk/send')
  @Permission('printers.manage')
  async send(@Body(new Validate(selectionSchema)) selection: Selection, @Session() session: CurrentSession, @RequestId() requestId: string) {
    if (!(await readSetting(this.db, session.orgId, 'smtp'))) throw bad('mail_not_configured');
    const rows = await this.selected(session.orgId, selection);
    return this.queue(session, rows.map((row) => row.id), requestId);
  }

  @Get('batches/:id')
  @Permission('printers.manage')
  async batch(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<Batch> {
    const rows = await this.db
      .select({ send: sends, firstName: printerUsers.firstName, lastName: printerUsers.lastName })
      .from(sends)
      .innerJoin(printerUsers, eq(printerUsers.id, sends.userId))
      .where(and(eq(sends.orgId, session.orgId), eq(sends.batchId, id)));
    const count = (...statuses: string[]) => rows.filter((row) => statuses.includes(row.send.status)).length;
    return {
      total: rows.length,
      pending: count('queued', 'sending'),
      sent: count('sent'),
      failed: count('failed'),
      skipped: count('skipped'),
      problems: rows
        .filter((row) => row.send.status === 'failed' || row.send.status === 'skipped')
        .map((row) => ({ userId: row.send.userId, name: `${row.firstName} ${row.lastName}`.trim(), error: row.send.error })),
    };
  }

  /** The ZIP with every selected PIN: a POST, audited, and never cached. */
  @Post('export')
  @Permission('printers.manage')
  async export(
    @Body(new Validate(selectionSchema)) selection: Selection,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
    @Res() reply: Reply,
  ) {
    const rows = await this.selected(session.orgId, selection);
    // Inactive people are not loaded into the printers.
    const active = rows.filter((row) => row.status === 'active');
    if (!active.length) throw bad('every_selected_inactive');
    const settings = await readSettings(this.db, session.orgId);
    const lines = [];
    for (const row of active) lines.push(hpRow(await loadPerson(this.db, this.secrets, row), settings.permissionSet));
    const unsafe = risky(lines);
    if (unsafe.length) throw bad('unsafe_values', { records: unsafe.slice(0, 10).map((line) => line.emailaddress) });
    const content = await zip(hpCsv(lines));
    const ids = active.map((row) => row.id);
    await this.db.update(printerUsers).set({ lastExportedAt: new Date() }).where(inArray(printerUsers.id, ids));
    await this.record(session, requestId, 'printer.users.exported', 'export', { userIds: ids, skippedInactive: rows.length - active.length });
    reply
      .header('content-type', 'application/zip')
      .header('content-disposition', `attachment; filename="${zipName(new Date())}"`)
      .header('cache-control', 'no-store')
      .header('x-skipped-inactive', String(rows.length - active.length))
      .send(content);
  }

  @Get('trash')
  @Permission('printers.manage')
  async trash(@Session() session: CurrentSession): Promise<TrashRow[]> {
    const rows = await this.db
      .select()
      .from(printerUsers)
      .where(and(eq(printerUsers.orgId, session.orgId), isNotNull(printerUsers.deletedAt)))
      .orderBy(desc(printerUsers.deletedAt));
    return rows.map((row) => ({
      id: row.id, name: `${row.firstName} ${row.lastName}`.trim(), email: row.email,
      deletedAt: row.deletedAt!.toISOString(), deletedBy: row.deletedBy ?? '',
    }));
  }

  @Post('trash/:id/restore')
  @Permission('printers.manage')
  async restore(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const rows = await this.db
      .update(printerUsers)
      .set({ deletedAt: null, deletedBy: null, version: sql`${printerUsers.version} + 1` })
      .where(and(eq(printerUsers.id, id), eq(printerUsers.orgId, session.orgId), isNotNull(printerUsers.deletedAt)))
      .returning({ id: printerUsers.id })
      // Someone else may have received the email, username or PIN meanwhile.
      .catch(explain);
    if (!rows.length) throw notFound();
    await this.record(session, requestId, 'printer.user.recovered', id);
    return { ok: true };
  }

  @Delete('trash/:id')
  @Permission('printers.manage')
  async purge(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await this.db.transaction(async (tx) => {
      const rows = await tx
        .delete(printerUsers)
        .where(and(eq(printerUsers.id, id), eq(printerUsers.orgId, session.orgId), isNotNull(printerUsers.deletedAt)))
        .returning({ id: printerUsers.id });
      if (!rows.length) throw notFound();
      await this.secrets.remove(session.orgId, pinName(id), tx);
    });
    await this.record(session, requestId, 'printer.user.purged', id);
    return { ok: true };
  }

  private shown(user: typeof printerUsers.$inferSelect, department: string): PrinterUser {
    return {
      id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, departmentId: user.departmentId, department,
      domain: user.domain, username: user.username, status: user.status, notes: user.notes, version: user.version,
      createdAt: user.createdAt.toISOString(), updatedAt: user.updatedAt.toISOString(), updatedBy: user.updatedBy,
      lastEmailedAt: user.lastEmailedAt?.toISOString() ?? null, lastExportedAt: user.lastExportedAt?.toISOString() ?? null,
    };
  }

  private async find(orgId: string, id: string) {
    const [row] = await this.db.select({ id: printerUsers.id }).from(printerUsers).where(and(eq(printerUsers.id, id), current(orgId)));
    if (!row) throw notFound();
  }

  private async selected(orgId: string, selection: Selection) {
    const rows = await this.db
      .select({ user: printerUsers })
      .from(printerUsers)
      .innerJoin(departments, eq(departments.id, printerUsers.departmentId))
      .where('ids' in selection ? and(current(orgId), inArray(printerUsers.id, selection.ids)) : matching(orgId, selection.filters))
      .orderBy(...byName);
    if (!rows.length) throw bad('nothing_selected');
    return rows.map((row) => row.user);
  }

  private async checkDepartment(orgId: string, id: string) {
    const [row] = await this.db.select({ id: departments.id }).from(departments).where(and(eq(departments.id, id), eq(departments.orgId, orgId)));
    if (!row) throw bad('unknown_department');
  }

  private async freeUsername(tx: Tx, orgId: string, domain: string, base: string) {
    const taken = new Set(
      (await tx.select({ username: printerUsers.username }).from(printerUsers).where(and(current(orgId), sameDomain(domain))))
        .map((row) => row.username.toLowerCase()),
    );
    let candidate = base;
    for (let counter = 2; taken.has(candidate); counter += 1) candidate = `${base}${counter}`;
    return candidate;
  }

  private async trashRecords(session: CurrentSession, ids: string[], requestId: string) {
    const rows = await this.db
      .update(printerUsers)
      .set({ deletedAt: new Date(), deletedBy: session.email, version: sql`${printerUsers.version} + 1` })
      .where(and(current(session.orgId), inArray(printerUsers.id, ids)))
      .returning({ id: printerUsers.id });
    for (const row of rows) await this.record(session, requestId, 'printer.user.deleted', row.id);
    return rows.length;
  }

  /** A send that never finished (the service stopped) must not block the person forever. */
  private async expireStale(orgId: string) {
    await this.db
      .update(sends)
      .set({ status: 'failed', error: 'Interrupted: check whether it arrived before sending again' })
      .where(and(
        eq(sends.orgId, orgId),
        or(
          and(eq(sends.status, 'sending'), lt(sends.startedAt, sql`now() - interval '10 minutes'`)),
          and(eq(sends.status, 'queued'), lt(sends.createdAt, sql`now() - interval '1 day'`)),
        ),
      ));
  }

  private async queue(session: CurrentSession, userIds: string[], requestId: string): Promise<SendResult> {
    await this.expireStale(session.orgId);
    const active = await this.db
      .select({ id: printerUsers.id })
      .from(printerUsers)
      .where(and(current(session.orgId), inArray(printerUsers.id, userIds), eq(printerUsers.status, 'active')));
    const batchId = randomUUID();
    const queued = active.length
      ? await this.db
        .insert(sends)
        .values(active.map((row) => ({ orgId: session.orgId, batchId, userId: row.id, status: 'queued' as const, requestedBy: session.email })))
        .onConflictDoNothing()
        .returning({ id: sends.id })
      : [];
    if (queued.length) await this.jobs.send(MODULE_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { batchId }, requestId });
    await this.record(session, requestId, 'printer.pins.queued', batchId, { queued: queued.length });
    return { batchId, queued: queued.length, inProgress: active.length - queued.length, inactive: userIds.length - active.length };
  }

  private record(session: CurrentSession, requestId: string, action: string, target: string, detail?: Record<string, unknown>) {
    return audit(this.db, { orgId: session.orgId, actor: session.email, action, target, detail, requestId });
  }
}

@Controller('api/printers')
@RequiresModule(manifest.id)
class SetupController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get('departments')
  @Permission('printers.manage')
  list(@Session() session: CurrentSession): Promise<Department[]> {
    return this.db
      .select({ id: departments.id, name: departments.name, users: sql<number>`count(${printerUsers.id})::int` })
      .from(departments)
      .leftJoin(printerUsers, and(eq(printerUsers.departmentId, departments.id), isNull(printerUsers.deletedAt)))
      .where(eq(departments.orgId, session.orgId))
      .groupBy(departments.id)
      .orderBy(asc(sql`lower(${departments.name})`));
  }

  @Post('departments')
  @Permission('printers.manage')
  async add(@Body(new Validate(departmentSchema)) input: { name: string }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [created] = await this.db.insert(departments).values({ ...input, orgId: session.orgId }).returning({ id: departments.id }).catch(explain);
    await this.record(session, requestId, 'printer.department.created', input.name);
    return created;
  }

  @Put('departments/:id')
  @Permission('printers.manage')
  async rename(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(departmentSchema)) input: { name: string },
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const rows = await this.db.update(departments).set(input).where(and(eq(departments.id, id), eq(departments.orgId, session.orgId)))
      .returning({ id: departments.id }).catch(explain);
    if (!rows.length) throw notFound();
    await this.record(session, requestId, 'printer.department.renamed', input.name);
    return { ok: true };
  }

  @Delete('departments/:id')
  @Permission('printers.manage')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    // Refused while anyone, even in the trash, belongs to it.
    const rows = await this.db.delete(departments).where(and(eq(departments.id, id), eq(departments.orgId, session.orgId)))
      .returning({ name: departments.name }).catch(explain);
    if (!rows.length) throw notFound();
    await this.record(session, requestId, 'printer.department.deleted', rows[0]!.name);
    return { ok: true };
  }

  @Get('settings')
  @Permission('printers.manage')
  settings(@Session() session: CurrentSession): Promise<Settings> {
    return readSettings(this.db, session.orgId);
  }

  @Put('settings')
  @Permission('printers.manage')
  async saveSettings(@Body(new Validate(settingsSchema)) input: Settings, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await writeSetting(this.db, session.orgId, SETTINGS_KEY, input);
    await this.record(session, requestId, 'printer.settings.saved', 'settings', { ...input });
    return { ok: true };
  }

  /** Only the published template is ever emailed; the draft is for preparing the next one. */
  @Get('template')
  @Permission('printers.manage')
  async template(@Session() session: CurrentSession) {
    const published = await readTemplate(this.db, session.orgId);
    return { published, draft: (await readSetting<Template>(this.db, session.orgId, DRAFT_KEY)) ?? published };
  }

  @Put('template/draft')
  @Permission('printers.manage')
  async saveDraft(@Body(new Validate(templateSchema)) input: Template, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await writeSetting(this.db, session.orgId, DRAFT_KEY, input);
    await this.record(session, requestId, 'printer.template.draft_saved', 'template');
    return { ok: true };
  }

  @Post('template/publish')
  @Permission('printers.manage')
  async publish(@Body(new Validate(templateSchema)) input: Template, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await writeSetting(this.db, session.orgId, TEMPLATE_KEY, input);
    await writeSetting(this.db, session.orgId, DRAFT_KEY, input);
    await this.record(session, requestId, 'printer.template.published', 'template');
    return { ok: true };
  }

  /** With an invented person, so no record or PIN is read. */
  @Post('template/preview')
  @Permission('printers.manage')
  preview(@Body(new Validate(templateSchema)) input: Template): Template {
    return render(input, {
      firstName: 'Alex', lastName: 'Example', email: 'alex@example.com', department: 'Accounting',
      domain: 'example.com', username: 'alexexample', pin: MASKED_PIN,
    });
  }

  private record(session: CurrentSession, requestId: string, action: string, target: string, detail?: Record<string, unknown>) {
    return audit(this.db, { orgId: session.orgId, actor: session.email, action, target, detail, requestId });
  }
}

@Module({ controllers: [PeopleController, SetupController] })
export class PrinterPinsModule {}
