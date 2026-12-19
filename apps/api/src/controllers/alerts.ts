import { Body, Controller, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { alertSettingsSchema } from '@platform/contracts';
import {
  acknowledgeAlert, ALERT_SETTINGS_KEY, alertSummary, audit, type Config, listAlerts, readAlertSettings, readBackupState, readSystem,
  requestTrail, resolveAlert, RETENTION_STATE_KEY, writeSetting,
} from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, Session, Validate } from '@platform/core/nest';
import { auditEvents, type Db, heartbeats } from '@platform/db';
import { desc, eq } from 'drizzle-orm';
import { statfs } from 'node:fs/promises';
import type { z } from 'zod';
import { CONFIG } from '../context.js';
import { version } from '../version.js';

const STATUSES = ['active', 'acknowledged', 'resolved'] as const;

/** What needs attention, and one page that shows the state of the installation. Only people who manage settings. */
@Controller('api/system')
export class AlertsController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(CONFIG) private readonly config: Config) {}

  @Get('alerts')
  @Permission('settings.manage')
  async list(@Session() session: CurrentSession, @Query('status') status?: string) {
    const wanted = STATUSES.find((item) => item === status);
    return { summary: await alertSummary(this.db, session.orgId), items: await listAlerts(this.db, session.orgId, wanted) };
  }

  @Get('alerts/settings')
  @Permission('settings.manage')
  settings(@Session() session: CurrentSession) {
    return readAlertSettings(this.db, session.orgId);
  }

  @Put('alerts/settings')
  @Permission('settings.manage')
  async saveSettings(@Body(new Validate(alertSettingsSchema)) input: z.infer<typeof alertSettingsSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await writeSetting(this.db, session.orgId, ALERT_SETTINGS_KEY, input);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'alerts.settings.updated', detail: { emailEnabled: input.emailEnabled, recipients: input.recipients.length }, requestId });
    return input;
  }

  @Post('alerts/:id/ack')
  @HttpCode(200)
  @Permission('settings.manage')
  async acknowledge(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    if (!(await acknowledgeAlert(this.db, session.orgId, id, session.email))) throw new NotFoundException({ error: 'not_found' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'alert.acknowledged', target: id, requestId });
    return { ok: true };
  }

  @Post('alerts/:id/resolve')
  @HttpCode(200)
  @Permission('settings.manage')
  async resolve(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    if (!(await resolveAlert(this.db, session.orgId, { id }, session.email))) throw new NotFoundException({ error: 'not_found' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'alert.resolved', target: id, requestId });
    return { ok: true };
  }

  @Get('overview')
  @Permission('settings.manage')
  async overview(@Session() session: CurrentSession) {
    const [worker] = await this.db.select().from(heartbeats).where(eq(heartbeats.name, 'worker'));
    const disk = await statfs(this.config.DATA_DIR).then((info) => ({ free: Number(info.bavail) * Number(info.bsize), total: Number(info.blocks) * Number(info.bsize) }), () => null);
    const recent = await this.db.select({ at: auditEvents.at, actor: auditEvents.actor, action: auditEvents.action, target: auditEvents.target }).from(auditEvents).where(eq(auditEvents.orgId, session.orgId)).orderBy(desc(auditEvents.id)).limit(10);
    return {
      version,
      worker: { running: worker !== undefined && Date.now() - worker.at.getTime() < 120_000, lastSeen: worker?.at.toISOString() ?? null },
      backups: { enabled: this.config.PG_BIN !== '', ...(await readBackupState(this.db)) },
      retention: await readSystem(this.db, RETENTION_STATE_KEY),
      disk,
      alerts: await alertSummary(this.db, session.orgId),
      recentErrors: requestTrail.errors().slice(0, 10),
      slowRequests: requestTrail.slowest().slice(0, 10),
      recentActivity: recent.map((event) => ({ ...event, at: event.at.toISOString() })),
    };
  }
}
