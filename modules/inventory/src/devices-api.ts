import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { audit, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, asc, desc, eq, inArray, ne, or, type SQL, sql } from 'drizzle-orm';
import { z } from 'zod';
import { chooseOs } from './consolidate.js';
import { givenBy, isPersonal, type ListName, LISTS, mergeValues, type Records, wrongValues } from './known.js';
import { manifest } from './manifest.js';
import { PAGE_SIZE, type SourceKey } from './model.js';
import { normalizeName } from './normalize.js';
import {
  type Change, changesOf, type DeviceDetail, type DeviceInput, type DevicePage, deviceSchema, type DeviceState, type DeviceView, type Done, freesPerson, isOut, type Kept, linkSchema, type Lists, type Look, type Near, ORIGIN_KEY, type Origin,
  ORIGINS, type Person, STATES, undoing,
} from './register.js';
import { heldFile } from './papers-api.js';
import { carryNotes, moveDevice } from './register-store.js';
import { deviceEvents, deviceFields, deviceFiles, devicePapers, devices, listValues, people, templates } from './schema.js';
import { currentRecords, readOrigin, zoneOf } from './store.js';
import { type Definition, type FieldInput, judge } from './templates.js';
import { definitionOf } from './templates-api.js';
import { todayIn, warrantyEnds, warrantyState } from './warranty.js';

type Row = typeof devices.$inferSelect;
type Tx = Pick<Db, 'select' | 'insert' | 'update' | 'execute'>;

const MAX_AT_ONCE = 500;
const version = z.number().int().min(1);
/** What proves a disposal: an address, or a file uploaded just before. */
const proof = { disposalLink: linkSchema.optional(), disposalFile: z.object({ fileId: z.uuid(), name: z.string().trim().min(1).max(255) }).optional() };
type Proof = { url: string } | { fileId: string; name: string };
const proofOf = (input: { disposalLink?: string; disposalFile?: { fileId: string; name: string } }): Proof | undefined => input.disposalFile ?? (input.disposalLink ? { url: input.disposalLink } : undefined);
const createSchema = z.object({
  /** Each with its own disposal document, or the one of all of them. */
  devices: z.array(deviceSchema.extend(proof)).min(1).max(MAX_AT_ONCE), ...proof,
});
const editSchema = z.object({ version, device: deviceSchema, ...proof });
const changeSchema = z.object({
  devices: z.array(z.object({ id: z.uuid(), version })).min(1).max(MAX_AT_ONCE),
  state: z.enum(STATES).optional(),
  place: deviceSchema.shape.place.optional(),
  ...proof,
}).refine((value) => value.state || value.place, 'nothing_to_change');
const lookSchema = z.object({ template: z.uuid(), names: z.array(deviceSchema.shape.name).min(1).max(MAX_AT_ONCE) });
const undoSchema = z.object({ undo: z.string().min(1).max(200), devices: z.array(z.object({ id: z.uuid(), version })).min(1).max(MAX_AT_ONCE) });
const originSchema = z.object({ origin: z.enum(ORIGINS) });

