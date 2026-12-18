import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { DB, Public } from '@platform/core/nest';
import { type Db, heartbeats } from '@platform/db';
import { eq, sql } from 'drizzle-orm';

@Controller('api/health')
export class HealthController {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Fails when the database does not answer, so a monitor sees a real outage. */
  @Get()
  @Public()
  async health() {
    await this.db.execute(sql`select 1`);
    return { status: 'ok' };
  }

  /** For a load balancer or a monitor: not ready when the database or the worker is down. Says which, and nothing else. */
  @Get('ready')
  @Public()
  async ready() {
    const database = await this.db.execute(sql`select 1`).then(() => true, () => false);
    const [worker] = database ? await this.db.select().from(heartbeats).where(eq(heartbeats.name, 'worker')) : [];
    const checks = { database, worker: worker !== undefined && Date.now() - worker.at.getTime() < 120_000 };
    if (!checks.database || !checks.worker) throw new ServiceUnavailableException({ error: 'not_ready', checks });
    return { status: 'ok', checks };
  }
}
