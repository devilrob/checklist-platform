import { Body, Controller, Get, HttpCode, Inject, Post, Put, UnprocessableEntityException } from '@nestjs/common';
import { audit, type SecretStore, writeSetting } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, SECRETS, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { type Jobs, LONG_JOB } from '@platform/jobs';
import { z } from 'zod';
import { manifest } from './manifest.js';
import { AD_CONNECTOR_KEY, AD_STATUS_KEY, adConnectorSchema, type AdConnector, type AdConnectorAnswer } from './model.js';
import { AD_PASSWORD_SECRET, readAdConnector, readAdStatus } from './store.js';

/** An empty value forgets the password. */
const passwordSchema = z.object({ value: z.string().max(500).regex(/^[^\0\r\n]*$/) });

@Controller('api/inventory/connectors/ad')
@RequiresModule(manifest.id)
export class ConnectorsController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(JOBS) private readonly jobs: Jobs, @Inject(SECRETS) private readonly secrets: SecretStore) {}

  @Get()
  @Permission('inventory.manage')
  async read(@Session() session: CurrentSession): Promise<AdConnectorAnswer> {
    const [settings, status, password] = await Promise.all([
      readAdConnector(this.db, session.orgId), readAdStatus(this.db, session.orgId), this.secrets.get(session.orgId, AD_PASSWORD_SECRET),
    ]);
    return { settings, status, hasPassword: Boolean(password) };
  }

  @Put()
  @Permission('inventory.manage')
  async save(@Body(new Validate(adConnectorSchema)) input: AdConnector, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const before = await readAdConnector(this.db, session.orgId);
    // A saved password is for the account and server it was typed for: pointing them elsewhere forgets it.
    if (before.server !== input.server || before.credentialUsername !== input.credentialUsername) await this.secrets.remove(session.orgId, AD_PASSWORD_SECRET);
    await writeSetting(this.db, session.orgId, AD_CONNECTOR_KEY, input);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.connector.saved', detail: { source: 'ad', enabled: input.enabled }, requestId });
    return input;
  }

  @Put('password')
  @Permission('inventory.manage')
  async password(@Body(new Validate(passwordSchema)) input: { value: string }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    if (input.value) await this.secrets.set(session.orgId, AD_PASSWORD_SECRET, input.value);
    else await this.secrets.remove(session.orgId, AD_PASSWORD_SECRET);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.connector.password', detail: { source: 'ad' }, requestId });
    return { ok: true };
  }

  /** Asks the worker to read now. The answer comes back in the status. */
  @Post('run')
  @HttpCode(200)
  @Permission('inventory.manage')
  async run(@Session() session: CurrentSession, @RequestId() requestId: string) {
    if (!(await readAdConnector(this.db, session.orgId)).enabled) throw new UnprocessableEntityException({ error: 'connector_off' });
    await writeSetting(this.db, session.orgId, AD_STATUS_KEY, { state: 'queued', at: new Date().toISOString(), count: 0, error: '' });
    await this.jobs.send(LONG_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { connector: 'ad' }, requestId });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.connector.requested', detail: { source: 'ad' }, requestId });
    return {};
  }
}
