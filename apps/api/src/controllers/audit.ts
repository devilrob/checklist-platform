import { Controller, Get, Inject, Query } from '@nestjs/common';
import type { AuditRow } from '@platform/contracts';
import { type CurrentSession, DB, Permission, Session } from '@platform/core/nest';
import { auditEvents, type Db } from '@platform/db';
import { and, desc, eq, lt } from 'drizzle-orm';

const PAGE = 50;

@Controller('api/audit')
export class AuditController {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Newest first; `before` is the last id of the previous page. */
  @Get()
  @Permission('audit.read')
  async list(@Session() session: CurrentSession, @Query('before') before?: string): Promise<AuditRow[]> {
    const cursor = Number(before);
    const rows = await this.db
      .select()
      .from(auditEvents)
      .where(and(eq(auditEvents.orgId, session.orgId), Number.isSafeInteger(cursor) && cursor > 0 ? lt(auditEvents.id, cursor) : undefined))
      .orderBy(desc(auditEvents.id))
      .limit(PAGE);
    return rows.map(({ id, at, actor, action, target, requestId }) => ({ id, at: at.toISOString(), actor, action, target, requestId }));
  }
}
