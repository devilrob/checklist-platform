import { Body, Controller, Get, HttpException, Inject, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { changePasswordSchema, loginSchema, type Me } from '@platform/contracts';
import { audit, type Config, hashPassword, randomToken, verifyPassword } from '@platform/core';
import { Authenticated, type CurrentSession, DB, type PlatformRequest, Public, RequestId, Session, Validate } from '@platform/core/nest';
import { type Db, loginAttempts, organizations, sessions, users } from '@platform/db';
import { and, count, eq, gt, lt, sql } from 'drizzle-orm';
import type { FastifyReply } from 'fastify';
import type { z } from 'zod';
import { CONFIG } from '../context.js';
import { enabledModules } from '../enabled-modules.js';
import { AllowPasswordChange } from '../guard.js';
import { createSession, revokeSessions, SESSION_COOKIE } from '../sessions.js';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
// Verified when the account does not exist, so both answers take the same time.
const decoyHash = hashPassword(randomToken());

@Controller('api/auth')
export class AuthController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(CONFIG) private readonly config: Config) {}

  @Post('login')
  @Public()
  async login(
    @Body(new Validate(loginSchema)) input: z.infer<typeof loginSchema>,
    @Req() request: PlatformRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
    @RequestId() requestId: string,
  ) {
    const key = `${input.email}|${request.ip}`;
    const since = new Date(Date.now() - WINDOW_MS);
    // Counted before checking, so parallel guesses cannot all pass the limit. Success clears it.
    await this.db.insert(loginAttempts).values({ key });
    const [recent] = await this.db.select({ total: count() }).from(loginAttempts).where(and(eq(loginAttempts.key, key), gt(loginAttempts.at, since)));
    if ((recent?.total ?? 0) > MAX_FAILURES) throw new HttpException({ error: 'too_many_attempts' }, 429);

    const [user] = await this.db.select().from(users).where(eq(sql`lower(${users.email})`, input.email));
    const valid = await verifyPassword(user?.passwordHash ?? (await decoyHash), input.password);
    if (!user || !valid || !user.active) {
      if (user) await audit(this.db, { orgId: user.orgId, actor: user.email, action: 'auth.login.failed', requestId });
      throw new UnauthorizedException({ error: 'invalid_credentials' });
    }
    await this.db.delete(loginAttempts).where(eq(loginAttempts.key, key));
    await this.db.delete(loginAttempts).where(lt(loginAttempts.at, since));
    await this.db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
    // Holds the account while the session is written. A password change or deactivation either
    // happens first and is seen here, or waits and then revokes this session.
    const session = await this.db.transaction(async (tx) => {
      const [current] = await tx.select().from(users).where(eq(users.id, user.id)).for('share');
      if (!current?.active || current.passwordHash !== user.passwordHash) throw new UnauthorizedException({ error: 'invalid_credentials' });
      return createSession(tx, user.id);
    });
    await this.db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
    await audit(this.db, { orgId: user.orgId, actor: user.email, action: 'auth.login', requestId });
    void reply.setCookie(SESSION_COOKIE, session.token, {
      path: '/',
      httpOnly: true,
      sameSite: 'strict',
      secure: this.config.NODE_ENV === 'production',
      maxAge: session.maxAgeSeconds,
    });
    return { ok: true };
  }

  @Get('me')
  @Authenticated()
  @AllowPasswordChange()
  async me(@Session() session: CurrentSession): Promise<Me> {
    const [row] = await this.db
      .select({ user: users, organization: organizations })
      .from(users)
      .innerJoin(organizations, eq(organizations.id, users.orgId))
      .where(eq(users.id, session.userId));
    return {
      id: session.userId,
      email: session.email,
      displayName: row!.user.displayName,
      role: session.role,
      permissions: session.permissions,
      modules: await enabledModules(this.db, session.orgId),
      mustChangePassword: session.mustChangePassword,
      csrfToken: session.csrfToken,
      organization: { name: row!.organization.name, locale: row!.organization.locale },
    };
  }

  @Post('logout')
  @Authenticated()
  @AllowPasswordChange()
  async logout(@Session() session: CurrentSession, @Res({ passthrough: true }) reply: FastifyReply, @RequestId() requestId: string) {
    await this.db.delete(sessions).where(eq(sessions.tokenHash, session.tokenHash));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'auth.logout', requestId });
    void reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  }

  @Post('password')
  @Authenticated()
  @AllowPasswordChange()
  async changePassword(
    @Body(new Validate(changePasswordSchema)) input: z.infer<typeof changePasswordSchema>,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const [user] = await this.db.select().from(users).where(eq(users.id, session.userId));
    if (!user || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
      throw new HttpException({ error: 'invalid_credentials' }, 400);
    }
    // Only over the password that was just checked: a change that happened meanwhile wins.
    const changed = await this.db
      .update(users)
      .set({ passwordHash: await hashPassword(input.newPassword), mustChangePassword: false })
      .where(and(eq(users.id, user.id), eq(users.passwordHash, user.passwordHash)))
      .returning({ id: users.id });
    if (changed.length === 0) throw new HttpException({ error: 'invalid_credentials' }, 400);
    await revokeSessions(this.db, user.id, session.tokenHash);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'auth.password.changed', requestId });
    return { ok: true };
  }
}
