import { Body, ConflictException, Controller, Get, HttpCode, Inject, NotFoundException, Post } from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import type { Jobs } from '@platform/jobs';
import { and, asc, eq, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { askTechnical } from './ask-technical.js';
import { type Known, type Match, REASONS } from './duplicates.js';
import { manifest } from './manifest.js';
import { aside, holds, nameOfKey } from './names.js';
import { normalizeName } from './normalize.js';
import { changesOf, type Done, type Duplicates, type Kept, type Leaving } from './register.js';
import { inputOf, orTaken, RegisterWriter, type Row, type Saving, type Tx } from './register-writer.js';
import { moveNotes } from './register-store.js';
import { deviceEvents, deviceNames, devicePapers, devices, live } from './schema.js';
import { currentRecords, readStates } from './store.js';
import type { States } from './states.js';

/** More than these at once are not looked over; the rest come as they are answered. */
const SHOWN = 100;
const version = z.number().int().min(1);
const sameSchema = z.object({
  /** The device that stays. */
  id: z.uuid(), version,
  /** The other name, or the other device when it is registered too. */
  other: z.object({ name: z.string().trim().min(1).max(200).refine((value) => normalizeName(value) !== '', 'invalid_name'), id: z.uuid().optional(), version: version.optional() }),
  same: z.boolean(),
}).refine(({ other }) => !other.id || other.version, 'version_required');

/** What one device has and, where it says nothing, what the other said. */
export function together(stays: Kept, goes: Kept, ids: { stays: string; goes: string }, states: States): Kept {
  const free = states.frees(stays.state);
  const bought = stays.boughtOn ? stays : goes;
  const needs = stays.dependsOn ?? goes.dependsOn;
  const note = [stays.note, goes.note === stays.note ? '' : goes.note].filter(Boolean).join('\n');
  const partOf = free ? null : [stays.partOf, goes.partOf].find((whole) => whole && whole !== ids.goes && whole !== ids.stays) ?? null;
  return {
    ...stays, tag: stays.tag || goes.tag, serial: stays.serial || goes.serial, maker: stays.maker || goes.maker, model: stays.model || goes.model, owner: stays.owner || goes.owner,
    boughtOn: bought.boughtOn, warrantyYears: bought.warrantyYears, noticeDays: bought.noticeDays, ips: [...new Set([...stays.ips, ...goes.ips])].slice(0, 50), note: note.length > 5000 ? stays.note : note,
    person: free ? null : stays.person ?? goes.person, partOf, dependsOn: needs && [...new Set(needs)].filter((id) => id !== ids.goes && id !== ids.stays).sort(), values: { ...goes.values, ...stays.values },
  };
}

/** The devices that may be written twice, and what a person says of them. */
@Controller('api/inventory')
@RequiresModule(manifest.id)
export class DuplicatesController extends RegisterWriter {
  constructor(@Inject(DB) db: Db, @Inject(JOBS) private readonly jobs: Jobs) {
    super(db);
  }

  /** Each registered device beside the one it may be, registered too or only known by the systems, but for the ones already answered. */
  private async pairs(orgId: string) {
    const [everyone, answered, states] = await Promise.all([
      this.everyone(this.db, orgId), this.db.select({ id: deviceNames.deviceId, key: deviceNames.key, same: deviceNames.same }).from(deviceNames).where(eq(deviceNames.orgId, orgId)), readStates(this.db, orgId),
    ]);
    // What was said of a name holds for the device that it turned out to be.
    const keyOf = new Map(everyone.all.map((one) => [one.id, one.key]));
    const whose = new Map(answered.filter(({ same }) => same).map(({ id, key }) => [key, keyOf.get(id)]));
    const said = new Set(answered.filter(({ same }) => !same).map(({ id, key }) => `${id} ${whose.get(key) ?? key}`));
    const pairs: ({ device: Known } & Match)[] = [];
    const both = new Set<string>();
    for (const device of everyone.all) {
      if (!device.id) continue;
      for (const match of everyone.find(device)) {
        const { other } = match;
        if (said.has(`${device.id} ${other.key}`) || (other.id && (said.has(`${device.id} ${aside(nameOfKey(other.key), other.id)}`) || said.has(`${other.id} ${device.key}`) || said.has(`${other.id} ${aside(nameOfKey(device.key), device.id)}`))) || both.has(`${other.key} ${device.key}`)) continue;
        both.add(`${device.key} ${other.key}`);
        pairs.push({ device, ...match });
      }
    }
    const out = (one: Known) => states.isOut(everyone.sideOf(one).state);
    const open = pairs.filter(({ device, other }) => !(out(device) && other.id && out(other)));
    return { everyone, open: open.sort((a, b) => REASONS.indexOf(a.reasons[0]!) - REASONS.indexOf(b.reasons[0]!) || a.device.name.localeCompare(b.device.name)) };
  }

  @Get('devices/duplicates')
  @Permission('inventory.devices.write')
  async duplicates(@Session() session: CurrentSession): Promise<Duplicates> {
    const { everyone, open } = await this.pairs(session.orgId);
    return { total: open.length, pairs: open.slice(0, SHOWN).map(({ device, other, reasons }) => ({ device: everyone.sideOf(device), other: everyone.sideOf(other), reasons })) };
  }

  /** How far the company is from not needing Location Logic. */
  @Get('origin/leaving')
  @Permission('inventory.manage')
  async leaving(@Session() session: CurrentSession): Promise<Leaving> {
    const { orgId } = session;
    const [{ open }, sources, registered] = await Promise.all([this.pairs(orgId), currentRecords(this.db, orgId), this.db.select({ key: devices.key }).from(devices).where(live(orgId))]);
    const list = sources.find((entry) => entry.source === 'locationLogic')?.records;
    const here = new Set(registered.map((row) => row.key));
    return { listed: list?.length ?? null, pending: list?.filter((record) => !here.has(record.name)).length ?? 0, duplicates: open.length };
  }

  /** Whether another name is this device too, or another one. Two that are registered become the one that stays, with what both had. */
  @Post('devices/same')
  @HttpCode(200)
  @Permission('inventory.devices.write')
  async same(@Body(new Validate(sameSchema)) input: z.infer<typeof sameSchema>, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Done> {
    const { orgId } = session;
    const key = normalizeName(input.other.name);
    const done = await orTaken(this.db.transaction(async (tx) => {
      const rows = await this.locked(tx, orgId, [input, ...(input.same && input.other.id ? [{ id: input.other.id, version: input.other.version! }] : [])]);
      const stays = rows.find((row) => row.id === input.id)!;
      if (key === nameOfKey(stays.key) && !input.other.id) throw new NotFoundException({ error: 'not_found' });
      const goes = rows.find((row) => row.id !== input.id);
      if (goes && nameOfKey(goes.key) !== key) throw new ConflictException({ error: 'changed_since', devices: [goes.name] });
      if (goes) return this.join(tx, session, stays, goes, requestId);
      if (input.other.id) {
        const [other] = await tx.select({ key: devices.key }).from(devices).where(and(live(orgId), eq(devices.id, input.other.id)));
        if (!other || nameOfKey(other.key) !== key) throw new NotFoundException({ error: 'not_found' });
        // A name that both have, or that somebody else holds, does not say which one was meant.
        if (key === nameOfKey(stays.key) || !holds(other.key)) {
          await tx.insert(deviceNames).values({ orgId, deviceId: stays.id, key: aside(key, input.other.id), name: input.other.name, same: false, by: session.email }).onConflictDoNothing();
          await audit(tx, { orgId, actor: session.email, action: 'inventory.device.told_apart', target: stays.id, detail: { registered: true }, requestId });
          return { changed: 0, undo: requestId, devices: [] };
        }
      }
      const [held] = await tx.select().from(deviceNames).where(and(eq(deviceNames.orgId, orgId), eq(deviceNames.deviceId, stays.id), eq(deviceNames.key, key)));
      const moved = await this.answer(tx, session, stays, [{ name: held?.name ?? input.other.name, same: input.same }]);
      await audit(tx, { orgId, actor: session.email, action: input.same ? 'inventory.device.joined' : 'inventory.device.told_apart', target: stays.id, detail: { registered: false, moved }, requestId });
      // That two are different changes neither of them, unless they were taken for one.
      if (!input.same && !held?.same) return { changed: 0, undo: requestId, devices: [] };
      return this.save(tx, session, [{ row: stays, next: inputOf(stays), called: input.same ? { from: null, to: input.other.name } : { from: held!.name, to: null } }], undefined, requestId);
    }));
    await askTechnical(this.jobs, orgId, requestId);
    return done;
  }

  /** Everything the one that goes had, and its history, passes to the one that stays. */
  private async join(tx: Tx, session: CurrentSession, stays: Row, goes: Row, requestId: string): Promise<Done> {
    const { orgId, email } = session;
    const states = await this.heldStates(tx, orgId);
    const next = together(inputOf(stays), inputOf(goes), { stays: stays.id, goes: goes.id }, states);
    const tied = await tx.select().from(devices).where(and(live(orgId), or(eq(devices.partOf, goes.id), sql`${devices.dependsOn} @> ${JSON.stringify([goes.id])}::jsonb`))).orderBy(asc(devices.id)).for('update');
    // What the one that stays is connected to cannot be connected to it.
    const above = new Set<string>();
    for (let up = next.partOf; up && !above.has(up);) {
      above.add(up);
      up = (await tx.select({ partOf: devices.partOf }).from(devices).where(and(eq(devices.id, up), live(orgId))))[0]?.partOf ?? null;
    }
    const others = tied.filter((row) => row.id !== stays.id && row.id !== goes.id).map((row): Saving => {
      const now = inputOf(row);
      return { row, next: {
        ...now, partOf: now.partOf !== goes.id ? now.partOf : states.frees(stays.state) || above.has(row.id) ? null : stays.id,
        dependsOn: now.dependsOn && [...new Set(now.dependsOn.map((id) => (id === goes.id ? stays.id : id)))].sort(),
      } };
    });

    const mine = { orgId, deviceId: stays.id };
    await tx.update(devicePapers).set(mine).where(and(eq(devicePapers.orgId, orgId), eq(devicePapers.deviceId, goes.id)));
    await tx.update(deviceEvents).set(mine).where(and(eq(deviceEvents.orgId, orgId), eq(deviceEvents.deviceId, goes.id)));
    const names = await tx.select().from(deviceNames).where(and(eq(deviceNames.orgId, orgId), eq(deviceNames.deviceId, goes.id)));
    await tx.delete(devices).where(and(live(orgId), eq(devices.id, goes.id)));
    // One name for both is no other name, and one that somebody else holds is not its own.
    const another = holds(goes.key) && goes.key !== nameOfKey(stays.key);
    if (!another) await moveNotes(tx, orgId, goes.key, stays.key, stays.name);
    // What only one of the two said is another device is not said of both; the names it had stay its own.
    const moved = await this.answer(tx, session, stays, [...names.filter((row) => row.same), ...(another ? [{ name: goes.name }] : [])].map(({ name }) => ({ name, same: true })));
    await tx.insert(deviceEvents).values({ ...mine, actor: email, action: 'joined', changes: changesOf(inputOf(goes), next), requestId });
    await audit(tx, { orgId, actor: email, action: 'inventory.device.joined', target: stays.id, detail: { registered: true, gone: goes.id, moved }, requestId });
    const done = await this.save(tx, session, [{ row: stays, next, ...(another ? { called: { from: null, to: goes.name } } : {}) }, ...others], undefined, requestId);
    // It has more than it had, even when nothing of what it says changed: what was read or could be undone before no longer holds.
    if (!done.devices.some(({ id }) => id === stays.id)) await tx.update(devices).set({ version: stays.version + 1, updatedBy: email, updatedAt: new Date() }).where(and(live(orgId), eq(devices.id, stays.id)));
    await this.settle(tx, orgId, [nameOfKey(stays.key)]);
    return done;
  }
}