const inputOf = (row: Row): Kept => ({
  name: row.name, template: row.templateId, tag: row.tag, serial: row.serial, maker: row.maker, model: row.model, state: row.state, place: row.place, owner: row.owner, category: row.category,
  boughtOn: row.boughtOn, warrantyYears: row.warrantyYears, noticeDays: row.noticeDays, ips: row.ips, note: row.note, person: row.personId, partOf: row.partOf, values: row.values,
});
const columnsOf = ({ template, person, ...rest }: Kept) => ({ ...rest, templateId: template, personId: person, key: normalizeName(rest.name) });
/** What whoever asks may see of the people and the personal data. */
interface Eyes { people: Map<string, Person>; own: Map<string, FieldInput>; sees: boolean }
const mayShow = ({ own, sees }: Eyes, field: string) => sees || !isPersonal(field, own);
const viewOf = (row: Row, today: string, seenBy: Map<string, SourceKey[]>, eyes: Eyes): DeviceView => {
  const out = isOut(row.state);
  const ends = warrantyEnds(row.boughtOn, row.warrantyYears);
  return {
    ...inputOf(row), person: (row.personId && eyes.people.get(row.personId)) || null, values: Object.fromEntries(Object.entries(row.values).filter(([field]) => mayShow(eyes, field))), id: row.id, key: row.key, out, warrantyEnds: ends, warranty: out ? 'none' : warrantyState(ends, row.noticeDays, today),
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
    const known = new Map<string, Records>();
    for (const { source, records } of sources) {
      if (source === 'locationLogic') continue;
      for (const record of records) {
        if (!record.name) continue;
        seenBy.set(record.name, [...(seenBy.get(record.name) ?? []), source]);
        known.set(record.name, { ...known.get(record.name), [source]: record });
      }
    }
    return { today: todayIn(zone), seenBy, known, intuneLoaded: sources.some((entry) => entry.source === 'intune') };
  }

  private async eyes(db: Pick<Db, 'select'>, session: CurrentSession): Promise<Eyes> {
    const { orgId } = session;
    const sees = session.permissions.includes('inventory.people.read');
    const [who, own] = await Promise.all([
      sees ? db.select({ id: people.id, name: people.name, email: people.email }).from(people).where(eq(people.orgId, orgId)).orderBy(sql`lower(${people.name})`) : [],
      db.select().from(deviceFields).where(eq(deviceFields.orgId, orgId)),
    ]);
    return { sees, people: new Map(who.map((person) => [person.id, person])), own: new Map(own.map((field) => [field.id, field])) };
  }

  /** What the systems of its template know of a device, and which of them do not have it. */
  private known(template: Definition, key: string, records: Records, intuneLoaded: boolean, eyes: Eyes) {
    const given = Object.fromEntries(Object.entries(givenBy(template, records)).filter(([field]) => mayShow(eyes, field)));
    return { given, missing: judge(template, { os: chooseOs(records).os, name: key }, (system) => Boolean(records[system]), intuneLoaded).missing };
  }

  /** What was written, as it is kept: the person known or made, and each value as it was spelled the first time. */
  private async keep(tx: Tx, session: CurrentSession, input: DeviceInput, before: Kept | null, eyes: Eyes, today: string): Promise<Kept> {
    const { orgId } = session;
    const refuse = (error: string, fields?: string[]) => new BadRequestException({ error, devices: [input.name], ...(fields ? { fields } : {}) });
    if (input.boughtOn && input.boughtOn > today && input.boughtOn !== before?.boughtOn) throw refuse('bought_in_future');
    const [row] = await tx.select().from(templates).where(and(eq(templates.id, input.template), eq(templates.orgId, orgId)));
    if (!row) throw refuse('template_invalid');
    const wrong = wrongValues(input.values, definitionOf(row), eyes.own);
    if (wrong.length) throw refuse('value_invalid', wrong);
    if ((input.person || Object.keys(input.values).some((field) => !mayShow(eyes, field))) && !eyes.sees) throw new ForbiddenException({ error: 'people_hidden' });

    let person = before?.person ?? null;
    if (input.person === null) person = eyes.sees ? null : person;
    else if (input.person && 'id' in input.person) {
      if (!eyes.people.has(input.person.id)) throw refuse('person_unknown');
      person = input.person.id;
    } else if (input.person) person = await this.personNamed(tx, session, input.person, eyes, refuse);
    const next: Kept = { ...input, person: freesPerson(input.state) ? null : person, partOf: before?.partOf ?? null, values: mergeValues(before?.values ?? {}, input.values) };

    for (const list of LISTS) {
      if (list === 'use' || list === 'supplier') { if (next.values[list]) next.values[list] = await this.spelled(tx, orgId, list, next.values[list]); } else if (next[list]) next[list] = await this.spelled(tx, orgId, list, next[list]);
    }
    return next;
  }

  /** The value as it was written the first time, whatever the case now; a new one is kept for the next. */
  private async spelled(tx: Tx, orgId: string, list: ListName, value: string): Promise<string> {
    const [kept] = await tx.select({ value: listValues.value }).from(listValues).where(and(eq(listValues.orgId, orgId), eq(listValues.list, list), sql`lower(${listValues.value}) = lower(${value})`));
    if (!kept) await tx.insert(listValues).values({ orgId, list, value }).onConflictDoNothing();
    return kept?.value ?? value;
  }

  private async personNamed(tx: Tx, session: CurrentSession, { name, email }: { name: string; email: string }, eyes: Eyes, refuse: (error: string) => Error): Promise<string> {
    const same = [...eyes.people.values()].filter((known) => (email ? known.email.toLowerCase() === email.toLowerCase() : known.name.toLowerCase() === name.toLowerCase()));
    if (same.length > 1) throw refuse('person_ambiguous');
    if (same[0]) return same[0].id;
    const [made] = await tx.insert(people).values({ orgId: session.orgId, name, email, createdBy: session.email }).onConflictDoNothing().returning({ id: people.id, name: people.name, email: people.email });
    // Someone else wrote the same person at the same moment.
    const [found] = made ? [made] : await tx.select({ id: people.id, name: people.name, email: people.email }).from(people).where(and(eq(people.orgId, session.orgId), sql`lower(${people.name}) = lower(${name})`, sql`lower(${people.email}) = lower(${email})`));
    eyes.people.set(found!.id, found!);
    return found!.id;
  }

  /** Sent for disposal needs its proof, whoever asks and from wherever. */
  private async disposal(tx: Tx, session: CurrentSession, rows: { id: string; name: string; from: DeviceState | null; to: DeviceState; proof: Proof | undefined }[]): Promise<Set<string>> {
    const sent = rows.filter((row) => row.to === 'disposal' && (row.proof || row.from !== 'disposal'));
    if (!sent.length) return new Set();
    const bare = sent.filter((row) => !row.proof).map((row) => row.name);
    if (bare.length) throw new BadRequestException({ error: 'disposal_document_required', devices: bare });
    for (const fileId of new Set(sent.flatMap((row) => (row.proof && 'fileId' in row.proof ? [row.proof.fileId] : [])))) await heldFile(tx, session.orgId, fileId);
    await tx.insert(devicePapers).values(sent.map((row) => ({ orgId: session.orgId, deviceId: row.id, kind: 'disposal' as const, ...row.proof!, createdBy: session.email })));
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
    const [rows, { today, seenBy }, eyes] = await Promise.all([this.db.select().from(devices).where(eq(devices.orgId, session.orgId)).orderBy(sql`lower(${devices.name})`), this.context(session.orgId), this.eyes(this.db, session)]);
    const personOf = (row: Row) => (row.personId && eyes.people.get(row.personId)) || null;
    const needle = (q ?? '').trim().toLowerCase();
    const found = rows.filter((row) => (!state || row.state === state) && (!template || row.templateId === template) && (!view || isOut(row.state) === (view === 'out'))
      && (!needle || [row.name, row.tag, row.serial, row.maker, row.model, row.place, row.owner, personOf(row)?.name ?? '', personOf(row)?.email ?? '', ...row.ips].some((value) => value.toLowerCase().includes(needle))));
    const page = Math.max(1, Math.floor(Number(pageText)) || 1);
    return {
      items: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((row) => viewOf(row, today, seenBy, eyes)), total: found.length, page, pageSize: PAGE_SIZE,
      byState: Object.fromEntries(STATES.map((name) => [name, rows.filter((row) => row.state === name).length])) as Record<DeviceState, number>,
    };
  }

  @Get('devices/:id')
  @Permission('inventory.read')
  async detail(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<DeviceDetail> {
    const orgId = session.orgId;
    const [row] = await this.db.select().from(devices).where(and(eq(devices.id, id), eq(devices.orgId, orgId)));
    if (!row) throw new NotFoundException({ error: 'not_found' });
    const [{ today, seenBy, known, intuneLoaded }, eyes, [template], papers, parts, events] = await Promise.all([
      this.context(orgId), this.eyes(this.db, session), this.db.select().from(templates).where(and(eq(templates.id, row.templateId), eq(templates.orgId, orgId))),
      this.db.select({ id: devicePapers.id, kind: devicePapers.kind, name: devicePapers.name, url: devicePapers.url, size: deviceFiles.size, by: devicePapers.createdBy, at: devicePapers.createdAt }).from(devicePapers).leftJoin(deviceFiles, eq(deviceFiles.id, devicePapers.fileId))
        .where(and(eq(devicePapers.deviceId, id), eq(devicePapers.orgId, orgId))).orderBy(desc(devicePapers.createdAt)),
      this.near(orgId, eq(devices.partOf, id)),
      this.db.select().from(deviceEvents).where(and(eq(deviceEvents.deviceId, id), eq(deviceEvents.orgId, orgId))).orderBy(desc(deviceEvents.at)),
    ]);
    const opens = session.permissions.includes('inventory.credentials.read');
    const shown = (change: Change): Change => ((change.field === 'credential' ? opens : mayShow(eyes, change.field.replace('values.', ''))) ? change : { ...change, from: null, to: null, hidden: true });
    const history = events.map((event) => ({ at: event.at.toISOString(), by: event.actor, action: event.action, changes: event.changes.map(shown), requestId: event.requestId }));
    const named = new Set(history.flatMap((event) => event.changes.filter((change) => change.field === 'person').flatMap((change) => [change.from, change.to])));
    const linked = history.flatMap((event) => event.changes.filter((change) => change.field === 'partOf').flatMap((change) => [change.from, change.to])).concat(row.partOf).filter((value): value is string => typeof value === 'string');
    const near = linked.length ? await this.near(orgId, inArray(devices.id, [...new Set(linked)])) : [];
    const told = this.known(definitionOf(template!), row.key, known.get(row.key) ?? {}, intuneLoaded, eyes);
    return {
      device: viewOf(row, today, seenBy, eyes), given: told.given, missing: isOut(row.state) ? [] : told.missing, people: [...eyes.people.values()].filter((person) => named.has(person.id)),
      papers: papers.filter((paper) => opens || paper.kind !== 'credential').map((paper) => ({ ...paper, at: paper.at.toISOString() })), hiddenCredentials: opens ? 0 : papers.filter((paper) => paper.kind === 'credential').length,
      partOf: near.find((other) => other.id === row.partOf) ?? null, parts, near,
      history,
    };
  }

  private near(orgId: string, which: SQL): Promise<Near[]> {
    return this.db.select({ id: devices.id, name: devices.name, template: devices.templateId }).from(devices).where(and(eq(devices.orgId, orgId), which)).orderBy(sql`lower(${devices.name})`);
  }

  /** Connects two devices. The one that goes with the other, as a monitor with its laptop, leaves the one it was on. */
  @Post('devices/:id/links')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async link(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(z.object({ other: z.uuid() }))) input: { other: string }, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Done> {
    const { orgId } = session;
    if (id === input.other) throw new BadRequestException({ error: 'link_loop' });
    return this.db.transaction(async (tx) => {
      const rows = await tx.select({ device: devices, kind: templates.kind }).from(devices).innerJoin(templates, eq(templates.id, devices.templateId)).where(and(eq(devices.orgId, orgId), inArray(devices.id, [id, input.other]))).orderBy(asc(devices.id)).for('update', { of: devices });
      const [here, other] = [rows.find((row) => row.device.id === id), rows.find((row) => row.device.id === input.other)];
      if (!here || !other) throw new NotFoundException({ error: 'not_found' });
      const idle = rows.filter((row) => freesPerson(row.device.state)).map((row) => row.device.name);
      if (idle.length) throw new BadRequestException({ error: 'link_not_in_use', devices: idle });
      const [part, whole] = here.kind === 'peripheral' && other.kind !== 'peripheral' ? [here.device, other.device] : [other.device, here.device];
      for (let up = whole.partOf, seen = 0; up && seen < 20; seen += 1) {
        if (up === part.id) throw new BadRequestException({ error: 'link_loop' });
        up = (await tx.select({ partOf: devices.partOf }).from(devices).where(and(eq(devices.id, up), eq(devices.orgId, orgId))))[0]?.partOf ?? null;
      }
      return this.save(tx, session, [{ row: part, next: { ...inputOf(part), partOf: whole.id } }], undefined, requestId);
    });
  }

  @Delete('devices/:id/links/:other')
  @Permission('inventory.devices.write')
  async unlink(@Param('id', ParseUUIDPipe) id: string, @Param('other', ParseUUIDPipe) otherId: string, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Done> {
    return this.db.transaction(async (tx) => {
      const rows = await tx.select().from(devices).where(and(eq(devices.orgId, session.orgId), inArray(devices.id, [id, otherId]))).orderBy(asc(devices.id)).for('update');
      const part = rows.find((row) => row.partOf === (row.id === id ? otherId : id));
      if (!part) throw new NotFoundException({ error: 'not_found' });
      return this.save(tx, session, [{ row: part, next: { ...inputOf(part), partOf: null } }], undefined, requestId);
    });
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
      const eyes = await this.eyes(tx, session);
      const today = todayIn(await zoneOf(tx, orgId));
      const kept: Kept[] = [];
      for (const device of input.devices) kept.push(await this.keep(tx, session, device, null, eyes, today));
      const rows = await tx.insert(devices).values(kept.map((device) => ({ orgId, ...columnsOf(device), createdBy: email, updatedBy: email }))).returning({ id: devices.id, name: devices.name, state: devices.state });
      const proofs = new Map(input.devices.map((device) => [normalizeName(device.name), proofOf(device) ?? proofOf(input)]));
      await this.disposal(tx, session, rows.map((row) => ({ id: row.id, name: row.name, from: null, to: row.state, proof: proofs.get(normalizeName(row.name)) })));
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
      const next = await this.keep(tx, session, input.device, inputOf(row!), await this.eyes(tx, session), todayIn(await zoneOf(tx, session.orgId)));
      await this.save(tx, session, [{ row: row!, next }], proofOf(input), requestId);
    }));
    return this.detail(id, session);
  }

  /** The state or the place of the devices ticked: all of them, or none when someone changed one of them meanwhile. */
  @Post('devices/change')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async change(@Body(new Validate(changeSchema)) input: z.infer<typeof changeSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Done> {
    return this.db.transaction(async (tx) => {
      const rows = await this.locked(tx, session.orgId, input.devices);
      const place = input.place ? await this.spelled(tx, session.orgId, 'place', input.place) : null;
      return this.save(tx, session, rows.map((row) => {
        const state = input.state ?? row.state;
        return { row, next: { ...inputOf(row), state, place: place ?? row.place, person: freesPerson(state) ? null : row.personId } };
      }), proofOf(input), requestId);
    });
  }

  /** Takes back what one save did, and only that. Refused when any of the devices changed since. */
  @Post('devices/undo')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async undo(@Body(new Validate(undoSchema)) input: z.infer<typeof undoSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Done> {
    const { orgId } = session;
    return orTaken(this.db.transaction(async (tx) => {
      const rows = await this.locked(tx, orgId, input.devices);
      const events = await tx.select().from(deviceEvents).where(and(eq(deviceEvents.orgId, orgId), eq(deviceEvents.requestId, input.undo), eq(deviceEvents.actor, session.email), eq(deviceEvents.action, 'edited'), inArray(deviceEvents.deviceId, rows.map((row) => row.id))));
      const done = new Map(events.map((event) => [event.deviceId, event.changes]));
      if (done.size !== rows.length) throw new NotFoundException({ error: 'not_found' });
      const alive = new Set((await tx.select({ id: people.id }).from(people).where(eq(people.orgId, orgId))).map((person) => person.id));
      const back = new Map(rows.map((row) => [row.id, undoing(inputOf(row), done.get(row.id)!)]));
      const wholes = [...back.values()].flatMap((next) => (next.partOf ? [next.partOf] : []));
      const usable = new Map((wholes.length ? await tx.select({ id: devices.id, state: devices.state }).from(devices).where(and(eq(devices.orgId, orgId), inArray(devices.id, wholes))) : []).map((row) => [row.id, back.get(row.id)?.state ?? row.state]));
      return this.save(tx, session, rows.map((row) => {
        const next = back.get(row.id)!;
        const whole = next.partOf ? usable.get(next.partOf) : undefined;
        // What it was given to or connected to may be gone since: then it stays free.
        return { row, next: { ...next, person: next.person && alive.has(next.person) ? next.person : null, partOf: whole && !freesPerson(whole) ? next.partOf : null } };
      }), undefined, requestId, 'undone');
    }));
  }

  /** What the systems already know of the names about to be registered. It writes nothing; it is a POST because the names do not fit in an address. */
  @Post('devices/look')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async look(@Body(new Validate(lookSchema)) input: z.infer<typeof lookSchema>, @Session() session: CurrentSession): Promise<Look[]> {
    const { orgId } = session;
    const [template] = await this.db.select().from(templates).where(and(eq(templates.id, input.template), eq(templates.orgId, orgId)));
    if (!template) throw new NotFoundException({ error: 'not_found' });
    const keys = input.names.map(normalizeName);
    const [{ known, intuneLoaded }, eyes, used] = await Promise.all([this.context(orgId), this.eyes(this.db, session), this.db.select({ key: devices.key }).from(devices).where(and(eq(devices.orgId, orgId), inArray(devices.key, keys)))]);
    const taken = new Set(used.map((row) => row.key));
    return input.names.map((name, index) => {
      const key = keys[index]!;
      return { name, taken: taken.has(key), seen: known.has(key), ...this.known(definitionOf(template), key, known.get(key) ?? {}, intuneLoaded, eyes) };
    });
  }

  /** What was written before, to choose from while writing. */
  @Get('lists')
  @Permission('inventory.read')
  async lists(@Session() session: CurrentSession): Promise<Lists> {
    const [rows, eyes] = await Promise.all([this.db.select().from(listValues).where(eq(listValues.orgId, session.orgId)).orderBy(sql`lower(${listValues.value})`), this.eyes(this.db, session)]);
    return { lists: Object.fromEntries(LISTS.map((list) => [list, rows.filter((row) => row.list === list).map((row) => row.value)])) as Lists['lists'], people: [...eyes.people.values()] };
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

  private async save(tx: Tx, session: CurrentSession, list: { row: Row; next: Kept }[], proof: Proof | undefined, requestId: string, action: 'edited' | 'undone' = 'edited'): Promise<Done> {
    const { orgId, email } = session;
    // Taking back a change that left a disposal needs no new document: the one that was there still says it.
    const proved = action === 'undone' ? new Set<string>() : await this.disposal(tx, session, list.map(({ row, next }) => ({ id: row.id, name: row.name, from: row.state, to: next.state, proof })));
    const all = action === 'undone' ? list : await this.disconnected(tx, orgId, list);
    const asked = new Set(list.map(({ row }) => row.id));
    const inUse = (await readOrigin(tx, orgId)) === 'register';
    const saved: Done['devices'] = [];
    for (const { row, next } of all) {
      const changes: Change[] = [...changesOf(inputOf(row), next), ...(proved.has(row.id) ? [{ field: 'disposalLink' as const, from: null, to: proof && 'url' in proof ? proof.url : proof?.name }] : [])];
      if (!changes.length) continue;
      const columns = columnsOf(next);
      const { key } = columns;
      await tx.update(devices).set({ ...columns, version: row.version + 1, updatedBy: email, updatedAt: new Date() }).where(and(eq(devices.id, row.id), eq(devices.orgId, orgId)));
      // While the list still comes from the systems, notes and findings go by the name they report, not by the one written here.
      const moved = inUse && key !== row.key ? await moveDevice(tx, orgId, row.key, key, next.name) : null;
      await tx.insert(deviceEvents).values({ orgId, deviceId: row.id, actor: email, action, changes, requestId });
      await audit(tx, { orgId, actor: email, action: action === 'undone' ? 'inventory.device.restored' : 'inventory.device.changed', target: row.id, detail: { fields: changes.map((change) => change.field), ...(moved ? { moved } : {}) }, requestId });
      saved.push({ id: row.id, version: row.version + 1 });
    }
    return { changed: saved.filter((entry) => asked.has(entry.id)).length, undo: requestId, devices: saved };
  }

  /** A device that is put away leaves the one it was on, and frees the ones it had. */
  private async disconnected(tx: Tx, orgId: string, list: { row: Row; next: Kept }[]): Promise<{ row: Row; next: Kept }[]> {
    const idle = new Set(list.filter(({ next }) => freesPerson(next.state)).map(({ row }) => row.id));
    if (!idle.size) return list;
    const loose = await tx.select().from(devices).where(and(eq(devices.orgId, orgId), inArray(devices.partOf, [...idle]))).orderBy(asc(devices.id)).for('update');
    const here = new Set(list.map(({ row }) => row.id));
    return [
      ...list.map(({ row, next }) => ({ row, next: idle.has(row.id) || (next.partOf && idle.has(next.partOf)) ? { ...next, partOf: null } : next })),
      ...loose.filter((row) => !here.has(row.id)).map((row) => ({ row, next: { ...inputOf(row), partOf: null } })),
    ];
  }
}
