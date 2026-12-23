import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, PayloadTooLargeException, Post, Put, Query, Req,
} from '@nestjs/common';
import { audit, writeSetting } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import { type Db, users } from '@platform/db';
import { and, asc, desc, eq, notInArray } from 'drizzle-orm';
import { z } from 'zod';
import { parseReport } from './greenbone.js';
import { type Action, BUCKETS, CLOSED, isClosed, InvalidTransition, pausedMs, slaOf, type Status, STATUSES, userTransition } from './lifecycle.js';
import { manifest } from './manifest.js';
import {
  type CoveragePage, type CoverageState, COVERAGE_STATES, type FindingDetail, type FindingPage, type FindingView, PAGE_SIZE, type ReportInfo, type Settings,
} from './model.js';
import { MAX_FILE_BYTES, Refused } from './readers.js';
import { loadReport } from './load-report.js';
import { readScanMonth } from './scan-month.js';
import { findingEvents, findings, scanReports } from './schema.js';
import { coverageOf, ownersIn } from './coverage.js';
import { categoryOf, effective } from './exception-policy.js';
import { filterCoverage, scopeSummary, healthByScope } from './coverage-filter.js';
import { coverageTrend, recurringExceptions, scannerHistory } from './coverage-trend.js';
import { loadAssets, readSettings } from './store.js';
import { SETTINGS_KEY } from './model.js';

interface UploadRequest {
  file(): Promise<{ filename: string; toBuffer(): Promise<Buffer> } | undefined>;
}

const DAY = 86_400_000;
const pinSchema = z.object({ key: z.string().min(1).max(200), scope: z.enum(['workstation', 'server', 'network', 'pos', 'other']).nullable(), reason: z.string().trim().max(300).default('') }).refine((value) => value.scope === null || value.reason.length >= 3, { path: ['reason'], message: 'reason_required' });
const notFound = () => new NotFoundException({ error: 'not_found' });
const one = (value: string | undefined) => (value ?? '').trim();

const reportInfo = (row: typeof scanReports.$inferSelect): ReportInfo => ({
  id: row.id, taskId: row.taskId, taskName: row.taskName, scanEnd: row.scanEnd.toISOString(), fileName: row.fileName, uploadedBy: row.uploadedBy, at: row.createdAt.toISOString(),
  hosts: row.hosts.length, hostsComplete: row.hostsComplete, resultCount: row.resultCount, outcome: row.outcome,
  durationSeconds: row.scanStart && row.scanStart <= row.scanEnd ? Math.round((row.scanEnd.getTime() - row.scanStart.getTime()) / 1000) : null, severity: row.severity,
});

export const view = (row: typeof findings.$inferSelect, rules: Settings['vulnerabilities'], inventory: Set<string>, now: number): FindingView => {
  const riskExpired = row.status === 'RISK_ACCEPTED' && row.risk?.status === 'approved' && Date.parse(row.risk.expiresAt) <= now;
  // An acceptance that ran out stops pausing the clock even before the daily task reopens the finding.
  const status: Status = riskExpired ? 'OPEN' : row.status;
  return {
    id: row.id, assetKey: row.assetKey, hostname: row.hostname, ip: row.ip, title: row.title, oid: row.oid, port: row.port, protocol: row.protocol, severity: row.severity, bucket: row.bucket,
    cves: row.cves, summary: row.summary, solution: row.solution, status: row.status, firstSeen: row.firstSeen.toISOString(), lastSeen: row.lastSeen.toISOString(),
    assigneeId: row.assigneeId, assigneeName: row.assigneeName, risk: row.risk ?? null,
    sla: slaOf({ status, bucket: row.bucket, clockStart: riskExpired ? new Date(row.clockStart.getTime() + pausedMs(row.risk)) : row.clockStart }, { days: rules.slaDays, warnPercent: rules.warnPercent }, now),
    inInventory: inventory.has(row.assetKey),
  };
};

const reasonText = z.string().trim().min(5).max(1000);
const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('assign'), userId: z.uuid(), reason: reasonText.optional() }),
  z.object({ action: z.literal('unassign'), reason: reasonText }),
  z.object({ action: z.literal('start_remediation') }),
  z.object({ action: z.literal('record_evidence'), details: z.string().trim().min(5).max(2000), ticket: z.string().trim().min(1).max(200) }),
  z.object({ action: z.literal('request_risk'), justification: z.string().trim().min(10).max(2000), controls: z.string().trim().min(10).max(2000), expiresAt: z.iso.datetime() }),
]).and(z.object({ clientId: z.uuid().optional() }));
type ActionBody = z.infer<typeof actionSchema>;
const decisionSchema = z.object({ reason: reasonText.optional(), clientId: z.uuid().optional() });

