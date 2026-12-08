import { Controller, Get, Inject } from '@nestjs/common';
import { DB, Public } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { sql } from 'drizzle-orm';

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
}
