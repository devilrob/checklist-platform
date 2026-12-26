import { requireStrongPassword } from '../security.js';
import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { createUserSchema, updateUserSchema, type UserRow } from '@platform/contracts';
import { audit, hashPassword, type SecretStore } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, SECRETS, Session, Validate } from '@platform/core/nest';
import { type Db, users } from '@platform/db';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { directoryConfig } from '../directory-sign-in.js';
import { otherHolders, setRoleGroup } from '../groups.js';
import { totpSecretName } from '../security.js';
import { revokeSessions } from '../sessions.js';

const columns = { id: users.id, email: users.email, displayName: users.displayName, role: users.role, active: users.active, directory: users.directory, lastLoginAt: users.lastLoginAt };

@Controller('api/users')
export class UsersController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(SECRETS) private readonly secrets: SecretStore) {}

  @Get()
  @Permission('users.manage')
  async list(@Session() session: CurrentSession): Promise<UserRow[]> {
    const rows = await this.db.select(columns).from(users).where(eq(users.orgId, session.orgId)).orderBy(asc(users.displayName));
    return rows.map((row) => ({ ...row, lastLoginAt: row.lastLoginAt?.toISOString() ?? null }));
  }

  @Post()
  @Permission('users.manage')
  async create(
    @Body(new Validate(createUserSchema)) input: z.infer<typeof createUserSchema>,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const { password, ...profile } = input;
    requireStrongPassword(password, input.email);
    const [created] = await this.db
      .insert(users)
      .values({ ...profile, orgId: session.orgId, passwordHash: await hashPassword(password), mustChangePassword: true })
      .onConflictDoNothing()
      .returning({ id: users.id });
    if (!created) throw new ConflictException({ error: 'email_in_use' });
    await setRoleGroup(this.db, session.orgId, created.id, input.role);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'user.created', target: input.email, detail: { role: input.role }, requestId });
    return created;
  }

  @Patch(':id')
  @Permission('users.manage')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new Validate(updateUserSchema)) input: z.infer<typeof updateUserSchema>,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const { password, ...changes } = input;
    const [target] = await this.db.select({ email: users.email, directory: users.directory }).from(users).where(and(eq(users.id, id), eq(users.orgId, session.orgId)));
    if (password) {
      requireStrongPassword(password, target?.email ?? '');
      if (changes.directory ?? target?.directory) throw new BadRequestException({ error: 'directory_password' });
    }
    // Back to a password of its own: without one nobody could sign in with this account.
    if (changes.directory === false && target?.directory && !password) throw new BadRequestException({ error: 'password_needed' });
    if (changes.directory && !(await directoryConfig(this.db, session.orgId)).enabled) throw new ConflictException({ error: 'directory_off' });
    const passwordHash = password ? await hashPassword(password) : undefined;
    await this.db.transaction(async (tx) => {
      // Serialized, so two administrators cannot remove each other at once.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`platform.users.${session.orgId}`}))`);
      const [user] = await tx.select().from(users).where(and(eq(users.id, id), eq(users.orgId, session.orgId)));
      if (!user) throw new NotFoundException({ error: 'not_found' });

      const losesAdmin = changes.active === false || (changes.role !== undefined && changes.role !== 'admin');
      await this.keepAdministrators(tx, user, losesAdmin, losesAdmin || changes.directory === true);

      await tx
        .update(users)
        .set({ ...changes, ...(changes.directory && { mustChangePassword: false }), ...(passwordHash ? { passwordHash, mustChangePassword: id !== session.userId } : {}) })
        .where(and(eq(users.id, id), eq(users.orgId, session.orgId)));
      if (changes.role) await setRoleGroup(tx, session.orgId, id, changes.role);
      if (passwordHash || changes.active === false || changes.role || (changes.directory !== undefined && changes.directory !== user.directory)) {
        await revokeSessions(tx, id, id === session.userId ? session.tokenHash : undefined);
      }
      await audit(tx, { orgId: session.orgId, actor: session.email, action: 'user.updated', target: user.email, detail: { fields: Object.keys(input) }, requestId });
    });
    return { ok: true };
  }

  /** Takes the account away. What the person did stays in the history and in the audit, with their name. */
  @Delete(':id')
  @Permission('users.manage')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    if (id === session.userId) throw new ConflictException({ error: 'own_account' });
    await this.db.transaction(async (tx) => {
      // Neither accounts nor groups change meanwhile: both could take away the last person who manages this.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`platform.users.${session.orgId}`}))`);
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`platform.groups.${session.orgId}`}))`);
      const [user] = await tx.select().from(users).where(and(eq(users.id, id), eq(users.orgId, session.orgId)));
      if (!user) throw new NotFoundException({ error: 'not_found' });
      await this.keepAdministrators(tx, user, true, true);
      if ((await otherHolders(tx, session.orgId, 'groups.manage', { userId: id })) === 0) throw new ConflictException({ error: 'last_manager' });
      await this.secrets.remove(session.orgId, totpSecretName(id), tx);
      // Their sessions and their place in the groups go with the account.
      await tx.delete(users).where(and(eq(users.id, id), eq(users.orgId, session.orgId)));
      await audit(tx, { orgId: session.orgId, actor: session.email, action: 'user.deleted', target: user.email, detail: { role: user.role, directory: user.directory }, requestId });
    });
    return { ok: true };
  }

  /** Refuses a change that leaves no administrator, or none who can get in when the directory does not answer. */
  private async keepAdministrators(tx: Pick<Db, 'select'>, user: typeof users.$inferSelect, losesAdmin: boolean, losesLocal: boolean) {
    if (user.role !== 'admin' || !user.active) return;
    const others = await tx.select({ directory: users.directory }).from(users).where(and(eq(users.orgId, user.orgId), eq(users.role, 'admin'), eq(users.active, true), ne(users.id, user.id)));
    if (losesAdmin && others.length === 0) throw new ConflictException({ error: 'last_administrator' });
    if (losesLocal && !user.directory && others.every((other) => other.directory)) throw new ConflictException({ error: 'last_local_administrator' });
  }
}