@Controller('api/inventory/vulnerabilities')
@RequiresModule(manifest.id)
export class VulnerabilitiesController {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** A finished Greenbone report is read, checked and applied to the findings, or refused with the reason. The same report twice changes nothing. */
  @Post('reports')
  @Permission('inventory.vulns.upload')
  async upload(@Req() request: UploadRequest, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<ReportInfo & { alreadyLoaded: boolean }> {
    const part = await request.file();
    if (!part) throw new BadRequestException({ error: 'file_required' });
    const content = await part.toBuffer().catch((error: { statusCode?: number }) => {
      if (error.statusCode === 413) throw new PayloadTooLargeException({ error: 'file_too_large' });
      throw error;
    });
    if (content.length > MAX_FILE_BYTES) throw new PayloadTooLargeException({ error: 'file_too_large' });
    const fileName = part.filename.replace(/[\p{Cc}\\/]/gu, '_').slice(-255);
    let report;
    try {
      report = parseReport(content.toString('utf8'));
    } catch (error) {
      if (error instanceof Refused) throw new BadRequestException({ error: error.code });
      throw error;
    }
    const loaded = await loadReport(this.db, session.orgId, report, fileName, session.email);
    if (!loaded) throw new ConflictException({ error: 'report_already_loading' });
    const { row, alreadyLoaded } = loaded;
    if (!alreadyLoaded) await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.report.loaded', target: row.id, detail: { fileName, task: report.taskName, ...row.outcome }, requestId });
    return { ...reportInfo(row), alreadyLoaded };
  }

  @Get('reports')
  @Permission('inventory.vulns.read')
  async reports(@Session() session: CurrentSession): Promise<ReportInfo[]> {
    const rows = await this.db.select().from(scanReports).where(eq(scanReports.orgId, session.orgId)).orderBy(desc(scanReports.scanEnd)).limit(100);
    return rows.map(reportInfo);
  }

  @Get('findings')
  @Permission('inventory.vulns.read')
  async list(
    @Session() session: CurrentSession,
    @Query('q') q?: string, @Query('status') status?: string, @Query('bucket') bucket?: string, @Query('sla') sla?: string, @Query('assignee') assignee?: string, @Query('period') period?: string, @Query('page') pageText?: string,
  ): Promise<FindingPage> {
    const [month, settings, rows, assets] = await Promise.all([
      readScanMonth(this.db, session.orgId), readSettings(this.db, session.orgId), this.db.select().from(findings).where(eq(findings.orgId, session.orgId)), loadAssets(this.db, session.orgId),
    ]);
    const inventory = new Set(assets.map((asset) => asset.key));
    const now = Date.now();
    const views = (list: typeof rows) => list.map((row) => view(row, settings.vulnerabilities, inventory, now));
    const all = views(rows.filter(month.counts));
    const earlier = views(rows.filter((row) => !month.counts(row)));
    const live = all.filter((finding) => !isClosed(finding.status));
    const summary: FindingPage['summary'] = {
      byStatus: Object.fromEntries(STATUSES.map((name) => [name, all.filter((finding) => finding.status === name).length])),
      byBucket: Object.fromEntries(BUCKETS.map((name) => [name, live.filter((finding) => finding.bucket === name).length])),
      overdue: live.filter((finding) => finding.sla.state === 'overdue').length,
      unassigned: live.filter((finding) => !finding.assigneeId && finding.status !== 'RISK_ACCEPTED').length,
      open: live.length,
      earlierOpen: earlier.filter((finding) => !isClosed(finding.status)).length,
    };
    const needle = one(q).toLowerCase();
    const wantedStatus = one(status);
    // Unless asked, only what a scan of the month looked for: the same findings the numbers count.
    const listed = period === 'all' ? [...all, ...earlier] : period === 'earlier' ? earlier : all;
    const filtered = listed.filter((finding) => {
      // Without a filter the list is what still needs work, not what was fixed long ago.
      if (!wantedStatus && isClosed(finding.status)) return false;
      if (wantedStatus && finding.status !== wantedStatus) return false;
      if (bucket && finding.bucket !== bucket) return false;
      if (sla && finding.sla.state !== sla) return false;
      if (assignee === 'none' ? finding.assigneeId : assignee && finding.assigneeId !== assignee) return false;
      return !needle || [finding.hostname, finding.ip, finding.title, finding.assetKey, ...finding.cves].some((value) => value.toLowerCase().includes(needle));
    }).sort((a, b) => b.severity - a.severity || Date.parse(a.sla.dueAt) - Date.parse(b.sla.dueAt));
    const page = Math.max(1, Math.floor(Number(pageText)) || 1);
    return { items: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: filtered.length, page, pageSize: PAGE_SIZE, summary, month: month.month };
  }

  @Get('findings/:id')
  @Permission('inventory.vulns.read')
  async detail(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession): Promise<FindingDetail> {
    const [row] = await this.db.select().from(findings).where(and(eq(findings.id, id), eq(findings.orgId, session.orgId)));
    if (!row) throw notFound();
    const [settings, assets, events] = await Promise.all([
      readSettings(this.db, session.orgId), loadAssets(this.db, session.orgId),
      this.db.select().from(findingEvents).where(and(eq(findingEvents.findingId, id), eq(findingEvents.orgId, session.orgId))).orderBy(asc(findingEvents.at)),
    ]);
    return {
      finding: { ...view(row, settings.vulnerabilities, new Set(assets.map((asset) => asset.key)), Date.now()), evidence: row.evidence },
      events: events.map((event) => ({ at: event.at.toISOString(), actor: event.actor, rule: event.rule, from: event.fromStatus, to: event.toStatus, detail: event.detail })),
    };
  }

  /** Who can be given a finding: the active people of this organization. */
  @Get('assignees')
  @Permission('inventory.vulns.read')
  assignees(@Session() session: CurrentSession): Promise<{ id: string; name: string }[]> {
    return this.db.select({ id: users.id, name: users.displayName }).from(users).where(and(eq(users.orgId, session.orgId), eq(users.active, true))).orderBy(asc(users.displayName));
  }

  @Post('findings/:id/actions')
  @HttpCode(200)
  @Permission('inventory.vulns.work')
  async act(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(actionSchema)) body: ActionBody, @Session() session: CurrentSession, @RequestId() requestId: string): Promise<FindingDetail> {
    const settings = await readSettings(this.db, session.orgId);
    const rules = settings.vulnerabilities;
    await this.db.transaction(async (tx) => {
      const [row] = await tx.select().from(findings).where(and(eq(findings.id, id), eq(findings.orgId, session.orgId))).for('update');
      if (!row) throw notFound();
      if (body.clientId) {
        const [done] = await tx.select({ id: findingEvents.id }).from(findingEvents).where(and(eq(findingEvents.orgId, session.orgId), eq(findingEvents.key, `act:${id}:${body.clientId}`)));
        if (done) return;
      }
      const now = new Date();
      let action: Action = body.action;
      const set: Partial<typeof findings.$inferInsert> = { updatedAt: now };
      const detail: Record<string, unknown> = {};
      if (body.action === 'assign') {
        const [person] = await tx.select({ id: users.id, name: users.displayName }).from(users).where(and(eq(users.id, body.userId), eq(users.orgId, session.orgId), eq(users.active, true)));
        if (!person) throw new BadRequestException({ error: 'assignee_invalid' });
        if (row.assigneeId === person.id) return;
        if (row.assigneeId) {
          if (!body.reason) throw new BadRequestException({ error: 'reason_required' });
          action = 'reassign';
        }
        set.assigneeId = person.id;
        set.assigneeName = person.name;
        Object.assign(detail, { assignee: person.name, reason: body.reason ?? null, previous: row.assigneeName });
      } else if (body.action === 'unassign') {
        if (!row.assigneeId) return;
        set.assigneeId = null;
        set.assigneeName = null;
        Object.assign(detail, { reason: body.reason, previous: row.assigneeName });
      } else if (body.action === 'start_remediation') {
        if (!row.assigneeId) throw new BadRequestException({ error: 'assignee_required' });
      } else if (body.action === 'record_evidence') {
        set.evidence = [...row.evidence, { details: body.details, ticket: body.ticket, by: session.email, at: now.toISOString() }];
        Object.assign(detail, { ticket: body.ticket });
      } else {
        const expires = Date.parse(body.expiresAt);
        if (!Number.isFinite(expires) || expires <= now.getTime() || expires > now.getTime() + rules.riskMaxDays * DAY) throw new BadRequestException({ error: 'risk_expiry_invalid', maxDays: rules.riskMaxDays });
        if (row.risk?.status === 'pending') throw new ConflictException({ error: 'risk_already_pending' });
        set.risk = { status: 'pending', requestedBy: session.email, justification: body.justification, controls: body.controls, expiresAt: new Date(expires).toISOString() };
        action = 'request_risk';
        Object.assign(detail, { expiresAt: set.risk.expiresAt, justification: body.justification, controls: body.controls });
      }
      let next;
      try {
        next = userTransition(action, row.status);
      } catch (error) {
        if (error instanceof InvalidTransition) throw new ConflictException({ error: 'invalid_transition', action, status: row.status });
        throw error;
      }
      set.status = next.status;
      await tx.update(findings).set(set).where(and(eq(findings.id, id), eq(findings.orgId, session.orgId)));
      await tx.insert(findingEvents).values({
        orgId: session.orgId, findingId: id, actor: session.email, rule: next.rule, fromStatus: row.status, toStatus: next.status, detail, key: `act:${id}:${body.clientId ?? crypto.randomUUID()}`,
      });
      await audit(tx, { orgId: session.orgId, actor: session.email, action: `inventory.finding.${action}`, target: id, detail, requestId });
    });
    return this.detail(id, session);
  }

