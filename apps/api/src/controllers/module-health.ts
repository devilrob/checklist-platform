import { Controller, Get, Inject } from '@nestjs/common';
import { type Config, cachedCheck, group, type HealthNode, isModuleEnabled, MAIL_OUTCOME_KEY, type MailOutcome, readBackupState, readSetting } from '@platform/core';
import { DB, Permission, type CurrentSession, Session } from '@platform/core/nest';
import { alerts, type Db, heartbeats } from '@platform/db';
import { and, eq, ne, sql } from 'drizzle-orm';
import { statfs } from 'node:fs/promises';
import { CONFIG } from '../context.js';
import { moduleManifests } from '../modules.js';

type Check = () => Promise<HealthNode>;

/** One tree: the platform's own checks, and one branch per module that is switched on. Each check is cached and cannot hang the page. */
@Controller('api/system/health')
export class ModuleHealthController {
  private readonly checks = new Map<string, Check[]>();
  private readonly moduleChecks = new Map<string, Check>();

  constructor(@Inject(DB) private readonly db: Db, @Inject(CONFIG) private readonly config: Config) {}

  private platformChecks(orgId: string): Check[] {
    const db = this.db;
    return [
      cachedCheck('database', async () => (await db.execute(sql`select 1`), { state: 'healthy' as const })),
      cachedCheck('worker', async () => {
        const [beat] = await db.select().from(heartbeats).where(eq(heartbeats.name, 'worker'));
        const fresh = beat !== undefined && Date.now() - beat.at.getTime() < 120_000;
        return fresh ? { state: 'healthy' as const } : { state: 'unhealthy' as const, detail: 'no sign of the worker in two minutes' };
      }),
      cachedCheck('backups', async () => {
        const state = await readBackupState(db);
        if (state.lastError) return { state: 'unhealthy' as const, detail: 'the last backup failed' };
        return state.lastSuccessAt ? { state: 'healthy' as const } : { state: 'unknown' as const, detail: 'no scheduled backup yet' };
      }),
      cachedCheck('mail', async () => {
        const outcome = await readSetting<MailOutcome>(db, orgId, MAIL_OUTCOME_KEY);
        if (!outcome) return { state: 'unknown' as const, detail: 'nothing sent yet' };
        return outcome.ok ? { state: 'healthy' as const } : { state: 'degraded' as const, detail: 'the last email failed' };
      }),
      cachedCheck('disk', async () => {
        const info = await statfs(this.config.DATA_DIR).catch(() => null);
        if (!info || info.blocks === 0) return { state: 'unknown' as const };
        const free = Number(info.bavail) / Number(info.blocks);
        return free < 0.05 ? { state: 'unhealthy' as const, detail: 'under 5% free' } : free < 0.1 ? { state: 'degraded' as const, detail: 'under 10% free' } : { state: 'healthy' as const };
      }),
    ];
  }

  /** A module is as healthy as the worst alert it has open. */
  private moduleCheck(orgId: string, id: string): Check {
    return cachedCheck(id, async () => {
      const open = await this.db.select({ severity: alerts.severity }).from(alerts).where(and(eq(alerts.orgId, orgId), eq(alerts.module, id), ne(alerts.status, 'resolved')));
      if (open.some((alert) => alert.severity === 'critical')) return { state: 'unhealthy' as const, detail: 'a critical alert is open' };
      return open.length > 0 ? { state: 'degraded' as const, detail: `${open.length} open alert(s)` } : { state: 'healthy' as const };
    });
  }

  @Get()
  @Permission('settings.manage')
  async tree(@Session() session: CurrentSession) {
    const key = session.orgId;
    const platform = this.checks.get(key) ?? this.platformChecks(key);
    this.checks.set(key, platform);
    const modules = new Map<string, Check>();
    for (const { id } of moduleManifests) {
      if (!(await isModuleEnabled(this.db, key, id))) continue;
      const cached = this.moduleChecks.get(`${key}:${id}`) ?? this.moduleCheck(key, id);
      this.moduleChecks.set(`${key}:${id}`, cached);
      modules.set(id, cached);
    }
    const branch = group('modules', await Promise.all([...modules.values()].map((check) => check())));
    const root = group('platform', [...(await Promise.all(platform.map((check) => check()))), ...(modules.size > 0 ? [branch] : [])]);
    return root;
  }
}
