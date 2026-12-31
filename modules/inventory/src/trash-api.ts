import { Body, ConflictException, Controller, Get, HttpCode, Inject, NotFoundException, Post, Query } from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import type { Jobs } from '@platform/jobs';
import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { askTechnical } from './ask-technical.js';
import { manifest } from './manifest.js';
import { PAGE_SIZE } from './model.js';
import { normalizeName } from './normalize.js';
import { type Change, deviceSchema, type Trash } from './register.js';
import { readCompliance } from './compliance-store.js';
import { keptUntil } from './compliance.js';
import { aside, nameOfKey } from './names.js';
import { inputOf, orTaken, RegisterWriter, type Row, taken, twice, type Tx } from './register-writer.js';
import { deviceEvents, devices, live } from './schema.js';

const chosen = z.array(z.object({ id: z.uuid(), version: z.number().int().min(1) })).min(1).max(500);
const deleteSchema = z.object({ devices: chosen, note: z.string().trim().min(1).max(1000) });
/** Under another name or in another state, for one whose name somebody in service has now. */
const recoverSchema = z.object({ devices: chosen, as: z.object({ name: deviceSchema.shape.name.optional(), state: deviceSchema.shape.state.unwrap().optional() }).optional() }).refine(({ devices: list, as }) => !as || list.length === 1, 'one_at_a_time');
const tagSchema = z.object({ id: z.uuid(), version: z.number().int().min(1) });
const listSchema = z.object({ q: z.string().trim().max(200).catch(''), page: z.coerce.number().int().min(1).catch(1) });

/** Deletes registered devices into a trash, from which they come back as they were. */
@Controller('api/inventory')
@RequiresModule(manifest.id)
export class TrashController extends RegisterWriter {
  constructor(@Inject(DB) db: Db, @Inject(JOBS) private readonly jobs: Jobs) {
    super(db);
  }

  @Get('devices/trash')
  @Permission('inventory.devices.write')
  async list(@Session() { orgId }: CurrentSession, @Query(new Validate(listSchema)) { q, page }: z.infer<typeof listSchema>): Promise<Trash> {
    const rows = await this.db.select().from(devices).where(and(eq(devices.orgId, orgId), isNotNull(devices.deletedAt))).orderBy(desc(devices.deletedAt), sql`lower(${devices.name})`);
    const { keepYears } = await readCompliance(this.db, orgId);
    const found = rows.filter((row) => [row.name, row.serial, row.tag, row.deletedNote, row.deletedBy].join('\n').toLowerCase().includes(q.toLowerCase()));
    return {
      items: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((row) => ({
        id: row.id, version: row.version, name: row.name, template: row.templateId, serial: row.serial, tag: row.tag, place: row.place, state: row.state, until: keptUntil(row.deletedAt!, keepYears)?.toISOString() ?? null, by: row.deletedBy!, at: row.deletedAt!.toISOString(), note: row.deletedNote!,
      })), total: found.length, page, pageSize: PAGE_SIZE,
    };
  }

  /** All of them or none. What was connected to them is left free. */
  @Post('devices/delete')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async remove(@Body(new Validate(deleteSchema)) { devices: wanted, note }: z.infer<typeof deleteSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ deleted: number }> {
    const { orgId, email } = session;
    return this.db.transaction(async (tx) => {
      const rows = await this.locked(tx, orgId, wanted);
      const ids = rows.map((row) => row.id);
      const loose = (await tx.select().from(devices).where(and(live(orgId), inArray(devices.partOf, ids))).orderBy(asc(devices.id)).for('update')).filter((row) => !ids.includes(row.id));
      await this.save(tx, session, loose.map((row) => ({ row, next: { ...inputOf(row), partOf: null } })), undefined, requestId);
      for (const row of rows) {
        const changes: Change[] = [{ field: 'reason', from: null, to: note }, ...(row.partOf ? [{ field: 'partOf' as const, from: row.partOf, to: null }] : [])];
        await tx.update(devices).set({ partOf: null, version: row.version + 1, updatedBy: email, updatedAt: new Date(), deletedAt: new Date(), deletedBy: email, deletedNote: note }).where(and(eq(devices.id, row.id), live(orgId)));
        await tx.insert(deviceEvents).values({ orgId, deviceId: row.id, actor: email, action: 'deleted', changes, requestId });
        await audit(tx, { orgId, actor: email, action: 'inventory.device.deleted', target: row.id, requestId });
      }
      await this.settle(tx, orgId, rows.map((row) => nameOfKey(row.key)));
      return { deleted: rows.length };
    });
  }

  /** For another device to have it: the one in the trash keeps in its history that it was its own. */
  @Post('devices/trash/tag')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async freeTag(@Body(new Validate(tagSchema)) input: z.infer<typeof tagSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ ok: true }> {
    const { orgId } = session;
    await this.db.transaction(async (tx) => {
      const [row] = await this.thrown(tx, orgId, [input]);
      await this.save(tx, session, [{ row: row!, next: { ...inputOf(row!), tag: '' } }], undefined, requestId);
    });
    return { ok: true };
  }