  /** Someone other than the person who asked decides on a risk acceptance. */
  @Post('findings/:id/risk/:decision')
  @HttpCode(200)
  @Permission('inventory.vulns.approve')
  async decide(
    @Param('id', ParseUUIDPipe) id: string, @Param('decision') decision: string, @Body(new Validate(decisionSchema)) body: z.infer<typeof decisionSchema>,
    @Session() session: CurrentSession, @RequestId() requestId: string,
  ): Promise<FindingDetail> {
    if (decision !== 'approve' && decision !== 'reject') throw notFound();
    if (decision === 'reject' && !body.reason) throw new BadRequestException({ error: 'reason_required' });
    await this.db.transaction(async (tx) => {
      const [row] = await tx.select().from(findings).where(and(eq(findings.id, id), eq(findings.orgId, session.orgId))).for('update');
      if (!row) throw notFound();
      if (body.clientId) {
        const [done] = await tx.select({ id: findingEvents.id }).from(findingEvents).where(and(eq(findingEvents.orgId, session.orgId), eq(findingEvents.key, `act:${id}:${body.clientId}`)));
        if (done) return;
      }
      if (row.risk?.status !== 'pending') throw new ConflictException({ error: 'no_pending_risk' });
      if (row.risk.requestedBy === session.email) throw new ForbiddenException({ error: 'own_request' });
      if (decision === 'approve' && Date.parse(row.risk.expiresAt) <= Date.now()) throw new ConflictException({ error: 'risk_request_expired' });
      const action: Action = decision === 'approve' ? 'approve_risk' : 'reject_risk';
      let next;
      try {
        next = userTransition(action, row.status);
      } catch (error) {
        if (error instanceof InvalidTransition) throw new ConflictException({ error: 'invalid_transition', action, status: row.status });
        throw error;
      }
      const risk = decision === 'approve' ? { ...row.risk, status: 'approved' as const, approvedBy: session.email, approvedAt: new Date().toISOString() } : null;
      await tx.update(findings).set({ status: next.status, risk, updatedAt: new Date() }).where(and(eq(findings.id, id), eq(findings.orgId, session.orgId)));
      await tx.insert(findingEvents).values({
        orgId: session.orgId, findingId: id, actor: session.email, rule: next.rule, fromStatus: row.status, toStatus: next.status,
        detail: { requestedBy: row.risk.requestedBy, expiresAt: row.risk.expiresAt, justification: row.risk.justification, controls: row.risk.controls, reason: body.reason ?? null }, key: `act:${id}:${body.clientId ?? crypto.randomUUID()}`,
      });
      await audit(tx, { orgId: session.orgId, actor: session.email, action: `inventory.finding.risk.${decision}`, target: id, detail: { requestedBy: row.risk.requestedBy }, requestId });
    });
    return this.detail(id, session);
  }

