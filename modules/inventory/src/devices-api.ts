import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { audit, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, asc, desc, eq, inArray, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { manifest } from './manifest.js';
import { PAGE_SIZE, type SourceKey } from './model.js';
import { normalizeName } from './normalize.js';
import {
  type Change, changesOf, type DeviceDetail, type DeviceInput, type DevicePage, deviceSchema, type DeviceState, type DeviceView, isOut, linkSchema, ORIGIN_KEY, type Origin, ORIGINS, STATES,
} from './register.js';
import { carryNotes, moveDevice } from './register-store.js';
import { deviceEvents, devicePapers, devices, templates } from './schema.js';
import { currentRecords, readOrigin, zoneOf } from './store.js';
import { todayIn, warrantyEnds, warrantyState } from './warranty.js';

type Row = typeof devices.$inferSelect;
type Tx = Pick<Db, 'select' | 'insert' | 'update' | 'execute'>;

const MAX_AT_ONCE = 500;
const version = z.number().int().min(1);
const createSchema = z.object({ devices: z.array(deviceSchema).min(1).max(MAX_AT_ONCE), disposalLink: linkSchema.optional() });
const editSchema = z.object({ version, device: deviceSchema, disposalLink: linkSchema.optional() });
const changeSchema = z.object({
  devices: z.array(z.object({ id: z.uuid(), version })).min(1).max(MAX_AT_ONCE),
  state: z.enum(STATES).optional(),
  place: deviceSchema.shape.place.optional(),
  disposalLink: linkSchema.optional(),
}).refine((value) => value.state || value.place, 'nothing_to_change');
const originSchema = z.object({ origin: z.enum(ORIGINS) });

const inputOf = (row: Row): DeviceInput => ({
  name: row.name, template: row.templateId, tag: row.tag, serial: row.serial, maker: row.maker, model: row.model, state: row.state, place: row.place, owner: row.owner, category: row.category,
  boughtOn: row.boughtOn, warrantyYears: row.warrantyYears, noticeDays: row.noticeDays, ips: row.ips, note: row.note,
});
const columnsOf = ({ template, ...rest }: DeviceInput) => ({ ...rest, templateId: template, key: normalizeName(rest.name) });
const viewOf = (row: Row, today: string, seenBy: Map<string, SourceKey[]>): DeviceView => {
  const out = isOut(row.state);
  const ends = warrantyEnds(row.boughtOn, row.warrantyYears);
  return {
    ...inputOf(row), id: row.id, key: row.key, out, warrantyEnds: ends, warranty: out ? 'none' : warrantyState(ends, row.noticeDays, today),
    stillIn: out ? seenBy.get(row.key) ?? [] : [], version: row.version, updatedBy: row.updatedBy, updatedAt: row.updatedAt.toISOString(),
  };
};

const taken = (error: 'name_in_use' | 'tag_in_use', names: string[]) => new ConflictException({ error, devices: names });
/** Names or tags that appear twice in what was sent. */
const twice = (list: DeviceInput[], keyOf: (device: DeviceInput) => string) => {
  const seen = new Set<string>();
  return list.filter((device) => { const key = keyOf(device); const repeated = key !== '' && seen.has(key); seen.add(key); return repeated; }).map((device) => device.name);
};

/** Two people saving the same name or tag at the same moment: the database decides, and the second is told. */
async function orTaken<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    const cause = (error as { cause?: { code?: string; constraint?: string } }).cause;
    if (cause?.code === '23505' && cause.constraint === 'inventory_devices_key') throw taken('name_in_use', []);
    if (cause?.code === '23505' && cause.constraint === 'inventory_devices_tag') throw taken('tag_in_use', []);
    throw error;
  }
}

/** The devices kept here. Any of them can be read and prepared before the list starts to come from this register. */
@Controller('api/inventory')
@RequiresModule(manifest.id)
export class DevicesController {
  constructor(@Inject(DB) private readonly db: Db) {}

