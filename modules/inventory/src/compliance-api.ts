import { Body, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { audit, resolveAlert, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, count, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { type Compliance, COMPLIANCE_KEY, complianceSchema, type ComplianceView, type Erased, KEEP_YEARS, keptSince, type PersonRow } from './compliance.js';
import { leftService, nextReview, readCompliance, REVIEW_ALERT } from './compliance-store.js';
import { filterSchema, needsSomething } from './device-list.js';
import { isPersonal } from './known.js';
import { manifest } from './manifest.js';
import { inputOf, RegisterWriter } from './register-writer.js';
import { deviceEvents, devices, people, reviews } from './schema.js';
import { zoneOf } from './store.js';
import { todayIn } from './warranty.js';

const MENTIONED = 50;

/** How the register is kept in order: who goes over it, how long it is kept, and the people in it. */
@Controller('api/inventory')
@RequiresModule(manifest.id)
export class ComplianceController extends RegisterWriter {
  constructor(@Inject(DB) db: Db) {
    super(db);
  }

  @Get('compliance')
  @Permission('inventory.manage')
  async compliance(@Session() { orgId }: CurrentSession): Promise<ComplianceView> {
    const [settings, zone, rows, left] = await Promise.all([
      readCompliance(this.db, orgId), zoneOf(this.db, orgId), this.db.select().from(reviews).where(eq(reviews.orgId, orgId)).orderBy(desc(reviews.at)).limit(20), leftService(this.db, orgId),
    ]);
    const due = await nextReview(this.db, orgId, settings.reviewMonths, zone);
    const now = new Date();
    return {
      ...settings, due, late: due !== null && due <= todayIn(zone, now),
      reviews: rows.map(({ at, by, inService, needs, out, note }) => ({ at: at.toISOString(), by, inService, needs, out, note })),
      leaving: Object.fromEntries(KEEP_YEARS.map((years) => [years, years ? left.filter((row) => row.at < keptSince(now, years)).length : 0])),
    };
  }

  @Put('compliance')
  @Permission('inventory.manage')
  async setCompliance(@Body(new Validate(complianceSchema)) input: Compliance, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<ComplianceView> {
    await writeSetting(this.db, session.orgId, COMPLIANCE_KEY, input);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.compliance.changed', detail: input, requestId });
    return this.compliance(session);
  }

  /** Writes that someone went over the register, with what it held that day. */
  @Post('compliance/reviews')
  @HttpCode(200)
  @Permission('inventory.manage')
  async review(@Body(new Validate(z.object({ note: z.string().trim().max(2000).default('') }))) { note }: { note: string }, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<ComplianceView> {
    const { orgId, email } = session;
    const { all } = await this.find(session, filterSchema.parse({}));
    if (!all.length) throw new NotFoundException({ error: 'register_empty' });
    const out = all.filter(({ facts }) => facts.out).length;
    const held = { inService: all.length - out, needs: all.filter(({ facts }) => needsSomething(facts)).length, out };
    await this.db.transaction(async (tx) => {
      const [row] = await tx.insert(reviews).values({ orgId, by: email, ...held, note }).returning({ id: reviews.id });
      await audit(tx, { orgId, actor: email, action: 'inventory.register.reviewed', target: row!.id, detail: held, requestId });
      await resolveAlert(tx, orgId, { key: REVIEW_ALERT }, email);
    });
    return this.compliance(session);
  }

  @Get('people')
  @Permission('inventory.manage')
  async list(@Session() session: CurrentSession): Promise<PersonRow[]> {
    this.refuseBlind(session);
    return this.db.select({ id: people.id, name: people.name, email: people.email, devices: count(devices.id) }).from(people).leftJoin(devices, eq(devices.personId, people.id))
      .where(eq(people.orgId, session.orgId)).groupBy(people.id).orderBy(sql`lower(${people.name})`);
  }

  /**
   * Erases a person. Their devices stay free and the history stands, naming nobody. The personal data that the history of those devices keeps
   * goes too: which of it was theirs is not known, so none is left.
   */
  @Delete('people/:id')
  @Permission('inventory.manage')
  async erase(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<Erased> {
    this.refuseBlind(session);
    const { orgId, email } = session;
    return this.db.transaction(async (tx) => {
      const [person] = await tx.select().from(people).where(and(eq(people.id, id), eq(people.orgId, orgId))).for('update');
      if (!person) throw new NotFoundException({ error: 'not_found' });
      const { own } = await this.eyes(tx, session);
      const personal = (field: string) => field.startsWith('values.') && isPersonal(field.slice('values.'.length), own);
      const names = (side: 'from' | 'to') => sql`${deviceEvents.changes} @> ${JSON.stringify([{ field: 'person', [side]: id }])}::jsonb`;
      const past = () => tx.selectDistinct({ id: deviceEvents.deviceId }).from(deviceEvents).where(and(eq(deviceEvents.orgId, orgId), or(names('from'), names('to'))));
      // One they gave back, which nobody has now, may still say something of theirs.
      const rowsOf = (rows: { id: string }[]) => rows.map((row) => row.id);
      const theirs = await tx.select().from(devices).where(and(eq(devices.orgId, orgId), or(eq(devices.personId, id), and(isNull(devices.personId), inArray(devices.id, rowsOf(await past())))))).orderBy(devices.id).for('update');
      const held = theirs.filter((row) => row.personId === id);
      await this.save(tx, session, theirs.filter((row) => row.personId === id || Object.keys(row.values).some((field) => personal(`values.${field}`))).map((row) => {
        const before = inputOf(row);
        return { row, next: { ...before, person: null, values: Object.fromEntries(Object.entries(before.values).filter(([field]) => !personal(`values.${field}`))) } };
      }), undefined, requestId);

      const had = rowsOf(await past());
      if (had.length) {
        for (const event of await tx.select().from(deviceEvents).where(and(eq(deviceEvents.orgId, orgId), inArray(deviceEvents.deviceId, had)))) {
          if (!event.changes.some((change) => personal(change.field))) continue;
          await tx.update(deviceEvents).set({ changes: event.changes.map((change) => (personal(change.field) ? { field: change.field, from: null, to: null, hidden: true } : change)) }).where(eq(deviceEvents.id, event.id));
        }
      }
      await tx.delete(people).where(and(eq(people.id, id), eq(people.orgId, orgId)));
      await audit(tx, { orgId, actor: email, action: 'inventory.person.erased', target: id, detail: { devices: held.length }, requestId });

      // Handed on to someone else, whose the personal data in it is only a person can tell.
      const inherited = new Set(had);
      const words = [person.name, person.email].filter(Boolean).map((word) => word.toLowerCase());
      const rows = await tx.select().from(devices).where(eq(devices.orgId, orgId)).orderBy(sql`lower(${devices.name})`);
      const mentioned = rows.filter((row) => { const written = [row.name, row.note, row.owner, row.place, row.deletedNote ?? '', ...Object.values(row.values)].join('\n').toLowerCase(); return words.some((word) => written.includes(word)) || (inherited.has(row.id) && Object.keys(row.values).some((field) => personal(`values.${field}`))); });
      return { freed: held.length, mentioned: mentioned.slice(0, MENTIONED).map((row) => row.name) };
    });
  }

  private refuseBlind(session: CurrentSession): void {
    if (!session.permissions.includes('inventory.people.read')) throw new ForbiddenException({ error: 'people_hidden' });
  }
}
