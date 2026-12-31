import { BadRequestException, Body, Controller, Get, HttpCode, Inject, NotFoundException, Param, Post, Put, Query, UnprocessableEntityException } from '@nestjs/common';
import { audit, type SecretStore, writeSetting } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, SECRETS, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { type Jobs, LONG_JOB } from '@platform/jobs';
import { z } from 'zod';
import { X509Certificate } from 'node:crypto';
import { CONNECTOR_SCHEMAS, MAX_KEY_BYTES, type ConnectorAnswer, type ConnectorKey, CONNECTORS, SECRET_BOUND_TO, secretName, settingKey, slotsOf, statusKey } from './connector-model.js';
import { ConnectorError } from './connectors/http.js';
import { manifest } from './manifest.js';
import { lookupDevice, testConnector } from './sync.js';
import { notRead, readConnector, readConnectorStatus } from './store.js';

/** An empty value forgets the secret. A key has several lines; nothing else does. */
const secretSchema = z.object({ value: z.string().max(MAX_KEY_BYTES).regex(/^[^\0]*$/) });

const PEM_BLOCK = /-----BEGIN CERTIFICATE-----[A-Za-z0-9+/=\r\n ]+-----END CERTIFICATE-----/g;
/** Only certificates in PEM blocks, each one readable: checked when it is saved, not when a read fails. */
export function validCa(pem: string): boolean {
  if (!pem) return true;
  const blocks = pem.match(PEM_BLOCK) ?? [];
  if (!blocks.length || pem.replace(PEM_BLOCK, '').trim() !== '') return false;
  try {
    for (const block of blocks) new X509Certificate(block);
    return true;
  } catch {
    return false;
  }
}

export const connectorParam = z.enum(CONNECTORS);
const sourceOf = (value: string): ConnectorKey => {
  const source = connectorParam.safeParse(value);
  if (!source.success) throw new NotFoundException({ error: 'not_found' });
  return source.data;
};

/** Reads every system that is switched on, each by the worker, and says which were asked. */
@Controller('api/inventory/sync')
@RequiresModule(manifest.id)
export class SyncAllController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(JOBS) private readonly jobs: Jobs) {}

  @Post()
  @HttpCode(200)
  @Permission('inventory.manage')
  async all(@Session() session: CurrentSession, @RequestId() requestId: string) {
    const asked: ConnectorKey[] = [];
    const unread = await notRead(this.db, session.orgId);
    for (const source of CONNECTORS) {
      if (source === unread || !(await readConnector(this.db, session.orgId, source)).enabled) continue;
      await writeSetting(this.db, session.orgId, statusKey(source), { state: 'queued', at: new Date().toISOString(), count: 0, error: '' });
      await this.jobs.send(LONG_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { connector: source }, requestId });
      asked.push(source);
    }
    if (asked.length === 0) throw new UnprocessableEntityException({ error: 'no_connectors' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.sync.requested', detail: { sources: asked }, requestId });
    return { asked };
  }
}

@Controller('api/inventory/connectors/:source')
@RequiresModule(manifest.id)
export class ConnectorsController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(JOBS) private readonly jobs: Jobs, @Inject(SECRETS) private readonly secrets: SecretStore) {}

  private async saved(orgId: string, source: ConnectorKey): Promise<string[]> {
    const slots = slotsOf(source);
    const found = await Promise.all(slots.map((slot) => this.secrets.get(orgId, secretName(source, slot))));
    return slots.filter((_, index) => Boolean(found[index]));
  }

  @Get()
  @Permission('inventory.manage')
  async read(@Param('source') name: string, @Session() session: CurrentSession): Promise<ConnectorAnswer> {
    const source = sourceOf(name);
    const [settings, status, secrets] = await Promise.all([readConnector(this.db, session.orgId, source), readConnectorStatus(this.db, session.orgId, source), this.saved(session.orgId, source)]);
    return { settings, status, hasSecret: secrets.includes('password'), secrets };
  }

  @Put()
  @Permission('inventory.manage')
  async save(@Param('source') name: string, @Body() body: unknown, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const source = sourceOf(name);
    const parsed = CONNECTOR_SCHEMAS[source].safeParse(body);
    if (!parsed.success) throw new BadRequestException({ error: 'invalid_input' });
    const input = parsed.data as Record<string, unknown> & { enabled: boolean };
    if ('trustedCa' in input && !validCa(String(input.trustedCa))) throw new BadRequestException({ error: 'invalid_ca' });
    const before = await readConnector(this.db, session.orgId, source) as Record<string, unknown>;
    if ((SECRET_BOUND_TO[source] as string[]).some((field) => before[field] !== input[field])) {
      for (const slot of slotsOf(source)) await this.secrets.remove(session.orgId, secretName(source, slot));
    }
    await writeSetting(this.db, session.orgId, settingKey(source), input);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.connector.saved', detail: { source, enabled: input.enabled }, requestId });
    return input;
  }

  @Put('secrets/:slot')
  @Permission('inventory.manage')
  async secret(@Param('source') name: string, @Param('slot') slot: string, @Body(new Validate(secretSchema)) input: { value: string }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const source = sourceOf(name);
    if (!slotsOf(source).includes(slot)) throw new NotFoundException({ error: 'not_found' });
    // Only a private key spans lines.
    if (slot !== 'ssh' && /[\r\n]/.test(input.value)) throw new BadRequestException({ error: 'invalid_input' });
    if (input.value) await this.secrets.set(session.orgId, secretName(source, slot), input.value);
    else await this.secrets.remove(session.orgId, secretName(source, slot));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.connector.password', detail: { source, slot }, requestId });
    return { ok: true };
  }

  /** Tries the saved connection on its first page; nothing is stored. */
  @Post('test')
  @HttpCode(200)
  @Permission('inventory.manage')
  async test(@Param('source') name: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const source = sourceOf(name);
    const result = await testConnector({ db: this.db, orgId: session.orgId, secrets: this.secrets }, source);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.connector.tested', detail: { source, ok: result.ok }, requestId });
    return result;
  }

  /** Why one device the antivirus knows is missing from the report: what Defender says and which filter leaves it out. */
  @Get('lookup')
  @Permission('inventory.manage')
  async lookup(@Param('source') name: string, @Query('name') device: string | undefined, @Session() session: CurrentSession) {
    if (sourceOf(name) !== 'defender') throw new NotFoundException({ error: 'not_found' });
    try {
      return { matches: await lookupDevice({ db: this.db, orgId: session.orgId, secrets: this.secrets }, device ?? '') };
    } catch (error) {
      if (error instanceof ConnectorError) throw new UnprocessableEntityException({ error: 'lookup_failed', message: error.message });
      throw error;
    }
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
