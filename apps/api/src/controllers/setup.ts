import { directoryOrganizations } from '../directory-sign-in.js';
import { requireStrongPassword } from '../security.js';
import { setRoleGroup } from '../groups.js';
import { Body, ConflictException, Controller, ForbiddenException, Get, Inject, Post } from '@nestjs/common';
import { type SetupInput, setupSchema } from '@platform/contracts';
import { audit, type Config, hashPassword, sameText } from '@platform/core';
import { DB, Public, RequestId, Validate } from '@platform/core/nest';
import { type Db, organizations, users } from '@platform/db';
import { sql } from 'drizzle-orm';
import { CONFIG } from '../context.js';
import { needsSetup, readSetupCode, removeSetupCode } from '../setup-code.js';

@Controller('api/setup')
export class SetupController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(CONFIG) private readonly config: Config) {}

  @Get()
  @Public()
  async status() {
    return { needsSetup: await needsSetup(this.db), directory: (await directoryOrganizations(this.db)).length > 0 };
  }

  @Post()
  @Public()
  async setup(@Body(new Validate(setupSchema)) input: SetupInput, @RequestId() requestId: string) {
    if (!(await needsSetup(this.db))) throw new ConflictException({ error: 'already_set_up' });
    if (!sameText(input.code, await readSetupCode(this.config.DATA_DIR))) throw new ForbiddenException({ error: 'wrong_setup_code' });
    requireStrongPassword(input.password, input.email);
    const passwordHash = await hashPassword(input.password);
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('platform.setup'))`);
      if (!(await needsSetup(tx))) throw new ConflictException({ error: 'already_set_up' });
      const [organization] = await tx.insert(organizations).values({ name: input.organizationName }).returning();
      const [admin] = await tx.insert(users).values({ orgId: organization!.id, email: input.email, displayName: input.displayName, passwordHash, role: 'admin' }).returning({ id: users.id });
      await setRoleGroup(tx, organization!.id, admin!.id, 'admin');
      await audit(tx, { orgId: organization!.id, actor: input.email, action: 'setup.completed', requestId });
    });
    await removeSetupCode(this.config.DATA_DIR);
    return { ok: true };
  }
}
