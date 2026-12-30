import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, asc, eq, inArray, ne, notInArray, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { chooseOs } from './consolidate.js';
import { givenBy, isPersonal, type ListName, LISTS, mergeValues, type Records, wrongValues } from './known.js';
import { type SourceKey } from './model.js';
import { normalizeName } from './normalize.js';
import { type Change, changesOf, type DeviceInput, type DeviceState, type DeviceView, type Done, freesPerson, isOut, type Kept, linkSchema, type Person } from './register.js';
import { heldFile } from './papers-api.js';
import { moveDevice } from './register-store.js';
import { deviceEvents, deviceFacts, deviceFields, devicePapers, devices, listValues, people, templates } from './schema.js';
import { currentRecords, readOrigin, zoneOf } from './store.js';
import { type Definition, type FieldInput, judge } from './templates.js';
import { definitionOf } from './templates-api.js';
import { todayIn, warrantyEnds, warrantyState } from './warranty.js';
import { type DeviceFilter, lackingIn, passes } from './device-list.js';
import { writtenIn } from './sheet.js';

export type Row = typeof devices.$inferSelect;
export type Tx = Pick<Db, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;

/** What proves a disposal: an address, or a file uploaded just before. */
export const proof = { disposalLink: linkSchema.optional(), disposalFile: z.object({ fileId: z.uuid(), name: z.string().trim().min(1).max(255) }).optional() };
export interface ProofInput { disposalLink?: string; disposalFile?: { fileId: string; name: string } }
export type Proof = { url: string } | { fileId: string; name: string };
export const proofOf = (input: ProofInput): Proof | undefined => input.disposalFile ?? (input.disposalLink ? { url: input.disposalLink } : undefined);

export const inputOf = (row: Row): Kept => ({
  name: row.name, template: row.templateId, tag: row.tag, serial: row.serial, maker: row.maker, model: row.model, state: row.state, place: row.place, owner: row.owner, category: row.category,
  boughtOn: row.boughtOn, warrantyYears: row.warrantyYears, noticeDays: row.noticeDays, ips: row.ips, note: row.note, person: row.personId, partOf: row.partOf, values: row.values,
});
export const columnsOf = ({ template, person, ...rest }: Kept) => ({ ...rest, templateId: template, personId: person, key: normalizeName(rest.name) });
/** What whoever asks may see of the people and the personal data. */
export interface Eyes { people: Map<string, Person>; own: Map<string, FieldInput>; sees: boolean }
export const mayShow = ({ own, sees }: Eyes, field: string) => sees || !isPersonal(field, own);
export const viewOf = (row: Row, today: string, seenBy: Map<string, SourceKey[]>, eyes: Eyes): DeviceView => {
  const out = isOut(row.state);
  const ends = warrantyEnds(row.boughtOn, row.warrantyYears);
  return {
    ...inputOf(row), person: (row.personId && eyes.people.get(row.personId)) || null, values: Object.fromEntries(Object.entries(row.values).filter(([field]) => mayShow(eyes, field))), id: row.id, key: row.key, out, warrantyEnds: ends, warranty: out ? 'none' : warrantyState(ends, row.noticeDays, today),
    stillIn: out ? seenBy.get(row.key) ?? [] : [], version: row.version, updatedBy: row.updatedBy, updatedAt: row.updatedAt.toISOString(),
  };
};

export const taken = (error: 'name_in_use' | 'tag_in_use', names: string[]) => new ConflictException({ error, devices: names });
/** Names or tags that appear twice in what was sent. */
export const twice = (list: DeviceInput[], keyOf: (device: DeviceInput) => string) => {
  const seen = new Set<string>();
  return list.filter((device) => { const key = keyOf(device); const repeated = key !== '' && seen.has(key); seen.add(key); return repeated; }).map((device) => device.name);
};

