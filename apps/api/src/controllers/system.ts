import { Controller, Get, Inject } from '@nestjs/common';
import type { SystemStatus } from '@platform/contracts';
import type { Config } from '@platform/core';
import { DB, Permission } from '@platform/core/nest';
import { type Db, heartbeats } from '@platform/db';
import { listBackups } from '@platform/ops';
import { eq } from 'drizzle-orm';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CONFIG } from '../context.js';
import { isNewer, version } from '../version.js';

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

  /** Only an announcement: installing verifies the signature on the server. */
  private async published(): Promise<string | null> {
    if (!this.config.UPDATE_SOURCE) return null;
    try {
      const manifest = JSON.parse(await readFile(join(this.config.UPDATE_SOURCE, 'latest.json'), 'utf8')) as { version?: unknown };
      return typeof manifest.version === 'string' && isNewer(manifest.version, version) ? manifest.version : null;
    } catch {
      return null;
    }
  }
}
