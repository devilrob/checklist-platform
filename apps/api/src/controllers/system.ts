import { Body, ConflictException, Controller, Get, HttpCode, Inject, NotFoundException, Post, ServiceUnavailableException } from '@nestjs/common';
import { restoreSchema, type SystemStatus, type UpdateInfo } from '@platform/contracts';
import { audit, type Config } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, Session, Validate } from '@platform/core/nest';
import { type Db, heartbeats } from '@platform/db';
import { compareVersions, isNewer, latestRelease, listBackups, readUpdaterInfo, readUpdateStatus, requestUpdate, type Job, updaterAlive } from '@platform/ops';
import { eq } from 'drizzle-orm';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { arch, platform } from 'node:os';
import type { z } from 'zod';
import { join } from 'node:path';
import { CONFIG } from '../context.js';
import { build, version } from '../version.js';

@Controller('api/system')
export class SystemController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(CONFIG) private readonly config: Config) {}

  @Get('status')
  @Permission('settings.manage')
  async status(): Promise<SystemStatus> {
    const [worker] = await this.db.select().from(heartbeats).where(eq(heartbeats.name, 'worker'));
    const [last] = await listBackups(join(this.config.DATA_DIR, 'backups'));
    return {
      version,
      workerRunning: worker !== undefined && Date.now() - worker.at.getTime() < 120_000,
      backupsEnabled: this.config.PG_BIN !== '',
      lastBackupAt: last?.createdAt.toISOString() ?? null,
      availableVersion: (await this.published())?.version ?? null,
    };
  }

  @Get('updates')
  @Permission('settings.manage')
  async updates(): Promise<UpdateInfo> {
    const progress = await readUpdateStatus(this.config.DATA_DIR);
    const available = await this.published();
    return {
      current: version,
      comparison: compareVersions(version, available?.version ?? this.checked?.latest ?? (this.config.UPDATE_SOURCE && !this.config.UPDATE_REPOSITORY ? version : null)),
      available,
      checkFailed: this.checked?.failed ?? false,
      updaterRunning: await updaterAlive(this.config.DATA_DIR),
      configured: Boolean(this.config.UPDATE_REPOSITORY && this.config.UPDATE_TOKEN),
      progress: progress && { id: progress.id, state: progress.state, requestedBy: progress.requestedBy, from: progress.from, to: progress.to, startedAt: progress.startedAt, finishedAt: progress.finishedAt, steps: progress.steps, error: progress.error },
    };
  }

  /** Only asks: the updater service decides what to install and checks the signature itself. */
  @Post('updates/install')
  @HttpCode(202)
  @Permission('system.update')
  async install(@Session() session: CurrentSession, @RequestId() requestId: string): Promise<{ queued: true; id: string }> {
    if (!this.config.UPDATE_REPOSITORY || !this.config.UPDATE_TOKEN) throw new ServiceUnavailableException({ error: 'updates_not_configured' });
    if (!(await updaterAlive(this.config.DATA_DIR))) throw new ServiceUnavailableException({ error: 'updater_not_running' });
    const queued = await requestUpdate(this.config.DATA_DIR, session.email);
    if (queued === 'busy') throw new ConflictException({ error: 'update_in_progress' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'system.update.requested', requestId });
    return { queued: true, id: queued.id };
  }

  /** Asks the updater to do something other than update. Refused when it is not running, or while another job is. */
  private async ask(job: Job, session: CurrentSession, requestId: string, action: string, target = ''): Promise<{ queued: true; id: string }> {
    if (!(await updaterAlive(this.config.DATA_DIR))) throw new ServiceUnavailableException({ error: 'updater_not_running' });
    const queued = await requestUpdate(this.config.DATA_DIR, session.email, new Date(), job);
    if (queued === 'busy') throw new ConflictException({ error: 'update_in_progress' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action, target, requestId });
    return { queued: true, id: queued.id };
  }

  /** Back to the version before the last update, with the data as it was then. What it would return to is shown first. */
  @Post('updates/rollback')
  @HttpCode(202)
  @Permission('system.update')
  async rollback(@Session() session: CurrentSession, @RequestId() requestId: string) {
    const info = await readUpdaterInfo(this.config.DATA_DIR);
    if (!info.previous) throw new ConflictException({ error: 'no_previous_version' });
    return this.ask({ action: 'rollback' }, session, requestId, 'system.rollback.requested', info.previous);
  }

  /** Replaces the data with one of this installation's own backups. The current data is saved first, by the updater. */
  @Post('backups/restore')
  @HttpCode(202)
  @Permission('system.update')
  async restore(@Body(new Validate(restoreSchema)) input: z.infer<typeof restoreSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const known = (await listBackups(join(this.config.DATA_DIR, 'backups'))).some((entry) => basename(entry.file) === input.backup);
    if (!known) throw new NotFoundException({ error: 'not_found' });
    return this.ask({ action: 'restore', backup: input.backup }, session, requestId, 'system.restore.requested', input.backup);
  }

  @Post('restart')
  @HttpCode(202)
  @Permission('system.update')
  restart(@Session() session: CurrentSession, @RequestId() requestId: string) {
    return this.ask({ action: 'restart' }, session, requestId, 'system.restart.requested');
  }

  /** Version, build and what this machine runs on. The restart, rollback and restore buttons need the updater, so it is said here. */
  @Get('info')
  @Permission('settings.manage')
  async info() {
    const updater = await readUpdaterInfo(this.config.DATA_DIR);
    const memory = process.memoryUsage();
    return {
      version, build, node: process.version, platform: platform(), arch: arch(), uptimeSeconds: Math.round(process.uptime()),
      memoryMb: Math.round(memory.rss / 1_048_576),
      updaterRunning: await updaterAlive(this.config.DATA_DIR),
      rollbackTo: updater.previous ?? null,
    };
  }

  /** Asks GitHub right now, for the administrator who just published a release and does not want to wait. */
  @Post('updates/check')
  @HttpCode(200)
  @Permission('system.update')
  async check(): Promise<UpdateInfo> {
    // Expired, not forgotten: if this look fails, the release already known stays on screen.
    if (this.checked) this.checked = { ...this.checked, at: 0 };
    return this.updates();
  }

  private checked: { at: number; failed: boolean; release: { version: string; notes: string } | null; latest: string | null } | null = null;

  /** Only an announcement: installing verifies the signature on the server. */
  private async published(): Promise<{ version: string; notes: string } | null> {
    if (this.config.UPDATE_REPOSITORY && this.config.UPDATE_TOKEN) {
      // GitHub is asked at most every few minutes, however many people open the page.
      if (this.checked && Date.now() - this.checked.at < (this.checked.failed ? 60_000 : 300_000)) return this.checked.release;
      try {
        const release = await latestRelease({ repository: this.config.UPDATE_REPOSITORY, token: this.config.UPDATE_TOKEN, channel: this.config.UPDATE_CHANNEL });
        this.checked = { at: Date.now(), failed: false, latest: release?.version ?? null, release: release && isNewer(release.version, version) ? { version: release.version, notes: release.notes } : null };
      } catch {
        this.checked = { at: Date.now(), failed: true, latest: this.checked?.latest ?? null, release: this.checked?.release ?? null };
      }
      return this.checked.release;
    }
    if (!this.config.UPDATE_SOURCE) return null;
    try {
      const manifest = JSON.parse(await readFile(join(this.config.UPDATE_SOURCE, 'latest.json'), 'utf8')) as { version?: unknown };
      return typeof manifest.version === 'string' && isNewer(manifest.version, version) ? { version: manifest.version, notes: '' } : null;
    } catch {
      return null;
    }
  }
}