/** Two people saving the same name or tag at the same moment: the database decides, and the second is told. */
export async function orTaken<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    const cause = (error as { cause?: { code?: string; constraint?: string } }).cause;
    if (cause?.code === '23505' && cause.constraint === 'inventory_devices_key') throw taken('name_in_use', []);
    if (cause?.code === '23505' && cause.constraint === 'inventory_devices_tag') throw taken('tag_in_use', []);
    throw error;
  }
}

/** What every way of writing a device goes through: the form, a change of many, a sheet, Location Logic. */
export abstract class RegisterWriter {
  constructor(protected readonly db: Db) {}

  protected async context(orgId: string) {
    const [zone, sources, facts] = await Promise.all([
      zoneOf(this.db, orgId), currentRecords(this.db, orgId),
      this.db.select({ key: devices.key, source: deviceFacts.source, ref: deviceFacts.ref, data: deviceFacts.data, at: deviceFacts.readAt }).from(deviceFacts).innerJoin(devices, eq(devices.id, deviceFacts.deviceId)).where(eq(deviceFacts.orgId, orgId)),
    ]);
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
    for (const { key, source, ref, data, at } of facts) {
      const record = known.get(key)?.[source];
      if (at && record?.ref === ref) known.set(key, { ...known.get(key), [source]: { ...record, facts: { data, at: at.toISOString() } } });
    }
    return { today: todayIn(zone), seenBy, known, intuneLoaded: sources.some((entry) => entry.source === 'intune') };
  }

  protected async eyes(db: Pick<Db, 'select'>, session: CurrentSession): Promise<Eyes> {
    const { orgId } = session;
    const sees = session.permissions.includes('inventory.people.read');
    const [who, own] = await Promise.all([
      sees ? db.select({ id: people.id, name: people.name, email: people.email }).from(people).where(eq(people.orgId, orgId)).orderBy(sql`lower(${people.name})`) : [],
      db.select().from(deviceFields).where(eq(deviceFields.orgId, orgId)),
    ]);
    return { sees, people: new Map(who.map((person) => [person.id, person])), own: new Map(own.map((field) => [field.id, field])) };
  }

  /** What the systems of its template know of a device, and which of them do not have it. */
  protected known(template: Definition, key: string, records: Records, intuneLoaded: boolean, eyes: Eyes) {
    const given = Object.fromEntries(Object.entries(givenBy(template, records)).filter(([field]) => mayShow(eyes, field)));
    return { given, missing: judge(template, { os: chooseOs(records).os, name: key }, (system) => Boolean(records[system]), intuneLoaded).missing };
  }

