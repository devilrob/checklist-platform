import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Res } from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession, DB, JOBS, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { type Jobs, LONG_JOB } from '@platform/jobs';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { manifest } from './manifest.js';
import { sourcesZip } from './report-sources.js';
import { previewMail } from './report-run.js';
import { reportRuns } from './schema.js';

const runInfo = {
  id: reportRuns.id, requestedBy: reportRuns.requestedBy, createdAt: reportRuns.createdAt, finishedAt: reportRuns.finishedAt, status: reportRuns.status, fileName: reportRuns.fileName,
  devices: reportRuns.devices, findings: reportRuns.findings, uploads: reportRuns.uploads, error: reportRuns.error, durationMs: reportRuns.durationMs, mail: reportRuns.mail,
};
const askSchema = z.object({ send: z.boolean().default(false) });
const testSchema = z.object({ to: z.string().trim().max(254).regex(/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/) });
const notFound = () => new NotFoundException({ error: 'not_found' });

interface Reply { header(name: string, value: string): Reply; send(body: Buffer): void }

/** The reports asked for: each is kept, so the same workbook can be downloaded again and its email seen. */
@Controller('api/inventory/report-runs')
@RequiresModule(manifest.id)
export class ReportRunsController {
  constructor(@Inject(DB) private readonly db: Db, @Inject(JOBS) private readonly jobs: Jobs) {}

  @Get()
  @Permission('inventory.vulns.read')
  async list(@Session() session: CurrentSession) {
    return this.db.select(runInfo).from(reportRuns).where(eq(reportRuns.orgId, session.orgId)).orderBy(desc(reportRuns.createdAt)).limit(100);
  }

  /** Asks the worker to build the workbook, and to send it if asked. The answer comes back in the list. */
  @Post()
  @HttpCode(202)
  @Permission('inventory.vulns.read')
  async ask(@Body(new Validate(askSchema)) input: { send: boolean }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    if (input.send && !session.permissions.includes('inventory.manage')) throw new BadRequestException({ error: 'send_not_allowed' });
    const [run] = await this.db.insert(reportRuns).values({ orgId: session.orgId, requestedBy: session.email, status: 'queued' }).returning(runInfo);
    await this.jobs.send(LONG_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { report: run!.id, send: input.send }, requestId });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.report.requested', target: run!.id, detail: { send: input.send }, requestId });
    return run;
  }

  @Get(':id/download')
  @Permission('inventory.vulns.read')
  async download(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @Res() reply: Reply) {
    const [run] = await this.db.select({ fileName: reportRuns.fileName, content: reportRuns.content }).from(reportRuns).where(and(eq(reportRuns.id, id), eq(reportRuns.orgId, session.orgId)));
    if (!run?.content) throw notFound();
    reply
      .header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('content-disposition', `attachment; filename="${run.fileName.replaceAll('"', '')}"`)
      .header('cache-control', 'no-store')
      .send(run.content);
  }

  /** The sources as they were when that report was made, one CSV each. */
  @Get(':id/sources.zip')
  @Permission('inventory.vulns.read')
  async sources(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @Res() reply: Reply) {
    const [run] = await this.db.select({ createdAt: reportRuns.createdAt, fileName: reportRuns.fileName }).from(reportRuns).where(and(eq(reportRuns.id, id), eq(reportRuns.orgId, session.orgId)));
    if (!run) throw notFound();
    reply
      .header('content-type', 'application/zip')
      .header('content-disposition', `attachment; filename="${(run.fileName || 'report').replace(/\.xlsx$/i, '').replace(/[^\w.-]+/g, '-')}-sources.zip"`)
      .header('cache-control', 'no-store')
      .send(await sourcesZip(this.db, session.orgId, run.createdAt));
  }

  @Delete(':id')
  @HttpCode(200)
  @Permission('inventory.manage')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [gone] = await this.db.delete(reportRuns).where(and(eq(reportRuns.id, id), eq(reportRuns.orgId, session.orgId))).returning({ id: reportRuns.id });
    if (!gone) throw notFound();
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.report.removed', target: id, requestId });
    return { ok: true };
  }

  /** The message as it would go, and to whom. Nothing is sent. */
  @Post('email-preview')
  @HttpCode(200)
  @Permission('inventory.manage')
  preview(@Session() session: CurrentSession) {
    return previewMail(this.db, session.orgId);
  }

  /** Sends one short message to one address, to try the mail settings. */
  @Post('test-email')
  @HttpCode(202)
  @Permission('inventory.manage')
  async testEmail(@Body(new Validate(testSchema)) input: { to: string }, @Session() session: CurrentSession, @RequestId() requestId: string) {
    await this.jobs.send(LONG_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { testEmail: input.to }, requestId });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.report.test_email', requestId });
    return {};
  }

  /** Sends a kept workbook again, to the people set in the report settings. */
  @Post(':id/send')
  @HttpCode(202)
  @Permission('inventory.manage')
  async resend(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const [run] = await this.db.select({ status: reportRuns.status }).from(reportRuns).where(and(eq(reportRuns.id, id), eq(reportRuns.orgId, session.orgId)));
    if (!run) throw notFound();
    if (run.status !== 'ok') throw new BadRequestException({ error: 'report_not_ready' });
    await this.jobs.send(LONG_JOB, { moduleId: manifest.id, orgId: session.orgId, data: { sendReport: id }, requestId });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.report.resend', target: id, requestId });
    return {};
  }
}
