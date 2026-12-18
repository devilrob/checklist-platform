import { Body, Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, Post, Put, ServiceUnavailableException } from '@nestjs/common';
import { backupScheduleSchema, retentionRunSchema, retentionSchema } from '@platform/contracts';
import {
  audit, type Config, readBackupState, readRetention, readSchedule, readSystem, RETENTION_KEY, RETENTION_STATE_KEY, type RetentionRun,
  runRetention, SCHEDULE_KEY, writeSetting, writeSystem,
} from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { deleteBackup, listBackups } from '@platform/ops';
import { basename, join } from 'node:path';
import type { z } from 'zod';
import type { BackupMaker } from '../app.js';
import { BACKUPS, CONFIG } from '../context.js';

/** Backups of the whole installation and how long records are kept. Only people who manage settings. */
@Controller('api/system')
export class MaintenanceController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(CONFIG) private readonly config: Config, @Inject(BACKUPS) private readonly makeBackup: BackupMaker) {}

  private get directory() {
    return join(this.config.DATA_DIR, 'backups');
  }

  @Get('backups')
  @Permission('settings.manage')
  async backups() {
    const files = await listBackups(this.directory);
    return {
      enabled: this.config.PG_BIN !== '',
      schedule: await readSchedule(this.db),
      state: await readBackupState(this.db),
      files: files.map((item) => ({ name: basename(item.file), bytes: item.bytes, createdAt: item.createdAt.toISOString() })),
    };
  }

  @Put('backups/schedule')
  @Permission('settings.manage')
  async schedule(@Body(new Validate(backupScheduleSchema)) input: z.infer<typeof backupScheduleSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await writeSystem(this.db, SCHEDULE_KEY, input);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'backup.schedule.updated', detail: { enabled: input.enabled, hour: input.hour, keep: input.keep, extra: input.extraDirectory !== null }, requestId });
    return input;
  }

  @Post('backups')
  @HttpCode(201)
  @Permission('settings.manage')
  async create(@Session() session: CurrentSession, @RequestId() requestId: string) {
    if (!this.config.PG_BIN) throw new ServiceUnavailableException({ error: 'backups_not_configured' });
    const file = await this.makeBackup('manual');
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'backup.created', target: basename(file), requestId });
    return { name: basename(file) };
  }

  @Delete('backups/:name')
  @Permission('settings.manage')
  async remove(@Param('name') name: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    if (!(await deleteBackup(this.directory, name))) throw new NotFoundException({ error: 'not_found' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'backup.deleted', target: name, requestId });
    return { ok: true };
  }

  @Get('retention')
  @Permission('settings.manage')
  async retention(@Session() session: CurrentSession) {
    return { ...(await readRetention(this.db, session.orgId)), lastRun: await readSystem<RetentionRun>(this.db, RETENTION_STATE_KEY) };
  }

  @Put('retention')
  @Permission('settings.manage')
  async setRetention(@Body(new Validate(retentionSchema)) input: z.infer<typeof retentionSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await writeSetting(this.db, session.orgId, RETENTION_KEY, input);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'retention.updated', detail: input, requestId });
    return input;
  }

  /** Counts first: it deletes only when told `dryRun: false`. */
  @Post('retention/run')
  @HttpCode(200)
  @Permission('settings.manage')
  async run(@Body(new Validate(retentionRunSchema)) input: z.infer<typeof retentionRunSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const result = await runRetention(this.db, new Date(), input.dryRun);
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: input.dryRun ? 'retention.previewed' : 'retention.run', detail: { auditEvents: result.organizations.reduce((sum, item) => sum + item.auditEvents, 0) }, requestId });
    return result;
  }
}
