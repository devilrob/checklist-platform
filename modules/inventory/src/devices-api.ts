import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { audit, writeSetting } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import type { Jobs } from '@platform/jobs';
import { and, asc, count, desc, eq, inArray, isNotNull, type SQL, sql } from 'drizzle-orm';
import { z } from 'zod';
import { askTechnical } from './ask-technical.js';
import { LISTS, type Records } from './known.js';
import { manifest } from './manifest.js';
import { PAGE_SIZE } from './model.js';
import { normalizeName } from './normalize.js';
import { answersSchema, type Change, type DeviceDetail, type DevicePage, deviceSchema, type Lingering, type Done, type Lists, type Look, type Near, ORIGIN_KEY, type Origin, type OriginAnswer, ORIGINS, undoing } from './register.js';
import { affectedBy, recoveryOf } from './recovery.js';
import { carryNotes } from './register-store.js';
import { deviceEvents, deviceFacts, deviceFiles, deviceNames, devicePapers, devices, listValues, live, people, templates } from './schema.js';
import { deletedHere, otherNames, readConnector, readConnectorStatus, readOrigin, readStates, readTargets, zoneOf } from './store.js';
import { expects, TECHNICAL_SOURCES } from './technical.js';
import type { Definition } from './templates.js';
import { definitionOf } from './templates-api.js';
import { todayIn } from './warranty.js';
import { filterSchema, passes, VIEWS } from './device-list.js';
import { graphOf, inputOf, mayShow, newlyLacking, orTaken, proof, proofOf, RegisterWriter, viewOf } from './register-writer.js';

const MAX_AT_ONCE = 500;
const version = z.number().int().min(1);
const createSchema = z.object({
  /** Each with the document of its state, or the one of all of them. */
  devices: z.array(deviceSchema.extend({ ...proof, answers: answersSchema })).min(1).max(MAX_AT_ONCE), ...proof,
});
const editSchema = z.object({ version, device: deviceSchema, ...proof });
const changeSchema = z.object({
  devices: z.array(z.object({ id: z.uuid(), version })).min(1).max(MAX_AT_ONCE),
  state: deviceSchema.shape.state.unwrap().optional(),
  place: deviceSchema.shape.place.optional(),
  ...proof,
}).refine((value) => value.state || value.place, 'nothing_to_change');
const lookSchema = z.object({ template: z.uuid(), devices: z.array(z.object({ name: deviceSchema.shape.name, serial: deviceSchema.shape.serial, tag: deviceSchema.shape.tag })).min(1).max(MAX_AT_ONCE) });
const undoSchema = z.object({ undo: z.string().min(1).max(200), devices: z.array(z.object({ id: z.uuid(), version })).min(1).max(MAX_AT_ONCE) });
const listSchema = filterSchema.extend({ page: z.coerce.number().int().min(1).catch(1) });
const originSchema = z.object({ origin: z.enum(ORIGINS) });


/** The devices kept here. Any of them can be read and prepared before the list starts to come from this register. */
@Controller('api/inventory')
@RequiresModule(manifest.id)
export class DevicesController extends RegisterWriter {
  constructor(@Inject(DB) db: Db, @Inject(JOBS) private readonly jobs: Jobs) {
    super(db);
  }

