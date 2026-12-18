import { requireStrongPassword } from '../security.js';
import { BadRequestException, Body, ConflictException, Controller, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { createUserSchema, updateUserSchema, type UserRow } from '@platform/contracts';
import { audit, hashPassword } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, Session, Validate } from '@platform/core/nest';
import { type Db, users } from '@platform/db';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { setRoleGroup } from '../groups.js';
import { revokeSessions } from '../sessions.js';

const columns = { id: users.id, email: users.email, displayName: users.displayName, role: users.role, active: users.active, lastLoginAt: users.lastLoginAt };

@Controller('api/users')
export class UsersController {
  constructor(@Inject(DB) private readonly db: Db) {}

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
    if (password) {
      const [target] = await this.db.select({ email: users.email, directory: users.directory }).from(users).where(and(eq(users.id, id), eq(users.orgId, session.orgId)));
      requireStrongPassword(password, target?.email ?? '');
      if (target?.directory) throw new BadRequestException({ error: 'directory_password' });
    }
    const passwordHash = password ? await hashPassword(password) : undefined;
    await this.db.transaction(async (tx) => {
      // Serialized, so two administrators cannot remove each other at once.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`platform.users.${session.orgId}`}))`);
      const [user] = await tx.select().from(users).where(and(eq(users.id, id), eq(users.orgId, session.orgId)));
      if (!user) throw new NotFoundException({ error: 'not_found' });

      const losesAdmin = user.role === 'admin' && user.active && (changes.active === false || (changes.role && changes.role !== 'admin'));
      if (losesAdmin) {
        const others = await tx
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.orgId, session.orgId), eq(users.role, 'admin'), eq(users.active, true), ne(users.id, id)))
          .limit(1);
        if (others.length === 0) throw new ConflictException({ error: 'last_administrator' });
      }

      await tx
        .update(users)
        .set({ ...changes, ...(passwordHash ? { passwordHash, mustChangePassword: id !== session.userId } : {}) })
        .where(eq(users.id, id));
      if (changes.role) await setRoleGroup(tx, session.orgId, id, changes.role);
      if (passwordHash || changes.active === false || changes.role) {
        await revokeSessions(tx, id, id === session.userId ? session.tokenHash : undefined);
      }
      await audit(tx, { orgId: session.orgId, actor: session.email, action: 'user.updated', target: user.email, detail: { fields: Object.keys(input) }, requestId });
    });
    return { ok: true };
  }
}