  /** How much of the inventory had a valid scan over time, read from what was written when each report was loaded. */
  /** Devices that keep coming back without a valid scan, the same way, in three or more reports. */
  @Get('recurring-exceptions')
  @Permission('inventory.vulns.read')
  recurring(@Session() session: CurrentSession, @Query('days') days?: string) {
    return recurringExceptions(this.db, session.orgId, Number(days));
  }

  @Get('scanner-history')
  @Permission('inventory.vulns.read')
  scanners(@Session() session: CurrentSession, @Query('days') days?: string) {
    return scannerHistory(this.db, session.orgId, Number(days));
  }

  @Get('coverage-trend')
  @Permission('inventory.vulns.read')
  coverageTrend(@Session() session: CurrentSession, @Query('days') days?: string) {
    return coverageTrend(this.db, session.orgId, Number(days));
  }

  /** Which inventory devices the reports looked at, and which nobody has scanned. */
  /** Why a device stands where it does in the coverage: the report that named it, the sources that see it, its scanner, and its findings. */
  @Get('coverage/device')
  @Permission('inventory.vulns.read')
  async device(@Query('key') key: string | undefined, @Session() session: CurrentSession) {
    const { rows, scanners, unmatched } = await coverageOf(this.db, session.orgId);
    const row = rows.find((entry) => entry.key === key);
    if (!row) throw new NotFoundException({ error: 'not_found' });
    const settings = await readSettings(this.db, session.orgId);
    const month = await readScanMonth(this.db, session.orgId);
    const own = await this.db.select().from(findings).where(and(eq(findings.orgId, session.orgId), notInArray(findings.status, CLOSED)));
    const owner = ownersIn(await loadAssets(this.db, session.orgId));
    const open = own.filter((finding) => owner(finding) === row.key).map((finding) => ({ id: finding.id, title: finding.title, bucket: finding.bucket, status: finding.status, earlier: !month.counts(finding) }));
    const tasks = scanners.filter((scanner) => scanner.scope === row.scope);
    const category = categoryOf(row);
    return { row, pin: settings.vulnerabilities.deviceScopes[row.key] ?? null, health: healthByScope(scanners).get(row.scope) ?? 'unknown', tasks, evidenceDays: settings.vulnerabilities.evidenceDays[row.scope], category, rule: category ? effective(settings.exceptionPolicy, category) : null, review: unmatched.filter((host) => host.reason === 'review').slice(0, 5), findings: open };
  }

