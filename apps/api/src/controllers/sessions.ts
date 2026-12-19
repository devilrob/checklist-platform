import { Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, Session } from '@platform/core/nest';
import { type Db, sessions, users } from '@platform/db';
import { and, asc, eq, gt, inArray, ne } from 'drizzle-orm';
import { idleMinutesOf } from '../security.js';

/** Who is signed in, for the people who manage users. The token never leaves the server; sessions are told apart by an id. */
@Controller('api/system/sessions')
export class SessionsController {
  constructor(@Inject(DB) private readonly db: Db) {}

  private readonly open = async (orgId: string) =>
    and(eq(users.orgId, orgId), gt(sessions.expiresAt, new Date()), gt(sessions.lastSeenAt, new Date(Date.now() - (await idleMinutesOf(this.db, orgId)) * 60_000)));

  @Get()
  @Permission('users.manage')
  async list(@Session() session: CurrentSession) {
    const rows = await this.db
      .select({ id: sessions.id, email: users.email, name: users.displayName, createdAt: sessions.createdAt, lastSeenAt: sessions.lastSeenAt, userAgent: sessions.userAgent, tokenHash: sessions.tokenHash })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(await this.open(session.orgId))
      .orderBy(asc(users.email), asc(sessions.createdAt));
    return rows.map(({ tokenHash, ...row }) => ({ ...row, current: tokenHash === session.tokenHash }));
  }

  @Delete(':id')
  @HttpCode(200)
  @Permission('users.manage')
  async revoke(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [found] = await this.db
      .select({ tokenHash: sessions.tokenHash, email: users.email })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.id, id), eq(users.orgId, session.orgId)));
    if (!found) throw new NotFoundException({ error: 'not_found' });
    await this.db.delete(sessions).where(eq(sessions.tokenHash, found.tokenHash));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'session.revoked', target: found.email, requestId });
    return { ok: true };
  }

  /** Signs everyone out except the person asking, for a lost laptop or a leaked password. */
  @Post('revoke-all')
  @HttpCode(200)
  @Permission('users.manage')
  async revokeAll(@Session() session: CurrentSession, @RequestId() requestId: string) {
    const people = this.db.select({ id: users.id }).from(users).where(eq(users.orgId, session.orgId));
    const closed = await this.db.delete(sessions).where(and(inArray(sessions.userId, people), ne(sessions.tokenHash, session.tokenHash))).returning({ id: sessions.id });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'session.revoked.all', detail: { closed: closed.length }, requestId });
    return { closed: closed.length };
  }
}
