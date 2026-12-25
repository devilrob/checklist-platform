import { BadRequestException, Body, ConflictException, Controller, Get, Inject, Module, Param, Post, Put } from '@nestjs/common';
import { audit, readSetting, type SecretStore, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, SECRETS, Session, Validate } from '@platform/core/nest';
import { type Db, organizations } from '@platform/db';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { attentionOf, problemsOf, type Seen, sinceOf } from './attention.js';
import { CONNECTION_KEY, listDevices, readRules, readTarget, RULES_KEY, runCheck, type StoredConnection } from './check.js';
import { LibreNmsError } from './librenms.js';
import { manifest } from './manifest.js';
import {
  type Check, type Connection, type ConnectionInput, connectionSchema, type DayDetail, type DaySummary, type Device, HISTORY_DAYS, OLD_AFTER_MINUTES, type Overview,
  type Preview, type Rules, rulesSchema,
} from './model.js';
import { checks, inventory } from './schema.js';

export { manifest } from './manifest.js';
export { migrations } from './migrations.js';

@Controller('api/network')
@RequiresModule(manifest.id)
class NetworkController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(SECRETS) private readonly secrets: SecretStore) {}

  @Get('overview')
  @Permission('network.read')
  async overview(@Session() session: CurrentSession): Promise<Overview> {
    const connection = await readSetting<StoredConnection>(this.db, session.orgId, CONNECTION_KEY);
    const [latest] = await this.db.select().from(checks).where(eq(checks.orgId, session.orgId)).orderBy(desc(checks.at)).limit(1);
    return {
      configured: Boolean(connection?.tokenRef),
      url: connection?.url ?? null,
      latest: latest
        ? { id: latest.id, at: latest.at.toISOString(), requestedBy: latest.requestedBy, network: latest.network, power: latest.power }
        : null,
      old: latest !== undefined && Date.now() - latest.at.getTime() > OLD_AFTER_MINUTES * 60_000,
      attention: latest ? await this.attention(session.orgId, latest) : [],
    };
  }

  /** The last month by day, in the company's time zone. */
  @Get('history')
  @Permission('network.read')
  async history(@Session() session: CurrentSession): Promise<DaySummary[]> {
    const zone = await this.zone(session.orgId);
    const days = await this.db.execute(sql`
      select to_char(c.at at time zone ${zone}, 'YYYY-MM-DD') as day,
        count(*)::int as checks,
        count(*) filter (where c.network ->> 'status' = 'attention')::int as attention,
        count(*) filter (where c.network ->> 'status' = 'unavailable')::int as unavailable,
        count(*) filter (where c.power ->> 'status' in ('critical', 'warning', 'unverified', 'unavailable'))::int as "powerProblems",
        count(*) filter (where c.power ->> 'status' <> 'empty')::int as "powerChecks",
        max((select max((item -> 'temperature' ->> 'value')::float) from jsonb_array_elements(c.power -> 'devices') item)) as "maxTemperature"
      from network_checks c
      where c.org_id = ${session.orgId} and c.at > now() - make_interval(days => ${HISTORY_DAYS})
      group by 1 order by 1 desc`);
    return days.rows as unknown as DaySummary[];
  }

  /** What had problems that day, and from when to when. */
  @Get('history/:day')
  @Permission('network.read')
  async day(@Param('day') day: string, @Session() session: CurrentSession): Promise<DayDetail> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new BadRequestException({ error: 'invalid_input' });
    const zone = await this.zone(session.orgId);
    const rows = await this.db.select().from(checks)
      .where(and(eq(checks.orgId, session.orgId), sql`to_char(${checks.at} at time zone ${zone}, 'YYYY-MM-DD') = ${day}`)).orderBy(asc(checks.at));
    return { zone, problems: problemsOf(rows.map((row) => ({ at: row.at.toISOString(), network: row.network, power: row.power }))) };
  }

  @Get('devices')
  @Permission('network.read')
  async devices(@Session() session: CurrentSession): Promise<{ at: string | null; devices: Device[] }> {
    const [row] = await this.db.select().from(inventory).where(eq(inventory.orgId, session.orgId));
    return { at: row?.at.toISOString() ?? null, devices: row?.devices ?? [] };
  }

  @Post('checks')
  @Permission('network.check')
  async check(@Session() session: CurrentSession, @RequestId() requestId: string): Promise<Check> {
    const result = await runCheck(this.db, this.secrets, session.orgId, session.email);
    if (!result) throw new ConflictException({ error: 'not_configured' });
    await this.record(session, requestId, 'network.checked', { network: result.network.status, power: result.power.status });
    return result;
  }

  @Get('connection')
  @Permission('network.settings')
  async connection(@Session() session: CurrentSession): Promise<Connection | null> {
    const stored = await readSetting<StoredConnection>(this.db, session.orgId, CONNECTION_KEY);
    if (!stored) return null;
    return { url: stored.url, verifyTls: stored.verifyTls, ca: stored.ca, tokenConfigured: stored.tokenRef !== null };
  }

  @Put('connection')
  @Permission('network.settings')
  async saveConnection(
    @Body(new Validate(connectionSchema)) input: ConnectionInput,
    @Session() session: CurrentSession,
    @RequestId() requestId: string,
  ) {
    const { token, ...connection } = input;
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`network.connection.${session.orgId}`}))`);
      const previous = await readSetting<StoredConnection>(tx, session.orgId, CONNECTION_KEY);
      // A stored token is never sent to a server it was not typed for, nor without the check it was saved with.
      const moved = previous && (previous.url !== connection.url || (previous.verifyTls && !connection.verifyTls) || previous.ca !== connection.ca);
      if (moved && token === undefined && previous.tokenRef) throw new BadRequestException({ error: 'token_required' });
      let tokenRef = previous?.tokenRef ?? null;
      if (token !== undefined) {
        tokenRef = token ? `network.token.${randomUUID()}` : null;
        if (tokenRef) await this.secrets.set(session.orgId, tokenRef, token, tx);
      }
      await writeSetting(tx, session.orgId, CONNECTION_KEY, { ...connection, tokenRef } satisfies StoredConnection);
      if (previous?.tokenRef && previous.tokenRef !== tokenRef) await this.secrets.remove(session.orgId, previous.tokenRef, tx);
    });
    await this.record(session, requestId, 'network.connection.saved', { url: connection.url, verifyTls: connection.verifyTls, tokenChanged: token !== undefined });
    return { ok: true };
  }

  @Get('rules')
  @Permission('network.settings')
  rules(@Session() session: CurrentSession): Promise<Rules> {
    return readRules(this.db, session.orgId);
  }

  @Put('rules')
  @Permission('network.settings')
  async saveRules(@Body(new Validate(rulesSchema)) input: Rules, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await writeSetting(this.db, session.orgId, RULES_KEY, input);
    await this.record(session, requestId, 'network.rules.saved', { ...input });
    return { ok: true };
  }

  /** What these rules would watch, before saving them. Also the way to test the connection. */
  @Post('rules/preview')
  @Permission('network.settings')
  async preview(@Body(new Validate(rulesSchema)) input: Rules, @Session() session: CurrentSession): Promise<Preview> {
    const target = await readTarget(this.db, this.secrets, session.orgId);
    if (!target) throw new ConflictException({ error: 'not_configured' });
    const devices = await listDevices(target, input).catch((error: unknown) => {
      throw new BadRequestException({ error: error instanceof LibreNmsError ? error.reason : 'bad_response' });
    });
    return { listed: devices.length, included: devices.filter((device) => device.role !== 'excluded').length, devices };
  }

  private async zone(orgId: string): Promise<string> {
    const [row] = await this.db.select({ zone: organizations.timezone }).from(organizations).where(eq(organizations.id, orgId));
    return row?.zone ?? 'UTC';
  }

  private async attention(orgId: string, latest: Pick<Check, 'network' | 'power'>): Promise<Overview['attention']> {
    const items = attentionOf(latest);
    if (!items.length) return [];
    // Only the ids of what was wrong: a week of whole checks would be read every minute by every open screen.
    const { rows } = await this.db.execute(sql`
      select to_char(c.at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as at,
        case when c.network ->> 'status' <> 'unavailable' then jsonb_path_query_array(c.network, '$.findings[*].deviceId') end as network,
        case when c.power ->> 'status' <> 'unavailable' then
          jsonb_path_query_array(c.power, '$.devices[*] ? (@.status == "critical" || @.status == "warning" || @.status == "unverified").deviceId') end as power
      from network_checks c where c.org_id = ${orgId} and c.at > now() - interval '7 days' order by c.at desc`);
    return items.map((item) => {
      const found = sinceOf(item.area, item.deviceId, rows as unknown as Seen[]);
      return { ...item, since: found?.since ?? null, known: found?.known ?? false };
    });
  }

  private record(session: CurrentSession, requestId: string, action: string, detail: Record<string, unknown>) {
    return audit(this.db, { orgId: session.orgId, actor: session.email, action, target: 'network', detail, requestId });
  }
}

@Module({ controllers: [NetworkController] })
export class NetworkWatchModule {}
