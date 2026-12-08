import { BadRequestException, Body, ConflictException, Controller, Get, Inject, NotFoundException, Param, Post, Put } from '@nestjs/common';
import {
  type CompanySettings, companySchema, type MailTestResult, moduleToggleSchema, smtpTestSchema, smtpUpdateSchema, type StoredSmtp,
} from '@platform/contracts';
import { audit, readSetting, type SecretStore, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, Session, Validate } from '@platform/core/nest';
import { type Db, organizations } from '@platform/db';
import { type Jobs, MAIL_TEST } from '@platform/jobs';
import { eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { JOBS, SECRETS } from '../context.js';
import { isModuleEnabled } from '../enabled-modules.js';
import { moduleManifests } from '../modules.js';

@Controller('api/settings')
export class SettingsController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(SECRETS) private readonly secrets: SecretStore,
    @Inject(JOBS) private readonly jobs: Jobs,
  ) {}

  @Get('company')
  @Permission('settings.manage')
  async company(@Session() session: CurrentSession): Promise<CompanySettings> {
    const [row] = await this.db.select().from(organizations).where(eq(organizations.id, session.orgId));
    return { name: row!.name, locale: row!.locale, timezone: row!.timezone, publicUrl: row!.publicUrl };
  }

  @Put('company')
  @Permission('settings.manage')
  async saveCompany(@Body(new Validate(companySchema)) input: CompanySettings, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await this.db.update(organizations).set(input).where(eq(organizations.id, session.orgId));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'settings.company.saved', requestId });
    return { ok: true };
  }

  @Get('mail')
  @Permission('settings.manage')
  async mail(@Session() session: CurrentSession) {
    const stored = await readSetting<StoredSmtp>(this.db, session.orgId, 'smtp');
    const { passwordRef, ...smtp } = stored ?? { passwordRef: null };
    return {
      smtp: stored ? smtp : null,
      passwordConfigured: passwordRef !== null,
      lastTest: await readSetting<MailTestResult>(this.db, session.orgId, 'smtp.lastTest'),
    };
  }

  @Put('mail')
  @Permission('settings.manage')
  async saveMail(
    @Body(new Validate(smtpUpdateSchema)) input: z.infer<typeof smtpUpdateSchema>,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const { password, ...smtp } = input;
    await this.db.transaction(async (tx) => {
      // One save at a time: a second one must not republish a password the first just replaced.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`platform.mail.${session.orgId}`}))`);
      const previous = await readSetting<StoredSmtp>(tx, session.orgId, 'smtp');
      const moved = previous && (previous.host !== smtp.host || previous.port !== smtp.port || previous.security !== smtp.security);
      // A stored password is never sent to a server it was not typed for.
      if (moved && password === undefined && previous.passwordRef) {
        throw new BadRequestException({ error: 'password_required_for_new_server' });
      }
      let passwordRef = previous?.passwordRef ?? null;
      if (password !== undefined) {
        passwordRef = password ? `smtp.password.${randomUUID()}` : null;
        if (passwordRef) await this.secrets.set(session.orgId, passwordRef, password, tx);
      }
      await writeSetting(tx, session.orgId, 'smtp', { ...smtp, passwordRef } satisfies StoredSmtp);
      if (previous?.passwordRef && previous.passwordRef !== passwordRef) await this.secrets.remove(session.orgId, previous.passwordRef, tx);
      await audit(tx, {
        orgId: session.orgId,
        actor: session.email,
        action: 'settings.mail.saved',
        detail: { passwordChanged: password !== undefined },
        requestId,
      });
    });
    return { ok: true };
  }

  @Post('mail/test')
  @Permission('settings.manage')
  async testMail(
    @Body(new Validate(smtpTestSchema)) input: z.infer<typeof smtpTestSchema>,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    if (!(await readSetting(this.db, session.orgId, 'smtp'))) throw new ConflictException({ error: 'smtp_not_configured' });
    await writeSetting(this.db, session.orgId, 'smtp.lastTest', { status: 'queued', at: new Date().toISOString() } satisfies MailTestResult);
    await this.jobs.send(MAIL_TEST, { orgId: session.orgId, to: input.to, requestId });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'mail.test.requested', target: input.to, requestId });
    return { ok: true };
  }

  @Get('modules')
  @Permission('settings.manage')
  modules(@Session() session: CurrentSession) {
    return Promise.all(moduleManifests.map(async ({ id }) => ({ id, enabled: await isModuleEnabled(this.db, session.orgId, id) })));
  }

  @Put('modules/:id')
  @Permission('settings.manage')
  async toggleModule(
    @Param('id') id: string,
    @Body(new Validate(moduleToggleSchema)) input: z.infer<typeof moduleToggleSchema>,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    if (!moduleManifests.some((manifest) => manifest.id === id)) throw new NotFoundException({ error: 'not_found' });
    await writeSetting(this.db, session.orgId, `module.${id}.enabled`, input.enabled);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: input.enabled ? 'module.enabled' : 'module.disabled', target: id, requestId });
    return { ok: true };
  }
}
