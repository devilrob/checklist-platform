import { Controller, Get, Inject } from '@nestjs/common';
import type { SystemStatus } from '@platform/contracts';
import type { Config } from '@platform/core';
import { DB, Permission } from '@platform/core/nest';
import { type Db, heartbeats } from '@platform/db';
import { isNewer, latestRelease, listBackups } from '@platform/ops';
import { eq } from 'drizzle-orm';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CONFIG } from '../context.js';
import { version } from '../version.js';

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
      availableVersion: await this.published(),
    };
  }

  private checked: { at: number; version: string | null } | null = null;

  /** Only an announcement: installing verifies the signature on the server. */
  private async published(): Promise<string | null> {
    if (this.config.UPDATE_REPOSITORY && this.config.UPDATE_TOKEN) {
      // GitHub is asked at most every few hours, however many people open the page.
      if (this.checked && Date.now() - this.checked.at < 6 * 3_600_000) return this.checked.version;
      try {
        const release = await latestRelease({ repository: this.config.UPDATE_REPOSITORY, token: this.config.UPDATE_TOKEN, channel: this.config.UPDATE_CHANNEL });
        this.checked = { at: Date.now(), version: release && isNewer(release.version, version) ? release.version : null };
      } catch {
        // A failed look is tried again in ten minutes, not hidden for hours.
        this.checked = { at: Date.now() - 6 * 3_600_000 + 600_000, version: this.checked?.version ?? null };
      }
      return this.checked.version;
    }
    if (!this.config.UPDATE_SOURCE) return null;
    try {
      const manifest = JSON.parse(await readFile(join(this.config.UPDATE_SOURCE, 'latest.json'), 'utf8')) as { version?: unknown };
      return typeof manifest.version === 'string' && isNewer(manifest.version, version) ? manifest.version : null;
    } catch {
      return null;
    }
  }
}
