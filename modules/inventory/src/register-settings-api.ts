import { randomUUID } from 'node:crypto';
import { BadRequestException, Body, Controller, Inject, Put } from '@nestjs/common';
import { audit, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { eq, sql } from 'drizzle-orm';
import { manifest } from './manifest.js';
import { RECOVERY_KEY, type Targets, targetsSchema } from './recovery.js';
import { statesLock } from './register-writer.js';
import { devices } from './schema.js';
import { problemOfStates, STATES_KEY, type StateDef, type StateInput, statesSchema } from './states.js';
import { readStates } from './store.js';

/** What a company decides once for all its devices: their states, and how soon each category has to be back. Read with the lists of the form. */
@Controller('api/inventory')
@RequiresModule(manifest.id)
export class RegisterSettingsController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Put('states')
  @Permission('inventory.manage')
  async setStates(@Body(new Validate(statesSchema)) input: { states: StateInput[] }, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ ok: true }> {
    const { orgId, email } = session;
    await this.db.transaction(async (tx) => {
      // Nobody puts a device in a state while it is being taken away.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${statesLock(orgId)}))`);
      const used = new Set((await tx.selectDistinct({ state: devices.state }).from(devices).where(eq(devices.orgId, orgId))).map((row) => row.state));
      const error = problemOfStates(input.states, (await readStates(tx, orgId)).list, used);
      if (error) throw new BadRequestException({ error });
      const states: StateDef[] = input.states.map((state) => ({ ...state, id: state.id ?? randomUUID() }));
      await writeSetting(tx, orgId, STATES_KEY, states);
      await audit(tx, { orgId, actor: email, action: 'inventory.states.changed', target: STATES_KEY, detail: { states: states.length, withDocument: states.filter((state) => state.document).length, hidden: states.filter((state) => state.hidden).length }, requestId });
    });
    return { ok: true };
  }

  @Put('recovery')
  @Permission('inventory.manage')
  async setTargets(@Body(new Validate(targetsSchema)) input: Targets, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ ok: true }> {
    await this.db.transaction(async (tx) => {
      await writeSetting(tx, session.orgId, RECOVERY_KEY, input);
      await audit(tx, { orgId: session.orgId, actor: session.email, action: 'inventory.recovery.changed', target: RECOVERY_KEY, detail: input, requestId });
    });
    return { ok: true };
  }
}