  /** Treats one device as another kind for the age of its scan evidence, with the reason; no scope clears it. */
  @Put('coverage/device/scope')
  @Permission('inventory.manage')
  async pinDevice(@Body(new Validate(pinSchema)) input: z.infer<typeof pinSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const { rows } = await coverageOf(this.db, session.orgId);
    if (!rows.some((row) => row.key === input.key)) throw new NotFoundException({ error: 'not_found' });
    const settings = await readSettings(this.db, session.orgId);
    const kept = Object.fromEntries(Object.entries(settings.vulnerabilities.deviceScopes).filter(([key]) => key !== input.key));
    const deviceScopes = input.scope ? { ...kept, [input.key]: { scope: input.scope, reason: input.reason } } : kept;
    await writeSetting(this.db, session.orgId, SETTINGS_KEY, { ...settings, vulnerabilities: { ...settings.vulnerabilities, deviceScopes } });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.coverage.device_scope', target: input.key, detail: { scope: input.scope ?? null }, requestId });
    return { deviceScopes };
  }

  @Get('coverage')
  @Permission('inventory.vulns.read')
  async coverage(
    @Session() session: CurrentSession,
    @Query('q') q?: string, @Query('state') state?: string, @Query('scope') scope?: string, @Query('health') health?: string, @Query('attention') attention?: string, @Query('page') pageText?: string,
  ): Promise<CoveragePage> {
    const { rows, reports, scanners, unmatched, month, leftOut } = await coverageOf(this.db, session.orgId);
    const summary = Object.fromEntries(COVERAGE_STATES.map((name) => [name, rows.filter((row) => row.state === name).length])) as Record<CoverageState, number>;
    const filtered = filterCoverage(rows, scanners, { q: one(q), state, scope, health, attention: attention === '1' });
    const page = Math.max(1, Math.floor(Number(pageText)) || 1);
    return { items: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: filtered.length, page, pageSize: PAGE_SIZE, summary, byScope: scopeSummary(rows, scanners), latestScan: rows.reduce<string | null>((latest, row) => (row.scannedAt && (!latest || row.scannedAt > latest) ? row.scannedAt : latest), null), reports, scanners, month, leftOut, unmatched: unmatched.slice(0, 100) };
  }
}
