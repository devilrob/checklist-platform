import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, asc, desc, eq, inArray, isNotNull, ne, notInArray, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { chooseOs } from './consolidate.js';
import { givenBy, isPersonal, type ListName, LISTS, mergeValues, type Records, unwritten, wrongValues } from './known.js';
import { everyDevice, type Known, type Match, matcher } from './duplicates.js';
import { type SourceKey, type SourceRecord } from './model.js';
import { aside, holds, nameOfKey } from './names.js';
import { normalizeName } from './normalize.js';
import { ABOUT, type Alike, type Answers, type Change, changesOf, type DeviceInput, type DeviceView, type Done, type Kept, linkSchema, type Person, type Side } from './register.js';
import { type Graph, hoursOf, type Node, recoveryOf } from './recovery.js';
import { heldFile } from './papers-api.js';
import { carryNotes, moveDevice, moveNotes } from './register-store.js';
import { deviceEvents, deviceFacts, deviceFields, deviceNames, devicePapers, devices, listValues, live, people, templates } from './schema.js';
import type { DeviceState, States } from './states.js';
import { currentRecords, notRead, readStates, zoneOf } from './store.js';
import { type Definition, type FieldInput, judge } from './templates.js';
import { definitionOf } from './templates-api.js';
import { todayIn, warrantyEnds, warrantyState } from './warranty.js';
import { type DeviceFilter, lackingIn, passes } from './device-list.js';
import { writtenIn } from './sheet.js';

export type Row = typeof devices.$inferSelect;
const nameIn = () => sql<string>`split_part(${devices.key}, ' ', 1)`;
/** What a save does to one device. `called`: the other name it takes, or loses. */
export interface Saving { row: Row; next: Kept; proof?: Proof; called?: { from: string | null; to: string | null } }
export type Tx = Pick<Db, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;

/** What proves a disposal: an address, or a file uploaded just before. */
export const proof = { disposalLink: linkSchema.optional(), disposalFile: z.object({ fileId: z.uuid(), name: z.string().trim().min(1).max(255) }).optional() };
export interface ProofInput { disposalLink?: string; disposalFile?: { fileId: string; name: string } }
export type Proof = { url: string } | { fileId: string; name: string };
export const proofOf = (input: ProofInput): Proof | undefined => input.disposalFile ?? (input.disposalLink ? { url: input.disposalLink } : undefined);

export const inputOf = (row: Row): Kept => ({
  name: row.name, template: row.templateId, tag: row.tag, serial: row.serial, maker: row.maker, model: row.model, state: row.state, place: row.place, owner: row.owner, category: row.category,
  boughtOn: row.boughtOn, warrantyYears: row.warrantyYears, noticeDays: row.noticeDays, ips: row.ips, note: row.note, person: row.personId, partOf: row.partOf, dependsOn: row.dependsOn, values: row.values,
});
export const columnsOf = ({ template, person, ...rest }: Kept) => ({ ...rest, templateId: template, personId: person, key: normalizeName(rest.name) });
/** Every device as something others may depend on. One in the trash is as gone as one out of service. */
export const graphOf = (rows: Pick<Row, 'id' | 'name' | 'templateId' | 'state' | 'values' | 'dependsOn' | 'deletedAt'>[], states: States): Graph =>
  new Map(rows.map((row): [string, Node] => [row.id, { id: row.id, name: row.name, template: row.templateId, rto: hoursOf(row.values.rto), rpo: hoursOf(row.values.rpo), dependsOn: row.dependsOn, out: states.isOut(row.state) || row.deletedAt !== null, ...(row.deletedAt ? { gone: true as const } : {}) }]));
