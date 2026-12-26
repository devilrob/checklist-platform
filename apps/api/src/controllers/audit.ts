import { BadRequestException, Controller, Get, Inject, Query } from '@nestjs/common';
import type { AuditRow } from '@platform/contracts';
import { type CurrentSession, DB, Permission, Session } from '@platform/core/nest';
import { auditEvents, type Db } from '@platform/db';
import { and, desc, eq, gte, ilike, like, lt, lte } from 'drizzle-orm';

const PAGE = 50;

@Controller('api/audit')
export class AuditController {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Newest first; `before` is the last id of the previous page. */
  @Get()
  @Permission('audit.read')
  async list(
    @Session() session: CurrentSession,
    @Query('before') before?: string, @Query('action') action?: string, @Query('actor') actor?: string,
    @Query('since') since?: string, @Query('until') until?: string,
  ): Promise<AuditRow[]> {
    const cursor = Number(before);
    const date = (value: string | undefined) => {
      if (!value) return undefined;
      const parsed = new Date(value);
      if (Number.isNaN(parsed.getTime())) throw new BadRequestException({ error: 'invalid_date' });
      return parsed;
    };
    const from = date(since);
    const to = date(until);
    // `action` matches the start of the name (`permission.` finds every denial); the characters LIKE treats as patterns are escaped.
    const plain = (text: string) => text.replaceAll(/[\\%_]/g, '\\$&');
    const prefix = action ? `${plain(action.slice(0, 80))}%` : undefined;
    const rows = await this.db
      .select()
      .from(auditEvents)
      .where(and(
        eq(auditEvents.orgId, session.orgId),
        Number.isSafeInteger(cursor) && cursor > 0 ? lt(auditEvents.id, cursor) : undefined,
        prefix ? like(auditEvents.action, prefix) : undefined,
        actor ? ilike(auditEvents.actor, `%${plain(actor.slice(0, 254))}%`) : undefined,
        from ? gte(auditEvents.at, from) : undefined,
        to ? lte(auditEvents.at, to) : undefined,
      ))
      .orderBy(desc(auditEvents.id))
      .limit(PAGE);
    return rows.map(({ id, at, actor, action, target, requestId }) => ({ id, at: at.toISOString(), actor, action, target, requestId }));
  }
}
