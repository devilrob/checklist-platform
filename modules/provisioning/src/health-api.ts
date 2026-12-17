import { Controller, Get, HttpCode, Inject, Post, Query, UnprocessableEntityException } from '@nestjs/common';
import { audit, type SecretStore } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, SECRETS, Session } from '@platform/core/nest';
import { auditEvents, type Db } from '@platform/db';
import { type Jobs, LONG_JOB } from '@platform/jobs';
import { and, count, desc, eq, gt, inArray, like, min, not, or, sql } from 'drizzle-orm';
import { connections } from './directory.js';
import { readProbe } from './health.js';
import { exchangeConfigured, readCache, sourceOf, statusOf } from './mailbox-sync.js';
import { manifest } from './manifest.js';
import { type ActivityFilters, type ActivityList, type ActivityView, type CheckAnswer, type Health, PAGE_SIZE } from './model.js';
import { changes, requests, tasks } from './schema.js';
import { textOf } from './service.js';
import { GRAPH_SECRET, readPrivileged, readSettings, CREDENTIAL_SECRET } from './store.js';

const RECENT_DAYS = 30;
/** What happens by itself, as opposed to what a person did or asked for. */
const automatic = or(inArray(auditEvents.actor, ['system', 'import']), inArray(auditEvents.action, ['provisioning.cloud.applied', 'provisioning.cloud.failed']))!;

