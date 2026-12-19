import { Body, Controller, Get, HttpCode, Inject, NotFoundException, Param, Post } from '@nestjs/common';
import { historyCleanupSchema } from '@platform/contracts';
import { audit, type Config } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, Session, Validate } from '@platform/core/nest';
import { type Db, updateHistory } from '@platform/db';
import { readUpdateStatus } from '@platform/ops';
import { and, desc, eq, lt, notInArray, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { CONFIG } from '../context.js';

const KEPT = 200;
/** An update that has said nothing for this long is not still running. */
const STALLED_MS = 15 * 60_000;

/** The updates this installation has carried out. The updater service writes a status file; it is copied here as it changes. */
@Controller('api/system/updates/history')
export class UpdateHistoryController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(CONFIG) private readonly config: Config) {}

  /** Records the latest status of the updater, once per update, and keeps the newest 200. */
  private async sync(): Promise<void> {
    const status = await readUpdateStatus(this.config.DATA_DIR);
    if (!status) return;
    const row = {
      id: status.id, requestedBy: status.requestedBy, fromVersion: status.from, toVersion: status.to, state: status.state,
      startedAt: new Date(status.startedAt), finishedAt: status.finishedAt ? new Date(status.finishedAt) : null, steps: status.steps, error: status.error,
    };
    // A row already closed by hand (reconciled) is not reopened by an old status file.
    await this.db.insert(updateHistory).values(row).onConflictDoUpdate({
      target: updateHistory.id,
      set: { toVersion: row.toVersion, state: row.state, finishedAt: row.finishedAt, steps: row.steps, error: row.error },
      setWhere: sql`${updateHistory.state} = 'running'`,
    });
    const newest = await this.db.select({ id: updateHistory.id }).from(updateHistory).orderBy(desc(updateHistory.startedAt)).limit(KEPT);
    await this.db.delete(updateHistory).where(notInArray(updateHistory.id, newest.map((item) => item.id)));
  }

  @Get()
  @Permission('settings.manage')
  async list() {
    await this.sync();
    const rows = await this.db.select().from(updateHistory).orderBy(desc(updateHistory.startedAt)).limit(KEPT);
    return rows.map(({ steps, ...rest }) => ({ ...rest, steps: steps.length }));
  }

  @Get(':id/log')
  @Permission('settings.manage')
  async log(@Param('id') id: string) {
    await this.sync();
    const [row] = await this.db.select().from(updateHistory).where(eq(updateHistory.id, id));
    if (!row) throw new NotFoundException({ error: 'not_found' });
    return { id: row.id, state: row.state, error: row.error, steps: row.steps };
  }

  /** Marks as failed the updates that say running but have not moved in 15 minutes: the history, not the installation, is repaired. */
  @Post('reconcile')
  @HttpCode(200)
  @Permission('system.update')
  async reconcile(@Session() session: CurrentSession, @RequestId() requestId: string) {
    await this.sync();
    const fixed = await this.db.update(updateHistory)
      .set({ state: 'failed', finishedAt: new Date(), error: 'stalled' })
      .where(and(eq(updateHistory.state, 'running'), lt(updateHistory.startedAt, new Date(Date.now() - STALLED_MS))))
      .returning({ id: updateHistory.id });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'updates.history.reconciled', detail: { fixed: fixed.length }, requestId });
    return { fixed: fixed.length };
  }

  /** Removes entries older than 30, 90 or 180 days, or all of them; never the backups. */
  @Post('cleanup')
  @HttpCode(200)
  @Permission('system.update')
  async cleanup(@Body(new Validate(historyCleanupSchema)) input: z.infer<typeof historyCleanupSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const where = input.olderThanDays === null ? undefined : lt(updateHistory.startedAt, new Date(Date.now() - input.olderThanDays * 86_400_000));
    // One still running stays: it is the live record of an update in progress.
    const removed = await this.db.delete(updateHistory).where(and(where, sql`${updateHistory.state} <> 'running'`)).returning({ id: updateHistory.id });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'updates.history.cleaned', detail: { removed: removed.length, olderThanDays: input.olderThanDays }, requestId });
    return { removed: removed.length };
  }
}
