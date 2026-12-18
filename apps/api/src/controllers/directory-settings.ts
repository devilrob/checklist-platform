import { Body, Controller, Get, HttpException, Inject, Post, Put } from '@nestjs/common';
import { directoryLoginSchema } from '@platform/contracts';
import { audit, type SecretStore, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, SECRETS, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import type { z } from 'zod';
import { DIRECTORY_LOGIN } from '../context.js';
import { type DirectoryLogin, DirectoryLoginError } from '../directory-login.js';
import { bindSecretName, DIRECTORY_KEY, directoryConfig } from '../directory-sign-in.js';

/** How people of this organization sign in with the company directory (LDAPS or StartTLS; plain only if chosen on purpose). */
@Controller('api/directory-login')
export class DirectorySettingsController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(SECRETS) private readonly secrets: SecretStore,
    @Inject(DIRECTORY_LOGIN) private readonly directory: DirectoryLogin,
  ) {}

  @Get()
  @Permission('settings.manage')
  async read(@Session() session: CurrentSession) {
    return { ...(await directoryConfig(this.db, session.orgId)), bindPasswordSet: (await this.secrets.get(session.orgId, bindSecretName)) !== null };
  }

  @Put()
  @Permission('settings.manage')
  async write(@Body(new Validate(directoryLoginSchema)) input: z.infer<typeof directoryLoginSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const { bindPassword, ...config } = input;
    const stored = (await this.secrets.get(session.orgId, bindSecretName)) !== null;
    if (config.enabled && !stored && !bindPassword) throw new HttpException({ error: 'password_required' }, 400);
    await this.db.transaction(async (tx) => {
      if (bindPassword) await this.secrets.set(session.orgId, bindSecretName, bindPassword, tx);
      await writeSetting(tx, session.orgId, DIRECTORY_KEY, config);
    });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'directory-login.updated', detail: { enabled: config.enabled, security: config.security }, requestId });
    return { ...config, bindPasswordSet: stored || Boolean(bindPassword) };
  }

  /** Binds the service account with the saved settings. Reports which kind of problem it was, not the server's own words. */
  @Post('test')
  @Permission('settings.manage')
  async test(@Session() session: CurrentSession) {
    const config = await directoryConfig(this.db, session.orgId);
    try {
      return { ok: true, ...(await this.directory.test(config, (await this.secrets.get(session.orgId, bindSecretName)) ?? '')) };
    } catch (error) {
      if (error instanceof DirectoryLoginError) return { ok: false, reason: error.code };
      throw error;
    }
  }
}