  private async context(orgId: string) {
    const [zone, sources] = await Promise.all([zoneOf(this.db, orgId), currentRecords(this.db, orgId)]);
    const seenBy = new Map<string, SourceKey[]>();
    for (const { source, records } of sources) {
      if (source === 'locationLogic') continue;
      for (const record of records) if (record.name) seenBy.set(record.name, [...(seenBy.get(record.name) ?? []), source]);
    }
    return { today: todayIn(zone), seenBy };
  }

  /** Sent for disposal needs its proof, whoever asks and from wherever. */
  private async disposal(tx: Tx, session: CurrentSession, rows: { id: string; name: string; from: DeviceState | null; to: DeviceState }[], link: string | undefined): Promise<Set<string>> {
    const sent = rows.filter((row) => row.to === 'disposal' && (link || row.from !== 'disposal'));
    if (!sent.length) return new Set();
    if (!link) throw new BadRequestException({ error: 'disposal_document_required', devices: sent.map((row) => row.name) });
    await tx.insert(devicePapers).values(sent.map((row) => ({ orgId: session.orgId, deviceId: row.id, kind: 'disposal' as const, url: link, createdBy: session.email })));
    return new Set(sent.map((row) => row.id));
  }

  /** Only a template of this company, and not an archived one. Held until the save ends, so that nobody deletes it meanwhile. */
  private async refuseTemplates(tx: Tx, orgId: string, list: DeviceInput[]): Promise<void> {
    const ids = [...new Set(list.map((device) => device.template))];
    const usable = new Set((await tx.select({ id: templates.id }).from(templates).where(and(eq(templates.orgId, orgId), eq(templates.archived, false), inArray(templates.id, ids))).for('share')).map((row) => row.id));
    const wrong = list.filter((device) => !usable.has(device.template)).map((device) => device.name);
    if (wrong.length) throw new BadRequestException({ error: 'template_invalid', devices: wrong });
  }

  private async refuseTaken(tx: Tx, orgId: string, list: DeviceInput[], except?: string): Promise<void> {
    const keys = list.map((device) => normalizeName(device.name));
    const tags = list.flatMap((device) => (device.tag ? [device.tag.toLowerCase()] : []));
    const lowered = sql<string>`lower(${devices.tag})`;
    const same = and(eq(devices.orgId, orgId), except ? ne(devices.id, except) : undefined, or(inArray(devices.key, keys), tags.length ? inArray(lowered, tags) : undefined));
    const found = await tx.select({ key: devices.key, tag: lowered }).from(devices).where(same);
    const usedKeys = new Set(found.map((row) => row.key));
    const names = list.filter((device) => usedKeys.has(normalizeName(device.name))).map((device) => device.name);
    if (names.length) throw taken('name_in_use', names);
    const usedTags = new Set(found.map((row) => row.tag));
    const tagged = list.filter((device) => device.tag && usedTags.has(device.tag.toLowerCase())).map((device) => device.name);
    if (tagged.length) throw taken('tag_in_use', tagged);
  }

  @Get('origin')
  @Permission('inventory.read')
  async origin(@Session() session: CurrentSession): Promise<{ origin: Origin }> {
    return { origin: await readOrigin(this.db, session.orgId) };
  }

  /** Whether the list of devices is worked out from the systems or is the one kept here. It can be turned back at any time. */
  @Put('origin')
  @Permission('inventory.manage')
  async setOrigin(@Body(new Validate(originSchema)) input: { origin: Origin }, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ origin: Origin }> {
    const orgId = session.orgId;
    await this.db.transaction(async (tx) => {
      if (input.origin === await readOrigin(tx, orgId)) return;
      let notesCarried = 0;
      if (input.origin === 'register') {
        const [any] = await tx.select({ id: devices.id }).from(devices).where(eq(devices.orgId, orgId)).limit(1);
        if (!any) throw new BadRequestException({ error: 'register_empty' });
        notesCarried = await carryNotes(tx, orgId);
      }
      await writeSetting(tx, orgId, ORIGIN_KEY, input.origin);
      await audit(tx, { orgId, actor: session.email, action: 'inventory.origin.changed', target: ORIGIN_KEY, detail: { origin: input.origin, notesCarried }, requestId });
    });
    return input;
  }