  /** What was written, as it is kept: the person known or made, and each value as it was spelled the first time. */
  protected async keep(tx: Tx, session: CurrentSession, input: DeviceInput, before: Kept | null, eyes: Eyes, today: string): Promise<Kept> {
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
  protected async spelled(tx: Tx, orgId: string, list: ListName, value: string): Promise<string> {
    const [kept] = await tx.select({ value: listValues.value }).from(listValues).where(and(eq(listValues.orgId, orgId), eq(listValues.list, list), sql`lower(${listValues.value}) = lower(${value})`));
    if (!kept) await tx.insert(listValues).values({ orgId, list, value }).onConflictDoNothing();
    return kept?.value ?? value;
  }

  protected async personNamed(tx: Tx, session: CurrentSession, { name, email }: { name: string; email: string }, eyes: Eyes, refuse: (error: string) => Error): Promise<string> {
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
  protected async disposal(tx: Tx, session: CurrentSession, rows: { id: string; name: string; from: DeviceState | null; to: DeviceState; proof: Proof | undefined }[]): Promise<Set<string>> {
    const sent = rows.filter((row) => row.to === 'disposal' && (row.proof || row.from !== 'disposal'));
    if (!sent.length) return new Set();
    const bare = sent.filter((row) => !row.proof).map((row) => row.name);
    if (bare.length) throw new BadRequestException({ error: 'disposal_document_required', devices: bare });
    for (const fileId of new Set(sent.flatMap((row) => (row.proof && 'fileId' in row.proof ? [row.proof.fileId] : [])))) await heldFile(tx, session.orgId, fileId);
    await tx.insert(devicePapers).values(sent.map((row) => ({ orgId: session.orgId, deviceId: row.id, kind: 'disposal' as const, ...row.proof!, createdBy: session.email })));
    return new Set(sent.map((row) => row.id));
  }

  /** Only a template of this company, and not an archived one. Held until the save ends, so that nobody deletes it meanwhile. */
  protected async refuseTemplates(tx: Tx, orgId: string, list: DeviceInput[]): Promise<void> {
    const ids = [...new Set(list.map((device) => device.template))];
    const usable = new Set((await tx.select({ id: templates.id }).from(templates).where(and(eq(templates.orgId, orgId), eq(templates.archived, false), inArray(templates.id, ids))).for('share')).map((row) => row.id));
    const wrong = list.filter((device) => !usable.has(device.template)).map((device) => device.name);
    if (wrong.length) throw new BadRequestException({ error: 'template_invalid', devices: wrong });
  }

  protected async refuseTaken(tx: Tx, orgId: string, list: DeviceInput[], except?: string): Promise<void> {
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

  /** The rows as they are, held until the save ends, or refused when one is not the version the person was looking at. */
  protected async locked(tx: Tx, orgId: string, wanted: { id: string; version: number }[]): Promise<Row[]> {
    const versions = new Map(wanted.map((entry) => [entry.id, entry.version]));
    const rows = await tx.select().from(devices).where(and(eq(devices.orgId, orgId), inArray(devices.id, [...versions.keys()]))).orderBy(asc(devices.id)).for('update');
    if (rows.length !== versions.size) throw new NotFoundException({ error: 'not_found' });
    const changed = rows.filter((row) => row.version !== versions.get(row.id));
    if (changed.length) throw new ConflictException({ error: 'changed_since', devices: changed.map((row) => row.name) });
    return rows;
  }

  protected async save(tx: Tx, session: CurrentSession, list: { row: Row; next: Kept; proof?: Proof }[], shared: Proof | undefined, requestId: string, action: 'edited' | 'undone' = 'edited'): Promise<Done> {
    const { orgId, email } = session;
    // Taking back a change that left a disposal needs no new document: the one that was there still says it.
    const proved = action === 'undone' ? new Set<string>() : await this.disposal(tx, session, list.map(({ row, next, proof }) => ({ id: row.id, name: row.name, from: row.state, to: next.state, proof: proof ?? shared })));
    const all = action === 'undone' ? list : await this.disconnected(tx, orgId, list);
    const asked = new Set(list.map(({ row }) => row.id));
    const inUse = (await readOrigin(tx, orgId)) === 'register';
    const saved: Done['devices'] = [];
    for (const { row, next, proof = shared } of all) {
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
  protected async disconnected(tx: Tx, orgId: string, list: { row: Row; next: Kept; proof?: Proof }[]): Promise<{ row: Row; next: Kept; proof?: Proof }[]> {
    const idle = new Set(list.filter(({ next }) => freesPerson(next.state)).map(({ row }) => row.id));
    if (!idle.size) return list;
    const loose = await tx.select().from(devices).where(and(eq(devices.orgId, orgId), inArray(devices.partOf, [...idle]))).orderBy(asc(devices.id)).for('update');
    const here = new Set(list.map(({ row }) => row.id));
    return [
      ...list.map(({ row, next, ...rest }) => ({ ...rest, row, next: idle.has(row.id) || (next.partOf && idle.has(next.partOf)) ? { ...next, partOf: null } : next })),
      ...loose.filter((row) => !here.has(row.id)).map((row) => ({ row, next: { ...inputOf(row), partOf: null } })),
    ];
  }

  /** The devices that a filter leaves, with what is known of each. */
  protected async find(session: CurrentSession, filter: DeviceFilter) {
    const { orgId } = session;
    const [rows, kinds, context, eyes] = await Promise.all([
      this.db.select().from(devices).where(eq(devices.orgId, orgId)).orderBy(sql`lower(${devices.name})`), this.db.select().from(templates).where(eq(templates.orgId, orgId)), this.context(orgId), this.eyes(this.db, session),
    ]);
    const { today, seenBy, known, intuneLoaded } = context;
    const defined = new Map(kinds.map((row) => [row.id, definitionOf(row)]));
    const found = rows.map((row) => {
      const device = inputOf(row);
      const template = defined.get(row.templateId)!;
      const cells = writtenIn(device, (row.personId && eyes.people.get(row.personId)) || null);
      const { given, missing } = this.known(template, row.key, known.get(row.key) ?? {}, intuneLoaded, eyes);
      const out = isOut(row.state);
      return { row, facts: { device, cells, warranty: out ? 'none' as const : warrantyState(warrantyEnds(row.boughtOn, row.warrantyYears), row.noticeDays, today), missing: out ? [] : missing, lacking: out ? [] : lackingIn(template, cells, given) } };
    });
    return { all: found, found: found.filter(({ facts }) => passes(facts, filter, today)), eyes, templates: defined, today, seenBy };
  }

  /** Takes devices out of the register as if they had never been in it: only right after registering them, while nobody has touched them. */
  protected async unregister(tx: Tx, session: CurrentSession, rows: Row[], requestId: string): Promise<void> {
    const { orgId, email } = session;
    const ids = rows.map((row) => row.id);
    // Something attached or connected since is somebody's work, though the device itself has not changed.
    const [used] = await tx.select({ id: devicePapers.id }).from(devicePapers).where(and(eq(devicePapers.orgId, orgId), inArray(devicePapers.deviceId, ids), ne(devicePapers.kind, 'disposal'))).limit(1);
    const [parts] = await tx.select({ id: devices.id }).from(devices).where(and(eq(devices.orgId, orgId), inArray(devices.partOf, ids), notInArray(devices.id, ids))).limit(1);
    if (used || parts) throw new ConflictException({ error: 'changed_since' });
    await tx.delete(devices).where(and(eq(devices.orgId, orgId), inArray(devices.id, ids)));
    await audit(tx, { orgId, actor: email, action: 'inventory.device.unregistered', detail: { devices: ids.length }, requestId });
  }

  /** Registers the devices, all of them or none and which ones are in the way. */
  protected async register(tx: Tx, session: CurrentSession, input: { devices: (DeviceInput & ProofInput)[] } & ProofInput, requestId: string): Promise<{ id: string; version: number }[]> {
    const { orgId, email } = session;
    const names = twice(input.devices, (device) => normalizeName(device.name));
    if (names.length) throw taken('name_in_use', names);
    const tags = twice(input.devices, (device) => device.tag.toLowerCase());
    if (tags.length) throw taken('tag_in_use', tags);
    await this.refuseTemplates(tx, orgId, input.devices);
    await this.refuseTaken(tx, orgId, input.devices);
    const eyes = await this.eyes(tx, session);
    const today = todayIn(await zoneOf(tx, orgId));
    const kept: Kept[] = [];
    for (const device of input.devices) kept.push(await this.keep(tx, session, device, null, eyes, today));
    const rows = await tx.insert(devices).values(kept.map((device) => ({ orgId, ...columnsOf(device), createdBy: email, updatedBy: email }))).returning({ id: devices.id, name: devices.name, state: devices.state, version: devices.version });
    const proofs = new Map(input.devices.map((device) => [normalizeName(device.name), proofOf(device) ?? proofOf(input)]));
    await this.disposal(tx, session, rows.map((row) => ({ id: row.id, name: row.name, from: null, to: row.state, proof: proofs.get(normalizeName(row.name)) })));
    await tx.insert(deviceEvents).values(rows.map((row) => ({ orgId, deviceId: row.id, actor: email, action: 'created' as const, changes: [], requestId })));
    await audit(tx, { orgId, actor: email, action: 'inventory.device.created', ...(rows.length === 1 ? { target: rows[0]!.id } : {}), detail: { devices: rows.length }, requestId });
    return rows.map(({ id, version }) => ({ id, version }));
  }
}
