import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import type { Jobs } from '@platform/jobs';
import { and, count, eq, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { askTechnical } from './ask-technical.js';
import { manifest } from './manifest.js';
import { isHeading } from './sheet.js';
import { deviceFields, devices, templates } from './schema.js';
import { readSettings } from './store.js';
import { blankTemplate, type Definition, definitionSchema, factoryTemplates, type FieldInput, fieldSchema, ICON_NAMES, needsApproval, partsChanged, problemOf, type TemplatesAnswer } from './templates.js';

type Row = typeof templates.$inferSelect;
type Tx = Pick<Db, 'select' | 'insert' | 'update' | 'delete'>;

const newSchema = z.object({ name: z.string().trim().min(1).max(100), icon: z.enum(ICON_NAMES) });
const saveSchema = z.object({ version: z.number().int().min(1), definition: definitionSchema });
const decisionSchema = z.object({ version: z.number().int().min(1), approve: z.boolean() });
const archiveSchema = z.object({ archived: z.boolean() });

const notFound = () => new NotFoundException({ error: 'not_found' });
export const definitionOf = (row: Row): Definition => ({
  name: row.name, icon: row.icon, kind: row.kind, inReport: row.inReport, systems: row.systems, otherSystems: row.otherSystems, mdrEither: row.mdrEither, whenKnown: row.whenKnown, fields: row.fields, tools: row.tools, norms: row.norms,
});

/** The templates of a company and the data it made for itself. */
@Controller('api/inventory/templates')
@RequiresModule(manifest.id)
export class TemplatesController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(JOBS) private readonly jobs: Jobs) {}

  @Get()
  @Permission('inventory.read')
  async list(@Session() session: CurrentSession): Promise<TemplatesAnswer> {
    const { orgId } = session;
    const [rows, own, used] = await Promise.all([
      this.db.select().from(templates).where(eq(templates.orgId, orgId)).orderBy(sql`lower(${templates.name})`),
      this.db.select().from(deviceFields).where(eq(deviceFields.orgId, orgId)).orderBy(sql`lower(${deviceFields.name})`),
      this.db.select({ id: devices.templateId, count: count() }).from(devices).where(eq(devices.orgId, orgId)).groupBy(devices.templateId),
    ]);
    const inUse = new Map(used.map((row) => [row.id, row.count]));
    const carrying = rows.flatMap((row) => [definitionOf(row), ...(row.pending ? [row.pending.definition] : [])]);
    return {
      templates: rows.map((row) => ({
        ...definitionOf(row), id: row.id, archived: row.archived, inUse: inUse.get(row.id) ?? 0, version: row.version, updatedBy: row.updatedBy, updatedAt: row.updatedAt.toISOString(),
        pending: row.pending ? { ...row.pending, parts: partsChanged(definitionOf(row), row.pending.definition) } : null,
      })),
      fields: own.map((row) => ({ id: row.id, name: row.name, type: row.type, options: row.options, personal: row.personal, inUse: carrying.filter((definition) => definition.fields.some((entry) => entry.field === row.id)).length })),
    };
  }

  /** The templates a company starts with, asking of each kind of device what its settings ask today. One it already has, by name, is left as it is. */
  @Post('factory')
  @HttpCode(200)
  @Permission('inventory.templates.manage')
  async factory(@Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ created: number }> {
    const { orgId, email } = session;
    return this.db.transaction(async (tx) => {
      const { expectations } = await readSettings(tx, orgId);
      const rows = await tx.insert(templates).values(factoryTemplates(expectations).map((definition) => ({ orgId, ...definition, updatedBy: email }))).onConflictDoNothing().returning({ id: templates.id });
      if (rows.length) await audit(tx, { orgId, actor: email, action: 'inventory.templates.created', detail: { templates: rows.length }, requestId });
      return { created: rows.length };
    });
  }

  @Post()
  @Permission('inventory.templates.manage')
  async create(@Body(new Validate(newSchema)) input: z.infer<typeof newSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ id: string }> {
    const { orgId, email } = session;
    return this.db.transaction(async (tx) => {
      const [row] = await tx.insert(templates).values({ orgId, ...blankTemplate(input.name, input.icon), updatedBy: email }).onConflictDoNothing().returning({ id: templates.id });
      if (!row) throw new ConflictException({ error: 'template_name_in_use' });
      await audit(tx, { orgId, actor: email, action: 'inventory.template.created', target: row.id, detail: { name: input.name }, requestId });
      return row;
    });
  }

  /** Saves the template, or leaves the change waiting for someone else's yes when it has to comply with SOX. */
  @Put(':id')
  @Permission('inventory.templates.manage')
  async save(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(saveSchema)) input: z.infer<typeof saveSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ waiting: boolean }> {
    const { orgId, email } = session;
    const saved = await this.db.transaction(async (tx) => {
      const row = await this.locked(tx, orgId, id, input.version);
      await this.check(tx, orgId, id, input.definition);
      const parts = partsChanged(definitionOf(row), input.definition);
      // Saving it as it is takes back a change that was waiting.
      if (!parts.length && !row.pending) return { waiting: false };
      const waiting = parts.length > 0 && needsApproval(definitionOf(row), input.definition);
      await tx.update(templates).set({
        ...(waiting ? { pending: { by: email, at: new Date().toISOString(), definition: input.definition } } : { ...input.definition, pending: null, updatedBy: email, updatedAt: new Date() }), version: row.version + 1,
      }).where(and(eq(templates.id, id), eq(templates.orgId, orgId)));
      await audit(tx, { orgId, actor: email, action: waiting ? 'inventory.template.proposed' : parts.length ? 'inventory.template.changed' : 'inventory.template.withdrawn', target: id, detail: { parts }, requestId });
      return { waiting };
    });
    if (!saved.waiting) await askTechnical(this.jobs, orgId, requestId);
    return saved;
  }

  /** Who asked for a change never approves it. */
  @Post(':id/decision')
  @HttpCode(200)
  @Permission('inventory.templates.approve')
  async decide(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(decisionSchema)) input: z.infer<typeof decisionSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const { orgId, email } = session;
    await this.db.transaction(async (tx) => {
      const row = await this.locked(tx, orgId, id, input.version);
      if (!row.pending) throw new ConflictException({ error: 'template_nothing_pending' });
      const { by, definition } = row.pending;
      if (input.approve && by === email) throw new ForbiddenException({ error: 'own_request' });
      // What it uses may have gone while it waited.
      if (input.approve) await this.check(tx, orgId, id, definition);
      const parts = partsChanged(definitionOf(row), definition);
      await tx.update(templates).set({ ...(input.approve ? { ...definition, updatedBy: by, updatedAt: new Date() } : {}), pending: null, version: row.version + 1 }).where(and(eq(templates.id, id), eq(templates.orgId, orgId)));
      await audit(tx, { orgId, actor: email, action: input.approve ? 'inventory.template.approved' : 'inventory.template.rejected', target: id, detail: { parts, askedBy: by }, requestId });
    });
    if (input.approve) await askTechnical(this.jobs, orgId, requestId);
    return { ok: true };
  }

  /** An archived template is not offered for new devices; the ones that use it keep it. */
  @Post(':id/archive')
  @HttpCode(200)
  @Permission('inventory.templates.manage')
  async archive(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(archiveSchema)) input: { archived: boolean }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const { orgId, email } = session;
    await this.db.transaction(async (tx) => {
      const [row] = await tx.update(templates).set({ archived: input.archived, updatedBy: email, updatedAt: new Date() }).where(and(eq(templates.id, id), eq(templates.orgId, orgId))).returning({ id: templates.id });
      if (!row) throw notFound();
      await audit(tx, { orgId, actor: email, action: input.archived ? 'inventory.template.archived' : 'inventory.template.restored', target: id, requestId });
    });
    return { ok: true };
  }

  /** Only one that no device ever used: the others are archived. */
  @Delete(':id')
  @HttpCode(200)
  @Permission('inventory.templates.manage')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const { orgId, email } = session;
    await this.db.transaction(async (tx) => {
      const [row] = await tx.select().from(templates).where(and(eq(templates.id, id), eq(templates.orgId, orgId))).for('update');
      if (!row) throw notFound();
      const [used] = await tx.select({ id: devices.id }).from(devices).where(and(eq(devices.templateId, id), eq(devices.orgId, orgId))).limit(1);
      if (used) throw new ConflictException({ error: 'template_in_use' });
      await tx.delete(templates).where(and(eq(templates.id, id), eq(templates.orgId, orgId)));
      await audit(tx, { orgId, actor: email, action: 'inventory.template.deleted', target: id, detail: { name: row.name }, requestId });
    });
    return { ok: true };
  }

  @Post('fields')
  @Permission('inventory.templates.manage')
  async addField(@Body(new Validate(fieldSchema)) input: FieldInput, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ id: string }> {
    const { orgId, email } = session;
    if (isHeading(input.name)) throw new ConflictException({ error: 'field_name_in_use' });
    return this.db.transaction(async (tx) => {
      const [row] = await tx.insert(deviceFields).values({ orgId, ...input, createdBy: email }).onConflictDoNothing().returning({ id: deviceFields.id });
      if (!row) throw new ConflictException({ error: 'field_name_in_use' });
      await audit(tx, { orgId, actor: email, action: 'inventory.field.created', target: row.id, detail: { name: input.name, type: input.type, personal: input.personal }, requestId });
      return row;
    });
  }

  /** Only one no template carries, or waits to carry, and no device has written. */
  @Delete('fields/:id')
  @HttpCode(200)
  @Permission('inventory.templates.manage')
  async removeField(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const { orgId, email } = session;
    await this.db.transaction(async (tx) => {
      const [row] = await tx.select().from(deviceFields).where(and(eq(deviceFields.id, id), eq(deviceFields.orgId, orgId))).for('update');
      if (!row) throw notFound();
      const rows = await tx.select().from(templates).where(eq(templates.orgId, orgId));
      if (rows.some((entry) => [...entry.fields, ...(entry.pending?.definition.fields ?? [])].some((carried) => carried.field === id))) throw new ConflictException({ error: 'field_in_use' });
      const [written] = await tx.select({ id: devices.id }).from(devices).where(and(eq(devices.orgId, orgId), sql`${devices.values} ? ${id}`)).limit(1);
      if (written) throw new ConflictException({ error: 'field_in_use' });
      await tx.delete(deviceFields).where(and(eq(deviceFields.id, id), eq(deviceFields.orgId, orgId)));
      await audit(tx, { orgId, actor: email, action: 'inventory.field.deleted', target: id, detail: { name: row.name }, requestId });
    });
    return { ok: true };
  }

  private async locked(tx: Tx, orgId: string, id: string, version: number): Promise<Row> {
    const [row] = await tx.select().from(templates).where(and(eq(templates.id, id), eq(templates.orgId, orgId))).for('update');
    if (!row) throw notFound();
    if (row.version !== version) throw new ConflictException({ error: 'changed_since' });
    return row;
  }

  private async check(tx: Tx, orgId: string, id: string, definition: Definition): Promise<void> {
    // Held until the save ends, so that none of them is deleted meanwhile.
    const own = await tx.select({ id: deviceFields.id }).from(deviceFields).where(eq(deviceFields.orgId, orgId)).for('share');
    const problem = problemOf(definition, new Set(own.map((row) => row.id)));
    if (problem) throw new BadRequestException(problem);
    const [same] = await tx.select({ id: templates.id }).from(templates).where(and(eq(templates.orgId, orgId), ne(templates.id, id), sql`lower(${templates.name}) = lower(${definition.name})`));
    if (same) throw new ConflictException({ error: 'template_name_in_use' });
  }
}
