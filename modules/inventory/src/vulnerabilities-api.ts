import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, PayloadTooLargeException, Post, Query, Req,
} from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import { type Db, users } from '@platform/db';
import { and, asc, desc, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { hostsComplete, parseReport } from './greenbone.js';
import { type Action, BUCKETS, InvalidTransition, pausedMs, slaOf, type Status, STATUSES, userTransition } from './lifecycle.js';
import { manifest } from './manifest.js';
import {
  type CoveragePage, type CoverageRow, type CoverageState, COVERAGE_STATES, type FindingDetail, type FindingPage, type FindingView, PAGE_SIZE, type ReportInfo, type Settings,
} from './model.js';
import { MAX_FILE_BYTES, Refused } from './readers.js';
import { hostMatcher, reconcile } from './reconcile.js';
import { findingEvents, findings, scanReports } from './schema.js';
import { loadAssets, readSettings } from './store.js';

interface UploadRequest {
  file(): Promise<{ filename: string; toBuffer(): Promise<Buffer> } | undefined>;
}

const DAY = 86_400_000;
const notFound = () => new NotFoundException({ error: 'not_found' });
const one = (value: string | undefined) => (value ?? '').trim();

const reportInfo = (row: typeof scanReports.$inferSelect): ReportInfo => ({
  id: row.id, taskId: row.taskId, taskName: row.taskName, scanEnd: row.scanEnd.toISOString(), fileName: row.fileName, uploadedBy: row.uploadedBy, at: row.createdAt.toISOString(),
  hosts: row.hosts.length, hostsComplete: row.hostsComplete, resultCount: row.resultCount, outcome: row.outcome,
});

const view = (row: typeof findings.$inferSelect, rules: Settings['vulnerabilities'], inventory: Set<string>, now: number): FindingView => {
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
    const scanEnd = new Date(report.scanEnd);
    const [known] = await this.db.select().from(scanReports).where(and(eq(scanReports.orgId, session.orgId), eq(scanReports.taskId, report.taskId), eq(scanReports.scanEnd, scanEnd)));
    if (known) return { ...reportInfo(known), alreadyLoaded: true };

    const [settings, assets] = await Promise.all([readSettings(this.db, session.orgId), loadAssets(this.db, session.orgId)]);
    const match = hostMatcher(assets);
    const saved = await this.db.transaction(async (tx) => {
      const [row] = await tx.insert(scanReports).values({
        orgId: session.orgId, externalId: report.externalId, taskId: report.taskId, taskName: report.taskName, scanStart: report.scanStart ? new Date(report.scanStart) : null, scanEnd,
        fileName, uploadedBy: session.email, hosts: report.hosts.map((host) => ({ ...host, key: match(host.ip, host.hostname) })), hostsComplete: hostsComplete(report),
        resultCount: report.results.length, outcome: {},
      }).onConflictDoNothing().returning();
      // A report loaded at the same moment by someone else was applied by them.
      if (!row) return null;
      const outcome = await reconcile(tx, session.orgId, report, row.id, assets, settings.vulnerabilities);
      const [done] = await tx.update(scanReports).set({ outcome }).where(and(eq(scanReports.id, row.id), eq(scanReports.orgId, session.orgId))).returning();
      return done!;
    });
    if (!saved) throw new ConflictException({ error: 'report_already_loading' });
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.report.loaded', target: saved.id, detail: { fileName, task: report.taskName, ...saved.outcome }, requestId });
    return { ...reportInfo(saved), alreadyLoaded: false };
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
    @Query('q') q?: string, @Query('status') status?: string, @Query('bucket') bucket?: string, @Query('sla') sla?: string, @Query('assignee') assignee?: string, @Query('page') pageText?: string,
  ): Promise<FindingPage> {
    const [settings, rows, assets] = await Promise.all([
      readSettings(this.db, session.orgId), this.db.select().from(findings).where(eq(findings.orgId, session.orgId)), loadAssets(this.db, session.orgId),
    ]);
    const inventory = new Set(assets.map((asset) => asset.key));
    const now = Date.now();
    const all = rows.map((row) => view(row, settings.vulnerabilities, inventory, now));
    const live = all.filter((finding) => finding.status !== 'REMEDIATED');
    const summary: FindingPage['summary'] = {
      byStatus: Object.fromEntries(STATUSES.map((name) => [name, all.filter((finding) => finding.status === name).length])),
      byBucket: Object.fromEntries(BUCKETS.map((name) => [name, live.filter((finding) => finding.bucket === name).length])),
      overdue: live.filter((finding) => finding.sla.state === 'overdue').length,
      unassigned: live.filter((finding) => !finding.assigneeId && finding.status !== 'RISK_ACCEPTED').length,
      open: live.length,
    };
    const needle = one(q).toLowerCase();
    const wantedStatus = one(status);
    const filtered = all.filter((finding) => {
      // Without a filter the list is what still needs work, not what was fixed long ago.
      if (!wantedStatus && finding.status === 'REMEDIATED') return false;
      if (wantedStatus && finding.status !== wantedStatus) return false;
      if (bucket && finding.bucket !== bucket) return false;
      if (sla && finding.sla.state !== sla) return false;
      if (assignee === 'none' ? finding.assigneeId : assignee && finding.assigneeId !== assignee) return false;
      return !needle || [finding.hostname, finding.ip, finding.title, finding.assetKey, ...finding.cves].some((value) => value.toLowerCase().includes(needle));
    }).sort((a, b) => b.severity - a.severity || Date.parse(a.sla.dueAt) - Date.parse(b.sla.dueAt));
    const page = Math.max(1, Math.floor(Number(pageText)) || 1);
    return { items: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: filtered.length, page, pageSize: PAGE_SIZE, summary };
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

  /** Which inventory devices the reports looked at, and which nobody has scanned. */
  @Get('coverage')
  @Permission('inventory.vulns.read')
  async coverage(@Session() session: CurrentSession, @Query('q') q?: string, @Query('state') state?: string, @Query('page') pageText?: string): Promise<CoveragePage> {
    const [settings, assets, reportRows, openFindings] = await Promise.all([
      readSettings(this.db, session.orgId), loadAssets(this.db, session.orgId),
      this.db.select().from(scanReports).where(eq(scanReports.orgId, session.orgId)).orderBy(desc(scanReports.scanEnd)),
      this.db.select({ assetKey: findings.assetKey, ip: findings.ip, hostname: findings.hostname }).from(findings).where(and(eq(findings.orgId, session.orgId), ne(findings.status, 'REMEDIATED'))),
    ]);
    // Only the newest report of each task says what that task covers today.
    const latest = new Map<string, (typeof reportRows)[number]>();
    for (const report of reportRows) if (!latest.has(report.taskId)) latest.set(report.taskId, report);
    const match = hostMatcher(assets);
    const scanned = new Map<string, number>();
    const unmatched = new Map<string, { ip: string; hostname: string; scannedAt: string }>();
    for (const report of latest.values()) {
      for (const host of report.hosts) {
        // The device a host was resolved to when its report was loaded stays; only a host nobody matched then is tried again.
        const key = host.key.startsWith('ip:') ? match(host.ip, host.hostname) : host.key;
        if (key.startsWith('ip:')) {
          if (!unmatched.has(host.ip)) unmatched.set(host.ip, { ip: host.ip, hostname: host.hostname, scannedAt: report.scanEnd.toISOString() });
          continue;
        }
        scanned.set(key, Math.max(scanned.get(key) ?? 0, report.scanEnd.getTime()));
      }
    }
    const incomplete = [...latest.values()].some((report) => !report.hostsComplete);
    const counts = new Map<string, number>();
    for (const finding of openFindings) {
      // A finding recorded before its device was in the inventory is counted on the device it resolves to now.
      const owner = finding.assetKey.startsWith('ip:') ? match(finding.ip, finding.hostname) : finding.assetKey;
      counts.set(owner, (counts.get(owner) ?? 0) + 1);
    }
    const now = Date.now();
    const rows: CoverageRow[] = assets.map((asset) => {
      const at = scanned.get(asset.key);
      const active = counts.get(asset.key) ?? 0;
      const rowState: CoverageState = at === undefined ? (incomplete ? 'unknown' : 'not_scanned') : now - at > settings.staleDays * DAY ? 'stale' : active ? 'findings' : 'clean';
      return { key: asset.key, name: asset.name, ip: asset.ip, assetClass: asset.assetClass, state: rowState, scannedAt: at === undefined ? null : new Date(at).toISOString(), activeFindings: active };
    });
    const summary = Object.fromEntries(COVERAGE_STATES.map((name) => [name, rows.filter((row) => row.state === name).length])) as Record<CoverageState, number>;
    const needle = one(q).toLowerCase();
    const filtered = rows.filter((row) => (!state || row.state === state) && (!needle || [row.name, row.ip].some((value) => value.toLowerCase().includes(needle))));
    const page = Math.max(1, Math.floor(Number(pageText)) || 1);
    return { items: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: filtered.length, page, pageSize: PAGE_SIZE, summary, reports: latest.size, unmatched: [...unmatched.values()].slice(0, 100) };
  }
}