  /** The ones in the trash, held until the save ends, or refused when one is not the version the person was looking at. */
  private async thrown(tx: Tx, orgId: string, wanted: { id: string; version: number }[]): Promise<Row[]> {
    const versions = new Map(wanted.map((entry) => [entry.id, entry.version]));
    const rows = await tx.select().from(devices).where(and(eq(devices.orgId, orgId), isNotNull(devices.deletedAt), inArray(devices.id, [...versions.keys()]))).orderBy(asc(devices.id)).for('update');
    if (rows.length !== versions.size) throw new NotFoundException({ error: 'not_found' });
    const changed = rows.filter((row) => row.version !== versions.get(row.id));
    if (changed.length) throw new ConflictException({ error: 'changed_since', devices: changed.map((row) => row.name) });
    return rows;
  }

  /** Back to the list as they were, with what was connected to them when nobody has connected it since. Two in service cannot have one name: then it comes back under another, or kept. */
  @Post('devices/recover')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async recover(@Body(new Validate(recoverSchema)) { devices: wanted, as }: z.infer<typeof recoverSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ recovered: number }> {
    const { orgId, email } = session;
    const recovered = await orTaken(this.db.transaction(async (tx) => {
      const rows = await this.thrown(tx, orgId, wanted);
      const { states } = await this.eyes(tx, session);
      const next = (row: Row) => { const state = as?.state ?? row.state; return { ...inputOf(row), name: as?.name ?? row.name, state, person: states.frees(state) ? null : row.personId }; };
      const names = twice(rows.filter((row) => !states.frees(next(row).state)), (row) => normalizeName(row.name));
      if (names.length) throw taken('name_in_use', names);
      await this.refuseTaken(tx, orgId, rows.map(next), rows.map((row) => row.id));

      const ids = rows.map((row) => row.id);
      const out = { deletedAt: null, deletedBy: null, deletedNote: null };
      const events = await tx.select().from(deviceEvents).where(and(eq(deviceEvents.orgId, orgId), eq(deviceEvents.action, 'deleted'), inArray(deviceEvents.deviceId, ids))).orderBy(asc(deviceEvents.at));
      const last = new Map(events.map((event) => [event.deviceId, event]));
      await this.setAside(tx, orgId, rows.map((row) => row.key));
      const now: Row[] = [];
      for (const row of rows) {
        const [back] = await tx.update(devices).set({ ...out, key: aside(nameOfKey(row.key), row.id), version: row.version + 1, updatedBy: email, updatedAt: new Date() }).where(and(eq(devices.id, row.id), eq(devices.orgId, orgId))).returning();
        now.push(back!);
        await tx.insert(deviceEvents).values({ orgId, deviceId: row.id, actor: email, action: 'recovered', changes: [], requestId });
        await audit(tx, { orgId, actor: email, action: 'inventory.device.recovered', target: row.id, requestId });
      }
      await this.save(tx, session, now.map((row) => ({ row, next: next(row) })), undefined, requestId);
      await this.settle(tx, orgId, now.map((row) => normalizeName(next(row).name)));
      await this.reconnect(tx, session, now, last, requestId);
      return rows.length;
    }));
    await askTechnical(this.jobs, orgId, requestId);
    return { recovered };
  }

  /** What each was connected to, and what was connected to it, as the deletion wrote it down. Only what is in use and free. */
  private async reconnect(tx: Tx, session: CurrentSession, back: Row[], last: Map<string, typeof deviceEvents.$inferSelect>, requestId: string): Promise<void> {
    const { orgId } = session;
    const states = await this.heldStates(tx, orgId);
    const wholeOf = (event: { changes: Change[] }) => event.changes.find((change) => change.field === 'partOf')?.from as string | undefined;
    const wanted = new Map(back.flatMap((row) => { const whole = wholeOf(last.get(row.id)!); return whole ? [[row.id, whole] as const] : []; }));
    for (const row of back) {
      const freed = await tx.select().from(deviceEvents).where(and(eq(deviceEvents.orgId, orgId), eq(deviceEvents.requestId, last.get(row.id)!.requestId), eq(deviceEvents.action, 'edited')));
      for (const event of freed) if (wholeOf(event) === row.id) wanted.set(event.deviceId, row.id);
    }
    if (!wanted.size) return;
    const near = new Map((await tx.select().from(devices).where(and(live(orgId), inArray(devices.id, [...wanted.keys(), ...wanted.values()]))).orderBy(asc(devices.id)).for('update')).map((row) => [row.id, row]));
    const inUse = (id: string) => { const row = near.get(id); return row && !states.frees(row.state) ? row : undefined; };
    const joined = new Map<string, string>();
    // What it was connected to may be, since then, on something that was connected to it.
    const under = async (whole: string, part: string) => {
      const seen = new Set<string>();
      for (let up: string | null | undefined = whole; up && !seen.has(up);) {
        if (up === part) return true;
        seen.add(up);
        up = joined.get(up) ?? (await tx.select({ partOf: devices.partOf }).from(devices).where(and(live(orgId), eq(devices.id, up))))[0]?.partOf;
      }
      return false;
    };
    for (const [part, whole] of wanted) if (inUse(part) && !inUse(part)!.partOf && inUse(whole) && !(await under(whole, part))) joined.set(part, whole);
    await this.save(tx, session, [...joined].map(([part, whole]) => ({ row: near.get(part)!, next: { ...inputOf(near.get(part)!), partOf: whole } })), undefined, requestId);
  }
}