  @Get('origin')
  @Permission('inventory.read')
  async origin(@Session() session: CurrentSession): Promise<OriginAnswer> {
    const [origin, [all]] = await Promise.all([readOrigin(this.db, session.orgId), this.db.select({ count: count() }).from(devices).where(live(session.orgId))]);
    return { origin, registered: all!.count };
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
        const [any] = await tx.select({ id: devices.id }).from(devices).where(live(orgId)).limit(1);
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
  async list(@Session() session: CurrentSession, @Query(new Validate(listSchema)) query: z.infer<typeof listSchema>): Promise<DevicePage> {
    const { page, ...filter } = query;
    const [{ all, found, today, seenBy, eyes, sources }, gone, origin] = await Promise.all([this.find(session, filter), deletedHere(this.db, session.orgId), readOrigin(this.db, session.orgId)]);
    const { q, template, ...narrower } = filter;
    const reported = sources.filter(({ source }) => !(origin === 'register' && source === 'locationLogic')).map(({ source, records }) => ({ source, names: new Set(records.map((record) => record.name)) }));
    const namesOf = new Map<(typeof devices)['$inferSelect'], string[]>();
    if (!Object.values({ ...narrower, view: '' }).some(Boolean)) for (const [name, row] of gone) namesOf.set(row, [...(namesOf.get(row) ?? []), name]);
    const lingering = [...namesOf].flatMap(([row, theirs]): Lingering[] => {
      if ((template && row.templateId !== template) || ![row.name, row.tag, row.serial].some((value) => value.toLowerCase().includes(q.toLowerCase()))) return [];
      const stillIn = reported.filter(({ names }) => theirs.some((name) => names.has(name))).map(({ source }) => source);
      return stillIn.length ? [{ id: row.id, version: row.version, name: row.name, template: row.templateId, by: row.deletedBy!, at: row.deletedAt!.toISOString(), note: row.deletedNote!, stillIn }] : [];
    });
    // Each view says how many it holds, whatever the other filters leave.
    const counts = Object.fromEntries(VIEWS.map((view) => [view, all.filter(({ facts }) => passes(facts, { ...filter, view }, today)).length])) as DevicePage['views'];
    counts.needs += lingering.length;
    const byKind: Record<string, number> = {};
    for (const { row, facts } of all) if (passes(facts, { ...filter, template: '' }, today)) byKind[row.templateId] = (byKind[row.templateId] ?? 0) + 1;
    return {
      items: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(({ row, facts }) => ({ ...viewOf(row, today, seenBy, eyes), about: { model: row.model || (facts.given.model?.value ?? ''), serial: row.serial || (facts.given.serial?.value ?? '') }, missing: facts.missing, lacking: facts.lacking, recovery: facts.recovery })), total: found.length, registered: all.length, page, pageSize: PAGE_SIZE,
      byKind,
      byState: Object.fromEntries(eyes.states.list.map(({ id }) => [id, all.filter(({ row }) => row.state === id).length])), views: counts, lingering: filter.view === 'needs' ? lingering : [],
    };
  }

  @Get('devices/:id')
  @Permission('inventory.read')
  async detail(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<DeviceDetail> {
    const orgId = session.orgId;
    const [row] = await this.db.select().from(devices).where(and(eq(devices.id, id), live(orgId)));
    if (!row) throw new NotFoundException({ error: 'not_found' });
    const [{ today, seenBy, known, intuneLoaded }, eyes, [template], papers, parts, events, whole, names] = await Promise.all([
      this.context(orgId), this.eyes(this.db, session), this.db.select().from(templates).where(and(eq(templates.id, row.templateId), eq(templates.orgId, orgId))),
      this.db.select({ id: devicePapers.id, kind: devicePapers.kind, name: devicePapers.name, url: devicePapers.url, size: deviceFiles.size, by: devicePapers.createdBy, at: devicePapers.createdAt }).from(devicePapers).leftJoin(deviceFiles, eq(deviceFiles.id, devicePapers.fileId))
        .where(and(eq(devicePapers.deviceId, id), eq(devicePapers.orgId, orgId))).orderBy(desc(devicePapers.createdAt)),
      this.near(orgId, eq(devices.partOf, id)),
      this.db.select().from(deviceEvents).where(and(eq(deviceEvents.deviceId, id), eq(deviceEvents.orgId, orgId))).orderBy(desc(deviceEvents.at)),
      this.db.select({ id: devices.id, name: devices.name, templateId: devices.templateId, state: devices.state, values: devices.values, dependsOn: devices.dependsOn, deletedAt: devices.deletedAt }).from(devices).where(eq(devices.orgId, orgId)),
      this.db.select({ name: deviceNames.name }).from(deviceNames).where(and(eq(deviceNames.deviceId, id), eq(deviceNames.orgId, orgId), eq(deviceNames.same, true))).orderBy(deviceNames.name),
    ]);
    const graph = graphOf(whole, eyes.states);
    const plain = ({ id: other, name, template: kind }: Near): Near => ({ id: other, name, template: kind });
    const opens = session.permissions.includes('inventory.credentials.read');
    const shown = (change: Change): Change => ((change.field === 'credential' ? opens : mayShow(eyes, change.field.replace('values.', ''))) ? change : { ...change, from: null, to: null, hidden: true });
    const history = events.map((event) => ({ at: event.at.toISOString(), by: event.actor, action: event.action, changes: event.changes.map(shown), requestId: event.requestId }));
    const named = new Set(history.flatMap((event) => event.changes.filter((change) => change.field === 'person').flatMap((change) => [change.from, change.to])));
    const linked = history.flatMap((event) => event.changes.filter((change) => change.field === 'partOf' || change.field === 'dependsOn').flatMap((change) => [change.from, change.to].flat())).concat(row.partOf).filter((value): value is string => typeof value === 'string');
    const near = linked.length ? await this.near(orgId, inArray(devices.id, [...new Set(linked)])) : [];
    const told = this.known(definitionOf(template!), row.key, known.get(row.key) ?? {}, intuneLoaded, eyes);
    const asking = eyes.states.isOut(row.state) ? [] : await this.asking(session, row, definitionOf(template!), known.get(row.key) ?? {});
    return {
      device: viewOf(row, today, seenBy, eyes), names: names.map((entry) => entry.name), given: told.given, asking, missing: eyes.states.isOut(row.state) ? [] : told.missing, people: [...eyes.people.values()].filter((person) => named.has(person.id)),
      papers: papers.filter((paper) => opens || paper.kind !== 'credential').map((paper) => ({ ...paper, at: paper.at.toISOString() })), hiddenCredentials: opens ? 0 : papers.filter((paper) => paper.kind === 'credential').length,
      partOf: near.find((other) => other.id === row.partOf) ?? null, parts, near,
      dependsOn: row.dependsOn && row.dependsOn.flatMap((other) => { const node = graph.get(other); return node ? [{ ...plain(node), rto: recoveryOf(other, graph).rto, rpo: recoveryOf(other, graph).rpo, ...(node.gone ? { gone: true as const } : {}) }] : []; }),
      affected: affectedBy(id, graph).map(plain), recovery: recoveryOf(id, graph), history,
    };
  }

  /** The systems its template expects technical data from that have not given it, and why. */
  private async asking(session: CurrentSession, row: typeof devices.$inferSelect, template: Definition, records: Records): Promise<DeviceDetail['asking']> {
    const { orgId } = session;
    const facts = await this.db.select().from(deviceFacts).where(and(eq(deviceFacts.deviceId, row.id), eq(deviceFacts.orgId, orgId)));
    const list: DeviceDetail['asking'] = [];
    for (const system of TECHNICAL_SOURCES) {
      const record = records[system];
      if (!record || !expects(template, system) || !(await readConnector(this.db, orgId, system)).enabled) continue;
      const fact = facts.find((entry) => entry.source === system && entry.ref === record.ref);
      if (fact?.readAt) continue;
      // What the system answered is for whoever can mend the connection.
      const status = await readConnectorStatus(this.db, orgId, system);
      const why = status?.state === 'failed' ? status.error : fact || status?.technicalDown ? status?.technicalError ?? '' : !record.ref && status?.numbered ? 'no_number' : null;
      list.push({ system, failed: why !== null, reason: session.permissions.includes('inventory.manage') ? why ?? '' : '' });
    }
    return list;
  }

  /** Also the ones in the trash: the history still names them. */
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
      const rows = await tx.select({ device: devices, kind: templates.kind }).from(devices).innerJoin(templates, eq(templates.id, devices.templateId)).where(and(live(orgId), inArray(devices.id, [id, input.other]))).orderBy(asc(devices.id)).for('update', { of: devices });
      const [here, other] = [rows.find((row) => row.device.id === id), rows.find((row) => row.device.id === input.other)];
      if (!here || !other) throw new NotFoundException({ error: 'not_found' });
      const states = await readStates(tx, orgId);
      const idle = rows.filter((row) => states.frees(row.device.state)).map((row) => row.device.name);
      if (idle.length) throw new BadRequestException({ error: 'link_not_in_use', devices: idle });
      const [part, whole] = here.kind === 'peripheral' && other.kind !== 'peripheral' ? [here.device, other.device] : [other.device, here.device];
      for (let up = whole.partOf, seen = 0; up && seen < 20; seen += 1) {
        if (up === part.id) throw new BadRequestException({ error: 'link_loop' });
        up = (await tx.select({ partOf: devices.partOf }).from(devices).where(and(eq(devices.id, up), live(orgId))))[0]?.partOf ?? null;
      }
      return this.save(tx, session, [{ row: part, next: { ...inputOf(part), partOf: whole.id } }], undefined, requestId);
    });
  }

  @Delete('devices/:id/links/:other')
  @Permission('inventory.devices.write')
  async unlink(@Param('id', ParseUUIDPipe) id: string, @Param('other', ParseUUIDPipe) otherId: string, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Done> {
    return this.db.transaction(async (tx) => {
      const rows = await tx.select().from(devices).where(and(live(session.orgId), inArray(devices.id, [id, otherId]))).orderBy(asc(devices.id)).for('update');
      const part = rows.find((row) => row.partOf === (row.id === id ? otherId : id));
      if (!part) throw new NotFoundException({ error: 'not_found' });
      return this.save(tx, session, [{ row: part, next: { ...inputOf(part), partOf: null } }], undefined, requestId);
    });
  }

  /** One device or many: all of them, or none and which ones are in the way. */
  @Post('devices')
  @Permission('inventory.devices.write')
  async create(@Body(new Validate(createSchema)) input: z.infer<typeof createSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ ids: string[] }> {
    const made = await orTaken(this.db.transaction((tx) => this.register(tx, session, input, requestId)));
    await askTechnical(this.jobs, session.orgId, requestId);
    return { ids: made.map(({ id }) => id) };
  }

  @Put('devices/:id')
  @Permission('inventory.devices.write')
  async edit(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(editSchema)) input: z.infer<typeof editSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<DeviceDetail> {
    await orTaken(this.db.transaction(async (tx) => {
      const [row] = await this.locked(tx, session.orgId, [{ id, version: input.version }]);
      if (input.device.template !== row!.templateId) await this.refuseTemplates(tx, session.orgId, [input.device]);
      await this.refuseTaken(tx, session.orgId, [input.device], [id]);
      const next = await this.keep(tx, session, input.device, inputOf(row!), await this.eyes(tx, session), todayIn(await zoneOf(tx, session.orgId)));
      await this.save(tx, session, [{ row: row!, next }], proofOf(input), requestId);
    }));
    await askTechnical(this.jobs, session.orgId, requestId);
    return this.detail(id, session);
  }

  /** The state or the place of the devices ticked: all of them, or none when someone changed one of them meanwhile. */
  @Post('devices/change')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async change(@Body(new Validate(changeSchema)) input: z.infer<typeof changeSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Done> {
    return this.db.transaction(async (tx) => {
      const rows = await this.locked(tx, session.orgId, input.devices);
      const eyes = await this.eyes(tx, session);
      const { states } = eyes;
      const kinds = new Map((await tx.select().from(templates).where(and(eq(templates.orgId, session.orgId), inArray(templates.id, rows.map((row) => row.templateId))))).map((kind) => [kind.id, definitionOf(kind)]));
      const place = input.place ? await this.spelled(tx, session.orgId, 'place', input.place) : null;
      const list = rows.map((row) => {
        const state = input.state ?? row.state;
        return { row, next: { ...inputOf(row), state, place: place ?? row.place, person: states.frees(state) ? null : row.personId } };
      });
      // Back in service, one may need what it could go without while nobody had it.
      const short = list.map(({ row, next }) => ({ name: row.name, fields: newlyLacking(kinds.get(row.templateId)!, inputOf(row), next, eyes) })).filter(({ fields }) => fields.length);
      if (short.length) throw new BadRequestException({ error: 'data_required', devices: short.map(({ name }) => name), fields: [...new Set(short.flatMap(({ fields }) => fields))] });
      return this.save(tx, session, list, proofOf(input), requestId);
    });
  }

  /** Takes back what one save or one import did, and only that: what it registered goes, the rest is as it was. Refused when any of the devices changed since. */
  @Post('devices/undo')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async undo(@Body(new Validate(undoSchema)) input: z.infer<typeof undoSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Done> {
    const { orgId } = session;
    return orTaken(this.db.transaction(async (tx) => {
      const rows = await this.locked(tx, orgId, input.devices);
      const events = await tx.select().from(deviceEvents).where(and(eq(deviceEvents.orgId, orgId), eq(deviceEvents.requestId, input.undo), eq(deviceEvents.actor, session.email), inArray(deviceEvents.action, ['created', 'edited']), inArray(deviceEvents.deviceId, rows.map((row) => row.id))));
      const done = new Map(events.map((event) => [event.deviceId, event]));
      if (done.size !== rows.length) throw new NotFoundException({ error: 'not_found' });
      // One that was found to be the same as another since then is no longer the one that was saved.
      const joined = (await tx.select({ id: deviceNames.deviceId, at: deviceNames.at }).from(deviceNames).where(and(eq(deviceNames.orgId, orgId), eq(deviceNames.same, true), inArray(deviceNames.deviceId, rows.map((row) => row.id))))).filter(({ id, at }) => (done.get(id)!.action === 'created' ? at > done.get(id)!.at : at >= done.get(id)!.at)).map(({ id }) => rows.find((row) => row.id === id)!.name);
      if (joined.length) throw new ConflictException({ error: 'changed_since', devices: joined });
      const made = rows.filter((row) => done.get(row.id)!.action === 'created');
      if (made.length) await this.unregister(tx, session, made, requestId);
      const changed = rows.filter((row) => done.get(row.id)!.action === 'edited');
      const alive = new Set((await tx.select({ id: people.id }).from(people).where(eq(people.orgId, orgId))).map((person) => person.id));
      const back = new Map(changed.map((row) => [row.id, undoing(inputOf(row), done.get(row.id)!.changes)]));
      const wholes = [...back.values()].flatMap((next) => (next.partOf ? [next.partOf] : []));
      const usable = new Map((wholes.length ? await tx.select({ id: devices.id, state: devices.state }).from(devices).where(and(live(orgId), inArray(devices.id, wholes))) : []).map((row) => [row.id, back.get(row.id)?.state ?? row.state]));
      const states = await readStates(tx, orgId);
      const saved = await this.save(tx, session, changed.map((row) => {
        const next = back.get(row.id)!;
        const whole = next.partOf ? usable.get(next.partOf) : undefined;
        // What it was given to or connected to may be gone since: then it stays free.
        return { row, next: { ...next, person: next.person && alive.has(next.person) ? next.person : null, partOf: whole && !states.frees(whole) ? next.partOf : null } };
      }), undefined, requestId, 'undone');
      return { ...saved, changed: saved.changed + made.length };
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
    const [{ known, intuneLoaded, sources }, eyes, names] = await Promise.all([this.context(orgId), this.eyes(this.db, session), otherNames(this.db, orgId)]);
    const { all, says, alike, sideOf } = await this.everyone(this.db, orgId, sources);
    const tags = input.devices.flatMap((device) => (device.tag ? [device.tag.toLowerCase()] : []));
    const lowered = sql<string>`lower(${devices.tag})`;
    const thrown = new Map((tags.length ? await this.db.select({ id: devices.id, version: devices.version, name: devices.name, tag: lowered }).from(devices).where(and(eq(devices.orgId, orgId), isNotNull(devices.deletedAt), inArray(lowered, tags))) : []).map(({ tag, ...row }) => [tag, row]));
    const byKey = new Map(all.map((one) => [one.key, one]));
    return input.devices.map(({ name, serial, tag }) => {
      const key = normalizeName(name);
      const there = byKey.get(names.get(key) ?? key);
      const about = says(key);
      const state = there?.id ? sideOf(there).state : '';
      // One that nobody uses lends its name.
      const held = there?.id && !eyes.states.frees(state) ? there.name : '';
      return { name, taken: held, namesake: there?.id && !held ? { id: there.id, state } : null, tagOf: thrown.get(tag.toLowerCase()) ?? null, seen: known.has(key), sources: there?.sources ?? [], says: about, alike: held ? [] : alike({ key, serials: serial ? [serial] : there?.serials ?? [], tags: tag ? [tag] : there?.tags ?? [] }), ...this.known(definitionOf(template), key, known.get(key) ?? {}, intuneLoaded, eyes) };
    });
  }

  /** What was written before, to choose from while writing. A state is in use too by a device in the trash, which may come back to it. */
  @Get('lists')
  @Permission('inventory.read')
  async lists(@Session() session: CurrentSession): Promise<Lists> {
    const [rows, used, targets, eyes] = await Promise.all([this.db.select().from(listValues).where(eq(listValues.orgId, session.orgId)).orderBy(sql`lower(${listValues.value})`),
      this.db.select({ state: devices.state, count: count() }).from(devices).where(eq(devices.orgId, session.orgId)).groupBy(devices.state), readTargets(this.db, session.orgId), this.eyes(this.db, session)]);
    const inUse = new Map(used.map((row) => [row.state, row.count]));
    return { lists: Object.fromEntries(LISTS.map((list) => [list, rows.filter((row) => row.list === list).map((row) => row.value)])) as Lists['lists'], people: [...eyes.people.values()], states: eyes.states.list.map((state) => ({ ...state, inUse: inUse.get(state.id) ?? 0 })), targets };
  }
}
