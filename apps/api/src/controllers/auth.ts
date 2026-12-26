import { Body, Controller, Get, HttpException, Inject, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { changePasswordSchema, loginSchema, type Me } from '@platform/contracts';
import { audit, type Config, hashPassword, randomToken, type SecretStore, verifyPassword, verifyTotp } from '@platform/core';
import { Authenticated, type CurrentSession, DB, type PlatformRequest, Public, RequestId, SECRETS, Session, Validate } from '@platform/core/nest';
import { type Db, organizations, sessions, users } from '@platform/db';
import { and, eq, isNull, lt, or, sql } from 'drizzle-orm';
import type { FastifyReply } from 'fastify';
import type { z } from 'zod';
import { CONFIG, DIRECTORY_LOGIN } from '../context.js';
import { type DirectoryLogin, DirectoryLoginError, type DirectoryLoginFailure, SETTINGS_PROBLEMS } from '../directory-login.js';
import { directoryOrganizations, signInWithDirectory } from '../directory-sign-in.js';
import { enabledModules } from '../enabled-modules.js';
import { AllowPasswordChange } from '../guard.js';
import { idleMinutesOf, requireStrongPassword, requiresTwoFactor, totpSecretName } from '../security.js';
import { attempt, succeed } from '../throttle.js';
import { createSession, revokeSessions, SESSION_COOKIE } from '../sessions.js';

// Verified when the account does not exist, so both answers take the same time.
const decoyHash = hashPassword(randomToken());

@Controller('api/auth')
export class AuthController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(CONFIG) private readonly config: Config, @Inject(SECRETS) private readonly secrets: SecretStore, @Inject(DIRECTORY_LOGIN) private readonly directory: DirectoryLogin) {}

  @Post('login')
  @Public()
  async login(
    @Body(new Validate(loginSchema)) input: z.infer<typeof loginSchema>,
    @Req() request: PlatformRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
    @RequestId() requestId: string,
  ) {
    const made = await attempt(this.db, input.email, request.ip);
    if (made.blocked) throw new HttpException({ error: 'too_many_attempts' }, 429);

    const [found] = await this.db.select().from(users).where(eq(sql`lower(${users.email})`, input.email));
    let user = found;
    let valid = false;
    let refusal: DirectoryLoginFailure | null = null;
    if (found && !found.directory) {
      valid = await verifyPassword(found.passwordHash, input.password);
    } else {
      // Not a local account: the directory of its organization decides (or, for an unknown address, of each one that has it on).
      const organizations = found ? [found.orgId] : await directoryOrganizations(this.db);
      if (organizations.length === 0) await verifyPassword(await decoyHash, input.password);
      for (const orgId of organizations) {
        try {
          user = (await signInWithDirectory(this.db, this.secrets, this.directory, orgId, input.email, input.password)).user;
          valid = true;
          break;
        } catch (error) {
          if (!(error instanceof DirectoryLoginError)) throw error;
          if (error.code === 'invalid_credentials') continue;
          refusal = error.code;
          // Kept with its real reason: the person only learns whether it is theirs to solve.
          await audit(this.db, { orgId, actor: input.email, action: 'auth.directory.refused', target: error.code, requestId });
        }
      }
    }
    if (!user || !valid || !user.active) {
      if (user) await audit(this.db, { orgId: user.orgId, actor: user.email, action: 'auth.login.failed', requestId });
      if (refusal && SETTINGS_PROBLEMS.includes(refusal)) throw new HttpException({ error: 'directory_unreachable' }, 503);
      if (refusal) throw new UnauthorizedException({ error: `directory_${refusal}` });
      throw new UnauthorizedException({ error: 'invalid_credentials' });
    }
    if (user.totpEnabledAt) {
      if (!input.code) throw new UnauthorizedException({ error: 'totp_required' });
      const secret = await this.secrets.get(user.orgId, totpSecretName(user.id));
      const step = secret ? verifyTotp(secret, input.code, user.totpLastStep ?? -1) : null;
      // The step is claimed only if no one used it meanwhile, so one code cannot sign in twice at once.
      const claimed = step === null ? [] : await this.db.update(users).set({ totpLastStep: step }).where(and(eq(users.id, user.id), or(isNull(users.totpLastStep), lt(users.totpLastStep, step)))).returning({ id: users.id });
      if (claimed.length === 0) {
        await audit(this.db, { orgId: user.orgId, actor: user.email, action: 'auth.login.failed', detail: { reason: 'code' }, requestId });
        throw new UnauthorizedException({ error: 'invalid_credentials' });
      }
    }
    await succeed(this.db, input.email, request.ip, made);
    await this.db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
    // Holds the account while the session is written. A password change, a move to or from the directory, or deactivation either
    // happens first and is seen here, or waits and then revokes this session.
    const session = await this.db.transaction(async (tx) => {
      const [current] = await tx.select().from(users).where(eq(users.id, user.id)).for('share');
      if (!current?.active || current.passwordHash !== user.passwordHash || current.directory !== user.directory) throw new UnauthorizedException({ error: 'invalid_credentials' });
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
      .select({ user: users, organization: { name: organizations.name, locale: organizations.locale } })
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
      idleMinutes: await idleMinutesOf(this.db, session.orgId),
      twoFactor: { enabled: row!.user.totpEnabledAt !== null, required: await requiresTwoFactor(this.db, session.orgId) },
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
    requireStrongPassword(input.newPassword, session.email);
    const [user] = await this.db.select().from(users).where(eq(users.id, session.userId));
    if (user?.directory) throw new HttpException({ error: 'directory_password' }, 400);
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
