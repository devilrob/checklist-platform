import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, HttpException, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put, Req, UnauthorizedException } from '@nestjs/common';
import { codeSchema, securitySchema, twoFactorSchema } from '@platform/contracts';
import { audit, newTotpSecret, otpauthUri, readSetting, type SecretStore, verifyPassword, verifyTotp, writeSetting } from '@platform/core';
import { Authenticated, type CurrentSession, DB, type PlatformRequest, Permission, RequestId, SECRETS, Session, Validate } from '@platform/core/nest';
import { type Db, organizations, users } from '@platform/db';
import { and, eq, isNull, lt, or } from 'drizzle-orm';
import type { z } from 'zod';
import { DIRECTORY_LOGIN } from '../context.js';
import type { DirectoryLogin } from '../directory-login.js';
import { directoryPasswordOk } from '../directory-sign-in.js';
import { AllowPasswordChange } from '../guard.js';
import { forgetIdleMinutes, idleMinutesOf, pendingSecretName, requiresTwoFactor, SECURITY_KEY, totpSecretName } from '../security.js';
import { revokeSessions } from '../sessions.js';
import { attempt, succeed } from '../throttle.js';

/** The second factor of the signed-in account: an authenticator app that gives a six-digit code. */
@Controller('api/auth/2fa')
export class TwoFactorController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(SECRETS) private readonly secrets: SecretStore, @Inject(DIRECTORY_LOGIN) private readonly directory: DirectoryLogin) {}

  /** Asks for the password again (and the current code, when there is one) before anything about the second factor changes. */
  private async reauthenticate(session: CurrentSession, request: PlatformRequest, input: z.infer<typeof twoFactorSchema>) {
    const made = await attempt(this.db, session.email, request.ip);
    if (made.blocked) throw new HttpException({ error: 'too_many_attempts' }, 429);
    const [user] = await this.db.select().from(users).where(eq(users.id, session.userId));
    const passwordOk = user?.directory ? await directoryPasswordOk(this.db, this.secrets, this.directory, user.orgId, user.email, input.password) : user ? await verifyPassword(user.passwordHash, input.password) : false;
    if (!user || !passwordOk) throw new UnauthorizedException({ error: 'invalid_credentials' });
    if (user.totpEnabledAt) {
      const secret = await this.secrets.get(user.orgId, totpSecretName(user.id));
      const step = secret && input.code ? verifyTotp(secret, input.code, user.totpLastStep ?? -1) : null;
      const claimed = step === null ? [] : await this.db.update(users).set({ totpLastStep: step }).where(and(eq(users.id, user.id), or(isNull(users.totpLastStep), lt(users.totpLastStep, step)))).returning({ id: users.id });
      if (claimed.length === 0) throw new UnauthorizedException({ error: 'invalid_credentials' });
    }
    await succeed(this.db, session.email, request.ip, made);
    return user;
  }

  @Get()
  @Authenticated()
  @AllowPasswordChange()
  async state(@Session() session: CurrentSession) {
    const [user] = await this.db.select({ at: users.totpEnabledAt }).from(users).where(eq(users.id, session.userId));
    return { enabled: user?.at != null, required: await requiresTwoFactor(this.db, session.orgId) };
  }

  /** Makes a new secret and keeps it, sealed, until the code from the app proves it works. Nothing is switched on yet. */
  @Post('setup')
  @Authenticated()
  @AllowPasswordChange()
  @HttpCode(200)
  async setup(@Body(new Validate(twoFactorSchema)) input: z.infer<typeof twoFactorSchema>, @Session() session: CurrentSession, @Req() request: PlatformRequest) {
    await this.reauthenticate(session, request, input);
    const secret = newTotpSecret();
    await this.secrets.set(session.orgId, pendingSecretName(session.userId), secret);
    const [organization] = await this.db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, session.orgId));
    return { secret, uri: otpauthUri(organization?.name ?? 'Platform', session.email, secret) };
  }

  @Post('enable')
  @Authenticated()
  @AllowPasswordChange()
  @HttpCode(200)
  async enable(@Body(new Validate(codeSchema)) input: z.infer<typeof codeSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const pending = await this.secrets.get(session.orgId, pendingSecretName(session.userId));
    if (!pending) throw new BadRequestException({ error: 'no_setup' });
    const step = verifyTotp(pending, input.code);
    if (step === null) throw new BadRequestException({ error: 'invalid_code' });
    await this.secrets.set(session.orgId, totpSecretName(session.userId), pending);
    await this.secrets.remove(session.orgId, pendingSecretName(session.userId));
    await this.db.update(users).set({ totpEnabledAt: new Date(), totpLastStep: step }).where(eq(users.id, session.userId));
    await revokeSessions(this.db, session.userId, session.tokenHash);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'auth.2fa.enabled', requestId });
    return { ok: true };
  }

  @Post('disable')
  @Authenticated()
  @HttpCode(200)
  async disable(@Body(new Validate(twoFactorSchema)) input: z.infer<typeof twoFactorSchema>, @Session() session: CurrentSession, @Req() request: PlatformRequest, @RequestId() requestId: string) {
    if (await requiresTwoFactor(this.db, session.orgId)) throw new ConflictException({ error: 'two_factor_required' });
    await this.reauthenticate(session, request, input);
    await this.clear(session.orgId, session.userId);
    await revokeSessions(this.db, session.userId, session.tokenHash);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'auth.2fa.disabled', requestId });
    return { ok: true };
  }

  /** An administrator clears the second factor of someone who lost the phone; that person sets it up again at the next sign-in. */
  @Delete('users/:id')
  @Permission('users.manage')
  async reset(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [user] = await this.db.select({ email: users.email }).from(users).where(and(eq(users.id, id), eq(users.orgId, session.orgId)));
    if (!user) throw new NotFoundException({ error: 'not_found' });
    await this.clear(session.orgId, id);
    await revokeSessions(this.db, id);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'auth.2fa.reset', target: user.email, requestId });
    return { ok: true };
  }

  private async clear(orgId: string, userId: string) {
    await this.secrets.remove(orgId, totpSecretName(userId));
    await this.secrets.remove(orgId, pendingSecretName(userId));
    await this.db.update(users).set({ totpEnabledAt: null, totpLastStep: null }).where(eq(users.id, userId));
  }
}

/** What the organization demands of every account. */
@Controller('api/security')
export class SecurityController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get()
  @Permission('settings.manage')
  async read(@Session() session: CurrentSession) {
    return { requireTwoFactor: await requiresTwoFactor(this.db, session.orgId), idleMinutes: await idleMinutesOf(this.db, session.orgId) };
  }

  @Put()
  @Permission('settings.manage')
  async write(@Body(new Validate(securitySchema)) input: z.infer<typeof securitySchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    // What the form did not send stays as it was.
    const current = (await readSetting<Record<string, unknown>>(this.db, session.orgId, SECURITY_KEY)) ?? {};
    await writeSetting(this.db, session.orgId, SECURITY_KEY, { ...current, ...input });
    forgetIdleMinutes(session.orgId);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'security.updated', detail: input, requestId });
    return input;
  }
}