/** For a sheet, which cannot name one in the trash. */
export const namedIn = (graph: Graph, id: string): string => { const node = graph.get(id); return node && !node.gone ? node.name : ''; };
/** The company's states, and what whoever asks may see of the people and the personal data. */
export interface Eyes { people: Map<string, Person>; own: Map<string, FieldInput>; sees: boolean; states: States }
export const mayShow = ({ own, sees }: Eyes, field: string) => sees || !isPersonal(field, own);
export const viewOf = (row: Row, today: string, seenBy: Map<string, SourceKey[]>, eyes: Eyes): DeviceView => {
  const out = eyes.states.isOut(row.state);
  const ends = warrantyEnds(row.boughtOn, row.warrantyYears);
  return {
    ...inputOf(row), person: (row.personId && eyes.people.get(row.personId)) || null, values: Object.fromEntries(Object.entries(row.values).filter(([field]) => mayShow(eyes, field))), id: row.id, key: row.key, out, idle: eyes.states.frees(row.state), warrantyEnds: ends, warranty: out ? 'none' : warrantyState(ends, row.noticeDays, today),
    stillIn: out ? seenBy.get(row.key) ?? [] : [], version: row.version, updatedBy: row.updatedBy, updatedAt: row.updatedAt.toISOString(),
  };
};

export const taken = (error: 'name_in_use' | 'tag_in_use' | 'tag_in_trash', names: string[]) => new ConflictException({ error, devices: names });
/** Names or tags that appear twice in what was sent. */
export const twice = (list: Pick<DeviceInput, 'name' | 'tag'>[], keyOf: (device: Pick<DeviceInput, 'name' | 'tag'>) => string) => {
  const seen = new Set<string>();
  return list.filter((device) => { const key = keyOf(device); const repeated = key !== '' && seen.has(key); seen.add(key); return repeated; }).map((device) => device.name);
};

/** Held while the states change, and shared by whoever puts a device in one. */
export const statesLock = (orgId: string) => `inventory-states:${orgId}`;