@Controller('api/provisioning')
@RequiresModule(manifest.id)
class HealthController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(SECRETS) private readonly secrets: SecretStore, @Inject(JOBS) private readonly jobs: Jobs) {}

  @Get('activity')
  @Permission('provisioning.manage')
  async activity(@Query('view') viewText: string | undefined, @Query('page') pageText: string | undefined, @Query() filters: ActivityFilters, @Session() session: CurrentSession): Promise<ActivityList> {
    const view: ActivityView = viewText === 'people' || viewText === 'automatic' ? viewText : 'all';
    const page = Math.max(1, Math.floor(Number(pageText)) || 1);
    const text = (filters.q ?? '').trim().slice(0, 100).replace(/[\\%_]/g, (char) => `\\${char}`);
    const failed = sql`(${auditEvents.action} like '%.failed' or ${auditEvents.action} like '%.rejected' or ${auditEvents.action} like '%.uncertain')`;
    const where = and(
      eq(auditEvents.orgId, session.orgId), like(auditEvents.action, 'provisioning.%'), view === 'people' ? not(automatic) : view === 'automatic' ? automatic : undefined,
      // The event, the person who did it and the target (inside the detail) are all searched.
      text ? sql`(${auditEvents.action} ilike ${`%${text}%`} or ${auditEvents.actor} ilike ${`%${text}%`} or ${auditEvents.target} ilike ${`%${text}%`} or ${auditEvents.detail}::text ilike ${`%${text}%`})` : undefined,
      filters.result === 'failed' ? failed : filters.result === 'ok' ? not(failed) : undefined,
    );
    const [{ total }] = await this.db.select({ total: count() }).from(auditEvents).where(where) as [{ total: number }];
    const rows = await this.db.select().from(auditEvents).where(where).orderBy(desc(auditEvents.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
    const since = sql`now() - make_interval(days => ${RECENT_DAYS})`;
    const made = await this.db.select({ status: requests.status, total: count() }).from(requests).where(and(eq(requests.orgId, session.orgId), gt(requests.createdAt, since))).groupBy(requests.status);
    const changed = await this.db.select({ status: changes.status, total: count() }).from(changes).where(and(eq(changes.orgId, session.orgId), gt(changes.createdAt, since))).groupBy(changes.status);
    const [last] = await this.db.select({ actor: auditEvents.actor, at: auditEvents.at }).from(auditEvents)
      .where(and(eq(auditEvents.orgId, session.orgId), like(auditEvents.action, 'provisioning.%'), not(automatic))).orderBy(desc(auditEvents.id)).limit(1);
    return {
      summary: {
        days: RECENT_DAYS,
        requests: Object.fromEntries(made.map((row) => [row.status, Number(row.total)])),
        changes: Object.fromEntries(changed.map((row) => [row.status, Number(row.total)])),
        lastPerson: last ? { actor: last.actor, at: last.at.toISOString() } : null,
      },
      items: rows.map((row) => ({ id: row.id, at: row.at.toISOString(), actor: row.actor, action: row.action, detail: row.detail })),
      total: Number(total), page, pageSize: PAGE_SIZE,
    };
  }

  /** What is set up and what is waiting, from what this application holds: nothing outside is contacted. */
  @Get('health')
  @Permission('provisioning.manage')
  async health(@Session() session: CurrentSession): Promise<Health> {
    const settings = await readSettings(this.db, session.orgId);
    const exchange = exchangeConfigured(settings);
    const cache = exchange ? await readCache(this.db, session.orgId, settings) : null;
    const queue = await this.db.select({ status: tasks.status, total: count(), oldest: min(tasks.createdAt) }).from(tasks).where(eq(tasks.orgId, session.orgId)).groupBy(tasks.status);
    const of = (status: string) => queue.find((row) => row.status === status);
    const [{ total: creating }] = await this.db.select({ total: count() }).from(requests).where(and(eq(requests.orgId, session.orgId), eq(requests.status, 'creating'))) as [{ total: number }];
    return {
      mode: settings.mode,
      directory: { configured: settings.server !== '' || settings.baseDn !== '', serviceAccount: Boolean(settings.credentialUsername && (await this.secrets.get(session.orgId, CREDENTIAL_SECRET))) },
      cloud: { configured: Boolean(settings.graphTenantId && settings.graphClientId && (await this.secrets.get(session.orgId, GRAPH_SECRET))) },
      exchange: {
        configured: exchange,
        writes: settings.exchangeWrites,
        mailboxes: { status: statusOf(cache, exchange), syncedAt: cache?.syncedAt?.toISOString() ?? null, count: cache?.data?.mailboxes.length ?? 0, unread: cache?.data?.failed.length ?? 0, error: cache?.error ?? '' },
        check: exchange ? await readProbe(this.db, session.orgId, sourceOf(settings)) : null,
      },
      membershipWrites: { ad: settings.adMembershipWrites, cloud: settings.cloudMembershipWrites },
      queue: {
        creating: Number(creating), waiting: Number(of('waiting')?.total ?? 0), failed: Number(of('failed')?.total ?? 0),
        oldestWaiting: of('waiting')?.oldest?.toISOString() ?? null,
      },
      groups: { privileged: (await readPrivileged(this.db, session.orgId)).length, reserved: settings.protectedGroups.length },
    };
  }

  /** Tries one small read in each directory. A POST: it reaches outside, though it changes nothing. */
  @Post('health/check')
  @HttpCode(200)
  @Permission('provisioning.manage')
  async check(@Session() session: CurrentSession): Promise<CheckAnswer> {
    const settings = await readSettings(this.db, session.orgId);
    const attempt = async (work: () => Promise<unknown>): Promise<CheckAnswer['ad']> => {
      try {
        await work();
        return { status: 'ok', message: '' };
      } catch (error) {
        return { status: 'failed', message: textOf(error) };
      }
    };
    const configured = settings.server !== '' || settings.baseDn !== '';
    const ad = configured ? await attempt(async () => (await connections().directory(session.orgId, settings, this.secrets)).searchGroups('Domain', 1)) : { status: 'off' as const, message: '' };
    const graph = await connections().cloud(session.orgId, settings, this.secrets);
    const cloud = graph ? await attempt(() => graph.searchGroups('ad', 1)) : { status: 'off' as const, message: '' };
    return { ad, cloud };
  }

  @Post('health/exchange-check')
  @Permission('provisioning.manage')
  async exchangeCheck(@Session() session: CurrentSession, @RequestId() requestId: string) {
    if (!exchangeConfigured(await readSettings(this.db, session.orgId))) throw new UnprocessableEntityException({ error: 'exchange_not_set' });
    await this.jobs.send(LONG_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { probe: true }, requestId });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'provisioning.exchange.check_requested', requestId });
    return {};
  }
}

export { HealthController };
