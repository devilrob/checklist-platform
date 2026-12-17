import { BadRequestException, Body, Controller, Get, HttpCode, Inject, NotFoundException, Param, Post, Put, UnprocessableEntityException } from '@nestjs/common';
import { audit, type SecretStore, writeSetting } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, SECRETS, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { type Jobs, LONG_JOB } from '@platform/jobs';
import { z } from 'zod';
import { CONNECTOR_SCHEMAS, type ConnectorAnswer, type ConnectorKey, CONNECTORS, SECRET_BOUND_TO, secretName, settingKey, statusKey } from './connector-model.js';
import { manifest } from './manifest.js';
import { readConnector, readConnectorStatus } from './store.js';

/** An empty value forgets the secret. */
const secretSchema = z.object({ value: z.string().max(2000).regex(/^[^\0\r\n]*$/) });

export const connectorParam = z.enum(CONNECTORS);
const sourceOf = (value: string): ConnectorKey => {
  const source = connectorParam.safeParse(value);
  if (!source.success) throw new NotFoundException({ error: 'not_found' });
  return source.data;
};

@Controller('api/inventory/connectors/:source')
@RequiresModule(manifest.id)
export class ConnectorsController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(JOBS) private readonly jobs: Jobs, @Inject(SECRETS) private readonly secrets: SecretStore) {}

  @Get()
  @Permission('inventory.manage')
  async read(@Param('source') name: string, @Session() session: CurrentSession): Promise<ConnectorAnswer> {
    const source = sourceOf(name);
    const [settings, status, secret] = await Promise.all([
      readConnector(this.db, session.orgId, source), readConnectorStatus(this.db, session.orgId, source), this.secrets.get(session.orgId, secretName(source)),
    ]);
    return { settings, status, hasSecret: Boolean(secret) };
  }

  @Put()
  @Permission('inventory.manage')
  async save(@Param('source') name: string, @Body() body: unknown, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const source = sourceOf(name);
    const parsed = CONNECTOR_SCHEMAS[source].safeParse(body);
    if (!parsed.success) throw new BadRequestException({ error: 'invalid_input' });
    const input = parsed.data as Record<string, unknown> & { enabled: boolean };
    const before = await readConnector(this.db, session.orgId, source) as Record<string, unknown>;
    if ((SECRET_BOUND_TO[source] as string[]).some((field) => before[field] !== input[field])) await this.secrets.remove(session.orgId, secretName(source));
    await writeSetting(this.db, session.orgId, settingKey(source), input);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.connector.saved', detail: { source, enabled: input.enabled }, requestId });
    return input;
  }

  @Put('password')
  @Permission('inventory.manage')
  async password(@Param('source') name: string, @Body(new Validate(secretSchema)) input: { value: string }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const source = sourceOf(name);
    if (input.value) await this.secrets.set(session.orgId, secretName(source), input.value);
    else await this.secrets.remove(session.orgId, secretName(source));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.connector.password', detail: { source }, requestId });
    return { ok: true };
  }

  /** Asks the worker to read now. The answer comes back in the status. */
  @Post('run')
  @HttpCode(200)
  @Permission('inventory.manage')
  async run(@Param('source') name: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const source = sourceOf(name);
    if (!(await readConnector(this.db, session.orgId, source)).enabled) throw new UnprocessableEntityException({ error: 'connector_off' });
    await writeSetting(this.db, session.orgId, statusKey(source), { state: 'queued', at: new Date().toISOString(), count: 0, error: '' });
    await this.jobs.send(LONG_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { connector: source }, requestId });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.connector.requested', detail: { source }, requestId });
    return {};
  }
}