/** The required data that a save would leave empty. One registered before a datum was required is not held back by it, but nobody takes away what is. */
export function newlyLacking(template: Definition, before: Kept | null, next: Kept, eyes: Eyes): string[] {
  const lacks = (kept: Kept) => unwritten(template, { ...writtenIn(kept, null), person: kept.person ?? '' }, { frees: eyes.states.frees(kept.state), shows: (field) => mayShow(eyes, field) });
  const already = new Set(before?.template === next.template ? lacks(before) : []);
  return lacks(next).filter((field) => !already.has(field));
}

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
      this.db.select({ key: devices.key, source: deviceFacts.source, ref: deviceFacts.ref, data: deviceFacts.data, at: deviceFacts.readAt }).from(deviceFacts).innerJoin(devices, eq(devices.id, deviceFacts.deviceId)).where(live(orgId)),
    ]);
    const seenBy = new Map<string, SourceKey[]>();
    const known = new Map<string, Records>();
    for (const { source, records } of sources) {
      // It is not asked for by any template, so what it says of a device counts nowhere but beside the others.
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
    return { today: todayIn(zone), seenBy, known, sources, intuneLoaded: sources.some((entry) => entry.source === 'intune') };
  }

  protected async eyes(db: Pick<Db, 'select'>, session: CurrentSession): Promise<Eyes> {
    const { orgId } = session;
    const sees = session.permissions.includes('inventory.people.read');
    const [who, own, states] = await Promise.all([
      sees ? db.select({ id: people.id, name: people.name, email: people.email }).from(people).where(eq(people.orgId, orgId)).orderBy(sql`lower(${people.name})`) : [],
      db.select().from(deviceFields).where(eq(deviceFields.orgId, orgId)), readStates(db, orgId),
    ]);
    return { sees, states, people: new Map(who.map((person) => [person.id, person])), own: new Map(own.map((field) => [field.id, field])) };
  }

  /** Every device there is, registered or not, to find the one that another may be. */
  protected async everyone(db: Pick<Db, 'select'>, orgId: string, sources?: { source: SourceKey; records: SourceRecord[] }[]) {
    const [rows, read, unread] = await Promise.all([db.select().from(devices).where(live(orgId)), sources ?? currentRecords(db, orgId), notRead(db, orgId)]);
    const systems = read.filter(({ source }) => source !== unread);
    const all = everyDevice(rows, systems);
    const registered = new Map(rows.map((row) => [row.id, row]));
    const said = new Map<string, SourceRecord[]>();
    for (const { records } of systems) for (const record of records) said.set(record.name, [...(said.get(record.name) ?? []), record]);
    const says = (key: string): Side['about'] => {
      const first = (pick: (record: SourceRecord) => string) => said.get(key)?.map(pick).find(Boolean) ?? '';
      return { serial: first((record) => record.serial), tag: first((record) => (record.assetTag.toLowerCase() === record.serial.toLowerCase() ? '' : record.assetTag)), maker: first((record) => record.manufacturer), model: first((record) => record.model), place: '' };
    };
    const sideOf = (one: Known): Side => {
      const row = one.id ? registered.get(one.id) : undefined;
      const others = says(one.key);
      return { id: one.id, version: row?.version ?? 0, key: one.key, name: one.name, sources: one.sources, template: row?.templateId ?? '', state: row?.state ?? '', about: Object.fromEntries(ABOUT.map((field) => [field, row?.[field] || others[field]])) as Side['about'] };
    };
    const find = matcher(all);
    return { all, says, sideOf, find, alike: (one: Parameters<typeof find>[0]): Alike[] => find(one).map(({ other, reasons }: Match) => ({ ...sideOf(other), reasons })) };
  }

  /** A name that already is another device's, as one of its other names, is taken, unless that one is in the trash; one of its own becomes the name it has. Held until the save ends. */
  protected async freeNames(tx: Tx, orgId: string, list: { id?: string; key: string; name: string }[]): Promise<void> {
    if (!list.length) return;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`inventory-names:${orgId}`}))`);
    const held = await tx.select({ deviceId: deviceNames.deviceId, key: deviceNames.key, deleted: devices.deletedAt }).from(deviceNames).innerJoin(devices, eq(devices.id, deviceNames.deviceId)).where(and(eq(deviceNames.orgId, orgId), eq(deviceNames.same, true), inArray(deviceNames.key, list.map((entry) => entry.key))));
    const holder = new Map(held.filter((row) => !row.deleted).map((row) => [row.key, row.deviceId]));
    const names = list.filter((entry) => holder.has(entry.key) && holder.get(entry.key) !== entry.id).map((entry) => entry.name);
    if (names.length) throw taken('name_in_use', names);
    for (const { deviceId, key } of held) await tx.delete(deviceNames).where(and(eq(deviceNames.orgId, orgId), eq(deviceNames.deviceId, deviceId), eq(deviceNames.key, key)));
  }

  /** One in the trash has its name until somebody else takes it: then what was written of it stays its own, and is not said of the other. */
  protected async setAside(tx: Tx, orgId: string, keys: string[]): Promise<void> {
    const names = keys.filter(holds);
    if (!names.length) return;
    const rows = await tx.select({ id: devices.id, key: devices.key, name: devices.name }).from(devices).where(and(eq(devices.orgId, orgId), isNotNull(devices.deletedAt), inArray(devices.key, names))).orderBy(desc(devices.deletedAt)).for('update');
    for (const row of rows) {
      const key = aside(row.key, row.id);
      await tx.update(devices).set({ key }).where(and(eq(devices.id, row.id), eq(devices.orgId, orgId)));
      await moveNotes(tx, orgId, row.key, key, row.name);
    }
  }

  /** Whoever is in service has the name, then one that is kept, then one that left; of two alike, the one that had it. Two in service cannot share it. */
  protected async settle(tx: Tx, orgId: string, names: Iterable<string>, renamed: ReadonlySet<string> = new Set()): Promise<void> {
    const wanted = [...new Set(names)];
    if (!wanted.length) return;
    const states = await readStates(tx, orgId);
    const rows = await tx.select().from(devices).where(and(live(orgId), inArray(nameIn(), wanted))).orderBy(asc(devices.id)).for('update');
    await this.setAside(tx, orgId, [...new Set(rows.map((row) => nameOfKey(row.key)))]);
    const move = async (row: Row, key: string) => {
      await tx.update(devices).set({ key }).where(and(eq(devices.id, row.id), eq(devices.orgId, orgId)));
      // What the scans found under the name is of the name, and the next scan says whether it is still there.
      await (renamed.has(row.id) ? moveDevice : moveNotes)(tx, orgId, row.key, key, row.name);
    };
    for (const name of wanted) {
      const group = rows.filter((row) => nameOfKey(row.key) === name);
      const rank = (row: Row) => (states.isOut(row.state) ? 2 : states.frees(row.state) ? 1 : 0);
      const working = group.filter((row) => !rank(row));
      if (working.length > 1) throw taken('name_in_use', [...new Set(working.map((row) => row.name))]);
      const [first] = group.sort((a, b) => rank(a) - rank(b) || Number(holds(b.key)) - Number(holds(a.key)) || b.createdAt.getTime() - a.createdAt.getTime());
      if (!first || (holds(first.key) && group.every((row) => row === first || !holds(row.key)))) continue;
      for (const row of group) if (row !== first && holds(row.key)) await move(row, aside(name, row.id));
      if (holds(first.key)) continue;
      // It may be one of the other names of another device: then nobody else has it.
      const [other] = await tx.select({ id: deviceNames.deviceId }).from(deviceNames).innerJoin(devices, eq(devices.id, deviceNames.deviceId)).where(and(live(orgId), eq(deviceNames.key, name), eq(deviceNames.same, true), ne(deviceNames.deviceId, first.id)));
      if (other && !rank(first)) throw taken('name_in_use', [first.name]);
      if (!other) await move(first, name);
    }
  }

  /** Of these names, the ones that a device not among those given has too. */
  protected async shared(tx: Tx, orgId: string, names: Iterable<string>, but: string[] = []): Promise<Set<string>> {
    const wanted = [...new Set(names)];
    if (!wanted.length) return new Set();
    const rows = await tx.select({ key: devices.key }).from(devices).where(and(live(orgId), inArray(nameIn(), wanted), but.length ? notInArray(devices.id, but) : undefined));
    return new Set(rows.map((row) => nameOfKey(row.key)));
  }

  /** Keeps what a person said of other names. What was known under one that is the same device, notes and findings too, goes with it. */
  protected async answer(tx: Tx, session: CurrentSession, device: { id: string; key: string; name: string }, answers: NonNullable<Answers>): Promise<Awaited<ReturnType<typeof moveDevice>>[]> {
    const { orgId, email } = session;
    const list = [...new Map(answers.map(({ name, same }) => [normalizeName(name), { name, same }])).entries()].filter(([key]) => key !== nameOfKey(device.key));
    const same = list.filter(([, entry]) => entry.same);
    await this.freeNames(tx, orgId, same.map(([key, { name }]) => ({ id: device.id, key, name })));
    if (same.length) {
      const used = await tx.select({ name: devices.name }).from(devices).where(and(live(orgId), inArray(devices.key, same.map(([key]) => key))));
      if (used.length) throw taken('name_in_use', used.map((row) => row.name));
    }
    await this.setAside(tx, orgId, same.map(([key]) => key));
    const moved = [];
    for (const [key, entry] of list) {
      await tx.insert(deviceNames).values({ orgId, deviceId: device.id, key, ...entry, by: email }).onConflictDoUpdate({ target: [deviceNames.deviceId, deviceNames.key], set: { ...entry, by: email, at: sql`now()` } });
      if (entry.same) moved.push(await moveDevice(tx, orgId, key, device.key, device.name));
    }
    if (same.length) await carryNotes(tx, orgId, [device.key]);
    return moved;
  }

  /** What the systems of its template know of a device, and which of them do not have it. */
  protected known(template: Definition, key: string, records: Records, intuneLoaded: boolean, eyes: Eyes) {
    const given = Object.fromEntries(Object.entries(givenBy(template, records)).filter(([field]) => mayShow(eyes, field)));
    return { given, missing: judge(template, { os: chooseOs(records).os, name: key }, (system) => Boolean(records[system]), intuneLoaded).missing };
  }

  /** The company's states, which nobody changes until the save ends. */
  protected async heldStates(tx: Tx, orgId: string): Promise<States> {
    await tx.execute(sql`select pg_advisory_xact_lock_shared(hashtext(${statesLock(orgId)}))`);
    return readStates(tx, orgId);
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
    const { dependsOn = before?.dependsOn ?? null } = input;
    const news = (dependsOn ?? []).filter((other) => !before?.dependsOn?.includes(other));
    if (news.length && (await tx.select({ id: devices.id }).from(devices).where(and(live(orgId), inArray(devices.id, news)))).length !== news.length) throw refuse('depends_unknown');
    const next: Kept = { ...input, person: eyes.states.frees(input.state) ? null : person, partOf: before?.partOf ?? null, dependsOn, values: mergeValues(before?.values ?? {}, input.values) };
    const lacking = newlyLacking(definitionOf(row), before, next, eyes);
    if (lacking.length) throw refuse('data_required', lacking);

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

  /** A state that asks for a document needs it, whoever asks and from wherever. */
  protected async disposal(tx: Tx, session: CurrentSession, states: States, rows: { id: string; name: string; from: DeviceState | null; to: DeviceState; proof: Proof | undefined }[]): Promise<Set<string>> {
    const lost = rows.filter((row) => row.to !== row.from && !states.offers(row.to)).map((row) => row.name);
    if (lost.length) throw new BadRequestException({ error: 'state_unknown', devices: lost });
    const sent = rows.filter((row) => states.asksDocument(row.to) && (row.proof || row.from !== row.to));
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

  /** The name of one in service, for another in service; and any Tag Ref, also of one in the trash, which may come back with it. */
  protected async refuseTaken(tx: Tx, orgId: string, list: Pick<DeviceInput, 'name' | 'tag' | 'state'>[], except: string[] = []): Promise<void> {
    const states = await readStates(tx, orgId);
    const keys = list.map((device) => normalizeName(device.name));
    const tags = list.flatMap((device) => (device.tag ? [device.tag.toLowerCase()] : []));
    const lowered = sql<string>`lower(${devices.tag})`;
    const same = and(eq(devices.orgId, orgId), except.length ? notInArray(devices.id, except) : undefined, or(inArray(nameIn(), keys), tags.length ? inArray(lowered, tags) : undefined));
    const found = await tx.select({ key: devices.key, tag: lowered, state: devices.state, deletedAt: devices.deletedAt }).from(devices).where(same);
    const usedKeys = new Set(found.filter((row) => !row.deletedAt && !states.frees(row.state)).map((row) => nameOfKey(row.key)));
    const names = list.filter((device) => !states.frees(device.state) && usedKeys.has(normalizeName(device.name))).map((device) => device.name);
    if (names.length) throw taken('name_in_use', names);
    const usedTags = new Set(found.filter((row) => !row.deletedAt).map((row) => row.tag));
    const tagged = list.filter((device) => device.tag && usedTags.has(device.tag.toLowerCase())).map((device) => device.name);
    if (tagged.length) throw taken('tag_in_use', tagged);
    const thrown = new Set(found.filter((row) => row.deletedAt).map((row) => row.tag));
    const waiting = list.filter((device) => device.tag && thrown.has(device.tag.toLowerCase())).map((device) => device.name);
    if (waiting.length) throw taken('tag_in_trash', waiting);
  }

  /** The rows as they are, held until the save ends, or refused when one is not the version the person was looking at. */
  protected async locked(tx: Tx, orgId: string, wanted: { id: string; version: number }[]): Promise<Row[]> {
    const versions = new Map(wanted.map((entry) => [entry.id, entry.version]));
    const rows = await tx.select().from(devices).where(and(live(orgId), inArray(devices.id, [...versions.keys()]))).orderBy(asc(devices.id)).for('update');
    if (rows.length !== versions.size) throw new NotFoundException({ error: 'not_found' });
    const changed = rows.filter((row) => row.version !== versions.get(row.id));
    if (changed.length) throw new ConflictException({ error: 'changed_since', devices: changed.map((row) => row.name) });
    return rows;
  }

  protected async save(tx: Tx, session: CurrentSession, list: Saving[], shared: Proof | undefined, requestId: string, action: 'edited' | 'undone' = 'edited'): Promise<Done> {
    const { orgId, email } = session;
    const states = await this.heldStates(tx, orgId);
    const alone = list.filter(({ row, next }) => next.dependsOn?.includes(row.id)).map(({ next }) => next.name);
    if (alone.length) throw new BadRequestException({ error: 'depends_itself', devices: alone });
    // Going back to a state needs no new document: the one that was there still says it.
    const gone = action === 'undone' ? list.filter(({ next }) => !states.has(next.state)).map(({ row }) => row.name) : [];
    if (gone.length) throw new BadRequestException({ error: 'state_unknown', devices: gone });
    const proved = action === 'undone' ? new Set<string>() : await this.disposal(tx, session, states, list.map(({ row, next, proof }) => ({ id: row.id, name: row.name, from: row.state, to: next.state, proof: proof ?? shared })));
    const all = action === 'undone' ? list : await this.disconnected(tx, orgId, states, list);
    const asked = new Set(list.map(({ row }) => row.id));
    const saved: Done['devices'] = [];
    const newName = ({ row, next }: Saving) => (normalizeName(next.name) === nameOfKey(row.key) ? null : normalizeName(next.name));
    const touched = all.flatMap((entry) => (newName(entry) ? [nameOfKey(entry.row.key), newName(entry)!] : entry.next.state !== entry.row.state ? [nameOfKey(entry.row.key)] : []));
    const several = await this.shared(tx, orgId, touched, all.map(({ row }) => row.id));
    const news = all.flatMap((entry) => newName(entry) ?? []);
    for (const name of news) if (news.filter((other) => other === name).length > 1) several.add(name);
    await this.setAside(tx, orgId, news);
    const renamed = new Set(all.filter(newName).map(({ row }) => row.id));
    await this.freeNames(tx, orgId, all.filter(newName).map(({ row, next }) => ({ id: row.id, key: normalizeName(next.name), name: next.name })));
    for (const { row, next, proof = shared, called } of all) {
      const changes: Change[] = [...changesOf(inputOf(row), next), ...(called ? [{ field: 'alsoCalled' as const, ...called }] : []), ...(proved.has(row.id) ? [{ field: 'disposalLink' as const, from: null, to: proof && 'url' in proof ? proof.url : proof?.name }] : [])];
      if (!changes.length) continue;
      const name = newName({ row, next });
      const key = !name ? row.key : several.has(name) ? aside(name, row.id) : name;
      const columns = { ...columnsOf(next), key };
      await tx.update(devices).set({ ...columns, version: row.version + 1, updatedBy: email, updatedAt: new Date() }).where(and(eq(devices.id, row.id), eq(devices.orgId, orgId)));
      const moved = key !== row.key ? await moveDevice(tx, orgId, row.key, key, next.name) : null;
      await tx.insert(deviceEvents).values({ orgId, deviceId: row.id, actor: email, action, changes, requestId });
      await audit(tx, { orgId, actor: email, action: action === 'undone' ? 'inventory.device.restored' : 'inventory.device.changed', target: row.id, detail: { fields: changes.map((change) => change.field), ...(moved ? { moved } : {}) }, requestId });
      saved.push({ id: row.id, version: row.version + 1 });
    }
    await this.settle(tx, orgId, touched, renamed);
    return { changed: saved.filter((entry) => asked.has(entry.id)).length, undo: requestId, devices: saved };
  }

  /** A device that is put away leaves the one it was on, and frees the ones it had. */
  protected async disconnected(tx: Tx, orgId: string, states: States, list: Saving[]): Promise<Saving[]> {
    const idle = new Set(list.filter(({ next }) => states.frees(next.state)).map(({ row }) => row.id));
    if (!idle.size) return list;
    const loose = await tx.select().from(devices).where(and(live(orgId), inArray(devices.partOf, [...idle]))).orderBy(asc(devices.id)).for('update');
    const here = new Set(list.map(({ row }) => row.id));
    return [
      ...list.map(({ row, next, ...rest }) => ({ ...rest, row, next: idle.has(row.id) || (next.partOf && idle.has(next.partOf)) ? { ...next, partOf: null } : next })),
      ...loose.filter((row) => !here.has(row.id)).map((row) => ({ row, next: { ...inputOf(row), partOf: null } })),
    ];
  }

  /** The devices that a filter leaves, with what is known of each. */
  protected async find(session: CurrentSession, filter: DeviceFilter) {
    const { orgId } = session;
    const [every, kinds, context, eyes] = await Promise.all([
      this.db.select().from(devices).where(eq(devices.orgId, orgId)).orderBy(sql`lower(${devices.name})`), this.db.select().from(templates).where(eq(templates.orgId, orgId)), this.context(orgId), this.eyes(this.db, session),
    ]);
    const { today, seenBy, known, intuneLoaded, sources } = context;
    const defined = new Map(kinds.map((row) => [row.id, definitionOf(row)]));
    const rows = every.filter((row) => !row.deletedAt);
    const graph = graphOf(every, eyes.states);
    const found = rows.map((row) => {
      const device = inputOf(row);
      const template = defined.get(row.templateId)!;
      const cells = writtenIn(device, (row.personId && eyes.people.get(row.personId)) || null, (id) => namedIn(graph, id));
      const { given, missing } = this.known(template, row.key, known.get(row.key) ?? {}, intuneLoaded, eyes);
      const out = eyes.states.isOut(row.state);
      const asked = { frees: eyes.states.frees(row.state), shows: (field: string) => mayShow(eyes, field) };
      return { row, facts: { device, cells, given, out, stillIn: out ? seenBy.get(row.key) ?? [] : [], recovery: recoveryOf(row.id, graph), warranty: out ? 'none' as const : warrantyState(warrantyEnds(row.boughtOn, row.warrantyYears), row.noticeDays, today), missing: out ? [] : missing, lacking: out ? [] : lackingIn(template, cells, given, asked) } };
    });
    return { all: found, found: found.filter(({ facts }) => passes(facts, filter, today)), eyes, graph, templates: defined, today, seenBy, sources };
  }

  /** Takes devices out of the register as if they had never been in it: only right after registering them, while nobody has touched them. */
  protected async unregister(tx: Tx, session: CurrentSession, rows: Row[], requestId: string): Promise<void> {
    const { orgId, email } = session;
    const ids = rows.map((row) => row.id);
    // Something attached or connected since is somebody's work, though the device itself has not changed.
    const [used] = await tx.select({ id: devicePapers.id }).from(devicePapers).where(and(eq(devicePapers.orgId, orgId), inArray(devicePapers.deviceId, ids), ne(devicePapers.kind, 'disposal'))).limit(1);
    const [parts] = await tx.select({ id: devices.id }).from(devices).where(and(live(orgId), inArray(devices.partOf, ids), notInArray(devices.id, ids))).limit(1);
    const leaning = await tx.select({ id: devices.id, dependsOn: devices.dependsOn }).from(devices).where(and(live(orgId), notInArray(devices.id, ids), sql`jsonb_array_length(${devices.dependsOn}) > 0`));
    if (used || parts || leaning.some((row) => row.dependsOn!.some((other) => ids.includes(other)))) throw new ConflictException({ error: 'changed_since' });
    await tx.delete(devices).where(and(live(orgId), inArray(devices.id, ids)));
    await this.settle(tx, orgId, rows.map((row) => nameOfKey(row.key)));
    await audit(tx, { orgId, actor: email, action: 'inventory.device.unregistered', detail: { devices: ids.length }, requestId });
  }

  /** Registers the devices, all of them or none and which ones are in the way. */
  protected async register(tx: Tx, session: CurrentSession, input: { devices: (DeviceInput & ProofInput & { answers?: Answers })[] } & ProofInput, requestId: string): Promise<{ id: string; version: number }[]> {
    const { orgId, email } = session;
    const names = twice(input.devices, (device) => normalizeName(device.name));
    if (names.length) throw taken('name_in_use', names);
    const tags = twice(input.devices, (device) => device.tag.toLowerCase());
    if (tags.length) throw taken('tag_in_use', tags);
    await this.refuseTemplates(tx, orgId, input.devices);
    await this.refuseTaken(tx, orgId, input.devices);
    await this.freeNames(tx, orgId, input.devices.map(({ name }) => ({ key: normalizeName(name), name })));
    const eyes = await this.eyes(tx, session);
    const today = todayIn(await zoneOf(tx, orgId));
    const kept: Kept[] = [];
    for (const device of input.devices) kept.push(await this.keep(tx, session, device, null, eyes, today));
    const several = await this.shared(tx, orgId, kept.map((device) => normalizeName(device.name)));
    await this.setAside(tx, orgId, kept.map((device) => normalizeName(device.name)));
    const made = await tx.insert(devices).values(kept.map((device) => {
      const [id, columns] = [randomUUID(), columnsOf(device)];
      return { ...columns, id, orgId, key: several.has(columns.key) ? aside(columns.key, id) : columns.key, createdBy: email, updatedBy: email };
    })).returning({ id: devices.id, key: devices.key, name: devices.name, state: devices.state, version: devices.version });
    await this.settle(tx, orgId, several);
    const keys = new Map(several.size ? (await tx.select({ id: devices.id, key: devices.key }).from(devices).where(and(live(orgId), inArray(devices.id, made.map((row) => row.id))))).map((row) => [row.id, row.key]) : []);
    const rows = made.map((row) => ({ ...row, key: keys.get(row.id) ?? row.key }));
    const answers = new Map(input.devices.map((device) => [normalizeName(device.name), device.answers ?? []]));
    for (const row of rows) if (answers.get(nameOfKey(row.key))?.length) await this.answer(tx, session, row, answers.get(nameOfKey(row.key))!);
    await carryNotes(tx, orgId, rows.map((row) => row.key));
    const states = await this.heldStates(tx, orgId);
    const proofs = new Map(input.devices.map((device) => [normalizeName(device.name), proofOf(device) ?? proofOf(input)]));
    await this.disposal(tx, session, states, rows.map((row) => ({ id: row.id, name: row.name, from: null, to: row.state, proof: proofs.get(normalizeName(row.name)) })));
    await tx.insert(deviceEvents).values(rows.map((row) => ({ orgId, deviceId: row.id, actor: email, action: 'created' as const, changes: [], requestId })));
    await audit(tx, { orgId, actor: email, action: 'inventory.device.created', ...(rows.length === 1 ? { target: rows[0]!.id } : {}), detail: { devices: rows.length }, requestId });
    return rows.map(({ id, version }) => ({ id, version }));
  }
}