  @Get('devices')
  @Permission('inventory.read')
  async list(@Session() session: CurrentSession, @Query('q') q?: string, @Query('state') state?: string, @Query('template') template?: string, @Query('view') view?: string, @Query('page') pageText?: string): Promise<DevicePage> {
    const [rows, { today, seenBy }] = await Promise.all([this.db.select().from(devices).where(eq(devices.orgId, session.orgId)).orderBy(asc(devices.name)), this.context(session.orgId)]);
    const needle = (q ?? '').trim().toLowerCase();
    const found = rows.filter((row) => (!state || row.state === state) && (!template || row.templateId === template) && (!view || isOut(row.state) === (view === 'out'))
      && (!needle || [row.name, row.tag, row.serial, row.maker, row.model, row.place, row.owner, ...row.ips].some((value) => value.toLowerCase().includes(needle))));
    const page = Math.max(1, Math.floor(Number(pageText)) || 1);
    return {
      items: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((row) => viewOf(row, today, seenBy)), total: found.length, page, pageSize: PAGE_SIZE,
      byState: Object.fromEntries(STATES.map((name) => [name, rows.filter((row) => row.state === name).length])) as Record<DeviceState, number>,
    };
  }

  @Get('devices/:id')
  @Permission('inventory.read')
  async detail(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<DeviceDetail> {
    const orgId = session.orgId;
    const [row] = await this.db.select().from(devices).where(and(eq(devices.id, id), eq(devices.orgId, orgId)));
    if (!row) throw new NotFoundException({ error: 'not_found' });
    const [{ today, seenBy }, papers, events] = await Promise.all([
      this.context(orgId),
      this.db.select().from(devicePapers).where(and(eq(devicePapers.deviceId, id), eq(devicePapers.orgId, orgId))).orderBy(desc(devicePapers.createdAt)),
      this.db.select().from(deviceEvents).where(and(eq(deviceEvents.deviceId, id), eq(deviceEvents.orgId, orgId))).orderBy(desc(deviceEvents.at)),
    ]);
    return {
      device: viewOf(row, today, seenBy),
      disposal: papers.map((paper) => ({ url: paper.url, by: paper.createdBy, at: paper.createdAt.toISOString() })),
      history: events.map((event) => ({ at: event.at.toISOString(), by: event.actor, action: event.action, changes: event.changes, requestId: event.requestId })),
    };
  }

  /** One device or many: all of them, or none and which ones are in the way. */
  @Post('devices')
  @Permission('inventory.devices.write')
  async create(@Body(new Validate(createSchema)) input: z.infer<typeof createSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ ids: string[] }> {
    const { orgId, email } = session;
    const names = twice(input.devices, (device) => normalizeName(device.name));
    if (names.length) throw taken('name_in_use', names);
    const tags = twice(input.devices, (device) => device.tag.toLowerCase());
    if (tags.length) throw taken('tag_in_use', tags);
    const ids = await orTaken(this.db.transaction(async (tx) => {
      await this.refuseTemplates(tx, orgId, input.devices);
      await this.refuseTaken(tx, orgId, input.devices);
      const rows = await tx.insert(devices).values(input.devices.map((device) => ({ orgId, ...columnsOf(device), createdBy: email, updatedBy: email }))).returning({ id: devices.id, name: devices.name, state: devices.state });
      await this.disposal(tx, session, rows.map((row) => ({ id: row.id, name: row.name, from: null, to: row.state })), input.disposalLink);
      await tx.insert(deviceEvents).values(rows.map((row) => ({ orgId, deviceId: row.id, actor: email, action: 'created' as const, changes: [], requestId })));
      await audit(tx, { orgId, actor: email, action: 'inventory.device.created', ...(rows.length === 1 ? { target: rows[0]!.id } : {}), detail: { devices: rows.length }, requestId });
      return rows.map((row) => row.id);
    }));
    return { ids };
  }

  @Put('devices/:id')
  @Permission('inventory.devices.write')
  async edit(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(editSchema)) input: z.infer<typeof editSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<DeviceDetail> {
    await orTaken(this.db.transaction(async (tx) => {
      const [row] = await this.locked(tx, session.orgId, [{ id, version: input.version }]);
      if (input.device.template !== row!.templateId) await this.refuseTemplates(tx, session.orgId, [input.device]);
      await this.refuseTaken(tx, session.orgId, [input.device], id);
      await this.save(tx, session, [{ row: row!, next: input.device }], input.disposalLink, requestId);
    }));
    return this.detail(id, session);
  }

  /** The state or the place of the devices ticked: all of them, or none when someone changed one of them meanwhile. */
  @Post('devices/change')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async change(@Body(new Validate(changeSchema)) input: z.infer<typeof changeSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ changed: number }> {
    return this.db.transaction(async (tx) => {
      const rows = await this.locked(tx, session.orgId, input.devices);
      return this.save(tx, session, rows.map((row) => ({ row, next: { ...inputOf(row), state: input.state ?? row.state, place: input.place ?? row.place } })), input.disposalLink, requestId);
    });
  }

  /** The rows as they are, held until the save ends, or refused when one is not the version the person was looking at. */
  private async locked(tx: Tx, orgId: string, wanted: { id: string; version: number }[]): Promise<Row[]> {
    const versions = new Map(wanted.map((entry) => [entry.id, entry.version]));
    const rows = await tx.select().from(devices).where(and(eq(devices.orgId, orgId), inArray(devices.id, [...versions.keys()]))).orderBy(asc(devices.id)).for('update');
    if (rows.length !== versions.size) throw new NotFoundException({ error: 'not_found' });
    const changed = rows.filter((row) => row.version !== versions.get(row.id));
    if (changed.length) throw new ConflictException({ error: 'changed_since', devices: changed.map((row) => row.name) });
    return rows;
  }

  private async save(tx: Tx, session: CurrentSession, list: { row: Row; next: DeviceInput }[], link: string | undefined, requestId: string): Promise<{ changed: number }> {
    const { orgId, email } = session;
    const proved = await this.disposal(tx, session, list.map(({ row, next }) => ({ id: row.id, name: row.name, from: row.state, to: next.state })), link);
    const inUse = (await readOrigin(tx, orgId)) === 'register';
    let changed = 0;
    for (const { row, next } of list) {
      const changes: Change[] = [...changesOf(inputOf(row), next), ...(proved.has(row.id) ? [{ field: 'disposalLink' as const, from: null, to: link }] : [])];
      if (!changes.length) continue;
      const columns = columnsOf(next);
      const { key } = columns;
      await tx.update(devices).set({ ...columns, version: row.version + 1, updatedBy: email, updatedAt: new Date() }).where(and(eq(devices.id, row.id), eq(devices.orgId, orgId)));
      // While the list still comes from the systems, notes and findings go by the name they report, not by the one written here.
      const moved = inUse && key !== row.key ? await moveDevice(tx, orgId, row.key, key, next.name) : null;
      await tx.insert(deviceEvents).values({ orgId, deviceId: row.id, actor: email, action: 'edited', changes, requestId });
      await audit(tx, { orgId, actor: email, action: 'inventory.device.changed', target: row.id, detail: { fields: changes.map((change) => change.field), ...(moved ? { moved } : {}) }, requestId });
      changed += 1;
    }
    return { changed };
  }
}
