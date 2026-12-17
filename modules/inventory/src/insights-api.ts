import { suggestSophos } from './consolidate.js';
import { BadRequestException, Controller, ConflictException, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Body, Query, Res } from '@nestjs/common';
import { audit } from '@platform/core';
import { type CurrentSession, DB, Permission, RequestId, RequiresModule, Session, Validate } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { monthlyName } from './report-name.js';
import { type Analytics, analyse } from './analytics.js';
import { coverageOf, ownersIn } from './coverage.js';
import { DOCX_MIME, type DocumentKind, type FindingFacts, hashOf, remediationContent, renderDocx, riskContent } from './documents.js';
import { workbook } from './export.js';
import { sha256 as hash } from './hash.js';
import { manifest } from './manifest.js';
import { missingRequired, noteItems } from './notes.js';
import { documents, findingEvents, findings, scanReports } from './schema.js';
import { analysisCsv, classHealth, executiveSummary, observations, type OpenFinding } from './insights.js';
import { coverageTrend } from './coverage-trend.js';
import { scopeOf } from './scanner-health.js';
import { currentSnapshots, loadAssets, loadNotes, loadReport, readSettings } from './store.js';
import { view } from './vulnerabilities-api.js';

interface Reply {
  header(name: string, value: string): Reply;
  send(body: Buffer): void;
}

const notFound = () => new NotFoundException({ error: 'not_found' });
const createSchema = z.object({ kind: z.enum(['remediation', 'risk']) });
const FIXABLE = ['IN_REMEDIATION', 'PENDING_VALIDATION', 'REMEDIATED'];
const fileSafe = (value: string) => value.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'finding';

const documentInfo = (row: Omit<typeof documents.$inferSelect, 'content'>) => ({
  id: row.id, kind: row.kind, version: row.version, fileName: row.fileName, sha256: row.sha256, createdBy: row.createdBy, createdAt: row.createdAt.toISOString(),
});
const noContent = { id: documents.id, orgId: documents.orgId, findingId: documents.findingId, kind: documents.kind, version: documents.version, contentHash: documents.contentHash, fileName: documents.fileName, sha256: documents.sha256, createdBy: documents.createdBy, createdAt: documents.createdAt };

@Controller('api/inventory')
@RequiresModule(manifest.id)
export class InsightsController {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Trend, age, terms and time to fix, replayed from the findings and their events. */
  @Get('vulnerabilities/analytics')
  @Permission('inventory.vulns.read')
  async analytics(@Session() session: CurrentSession): Promise<Analytics> {
    return (await this.compute(session.orgId)).analytics;
  }

  /** Where each kind of device stands, what is worth saying first, and the few numbers an executive reads. */
  @Get('vulnerabilities/summary')
  @Permission('inventory.vulns.read')
  async summary(@Session() session: CurrentSession, @Query('days') days?: string) {
    const { analytics, classes, executive, notes, trend } = await this.overview(session.orgId, Number(days));
    return { classes, observations: notes, summary: executive, trend: { days: trend.days, change: trend.change, warning: trend.warning }, analytics: { reopen: analytics.reopen } };
  }

  @Get('vulnerabilities/analysis.csv')
  @Permission('inventory.vulns.read')
  async analysisCsv(@Session() session: CurrentSession, @RequestId() requestId: string, @Res() reply: Reply, @Query('days') days?: string) {
    const { analytics, classes, executive, trend } = await this.overview(session.orgId, Number(days));
    await audit(this.db, { orgId: session.orgId, actor: session.email, action: 'inventory.export.analysis', requestId });
    reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="analysis-${new Date().toISOString().slice(0, 10)}.csv"`)
      .header('cache-control', 'no-store')
      .send(Buffer.from(analysisCsv(executive, classes, analytics, trend), 'utf8'));
  }

  private async overview(orgId: string, days: number) {
    const [{ analytics, rows, views, settings }, coverage, trend] = await Promise.all([this.compute(orgId), coverageOf(this.db, orgId), coverageTrend(this.db, orgId, days)]);
    const assets = await loadAssets(this.db, orgId);
    const scopeOfAsset = new Map(assets.map((asset) => [asset.key, scopeOf(asset.matrixKey)]));
    const ownerOf = ownersIn(assets);
    const open: OpenFinding[] = rows.filter((row) => row.status !== 'REMEDIATED').map((row) => ({
      scope: scopeOfAsset.get(ownerOf(row)) ?? 'other', bucket: row.bucket, overdue: views.get(row.id)!.sla.state === 'overdue',
    }));
    const classes = classHealth(coverage.rows, coverage.scanners, open);
    const criticalHigh = open.filter((finding) => finding.bucket === 'critical' || finding.bucket === 'high').length;
    const overdue = open.filter((finding) => finding.overdue).length;
    return { analytics, classes, trend, notes: observations(analytics, trend, classes, criticalHigh, overdue), executive: executiveSummary(coverage.rows, analytics, criticalHigh, overdue), settings };
  }

  private async compute(orgId: string) {
    const [settings, rows, events, reports] = await Promise.all([
      readSettings(this.db, orgId),
      this.db.select().from(findings).where(eq(findings.orgId, orgId)),
      this.db.select({ findingId: findingEvents.findingId, fromStatus: findingEvents.fromStatus, toStatus: findingEvents.toStatus, rule: findingEvents.rule, detail: findingEvents.detail, at: findingEvents.at, reportId: findingEvents.reportId }).from(findingEvents).where(eq(findingEvents.orgId, orgId)),
      this.db.select({ id: scanReports.id, scanEnd: scanReports.scanEnd }).from(scanReports).where(eq(scanReports.orgId, orgId)),
    ]);
    const now = Date.now();
    const views = new Map(rows.map((row) => [row.id, view(row, settings.vulnerabilities, new Set(), now)]));
    const analytics = analyse(
      rows.map((row) => ({ id: row.id, bucket: row.bucket, firstSeen: row.firstSeen, status: row.status, slaState: views.get(row.id)!.sla.state, hostname: row.hostname, oid: row.oid, risk: row.risk ? { status: row.risk.status, expiresAt: row.risk.expiresAt } : null })),
      events, new Map(reports.map((report) => [report.id, report.scanEnd])), reports.map((report) => report.scanEnd), settings.vulnerabilities.slaDays, new Date(now),
    );
    return { analytics, rows, views, settings };
  }

  /** Reading: nothing here changes a finding. The file lists the devices, the findings and the coverage as of now. */
  @Get('export.xlsx')
  @Permission('inventory.vulns.read')
  async exportExcel(@Session() session: CurrentSession, @RequestId() requestId: string, @Res() reply: Reply) {
    const orgId = session.orgId;
    const [{ settings, assets, network }, rows, coverage, uploads, reports, saved] = await Promise.all([
      loadReport(this.db, orgId), this.db.select().from(findings).where(eq(findings.orgId, orgId)), coverageOf(this.db, orgId), currentSnapshots(this.db, orgId),
      this.db.select({ id: scanReports.id }).from(scanReports).where(eq(scanReports.orgId, orgId)).limit(1),
      loadNotes(this.db, orgId),
    ]);
    const notes = noteItems(assets, saved, settings.notes);
    const unwritten = missingRequired(notes);
    if (settings.notes.requireBeforeReport && unwritten.length) {
      throw new BadRequestException({ error: 'notes_required', count: unwritten.length, devices: unwritten.slice(0, 25).map((item) => ({ device: item.asset.name, problem: item.problem })) });
    }
    const keys = new Set(assets.map((asset) => asset.key));
    const now = new Date();
    const content = await workbook({
      assets: suggestSophos(assets, assets), network, findings: rows.map((row) => view(row, settings.vulnerabilities, keys, now.getTime())), coverage: coverage.rows, scanners: coverage.scanners, now,
      withFindings: reports.length ? new Set(rows.filter((row) => row.status !== 'REMEDIATED').map(ownersIn(assets))) : null,
      findingAddresses: new Set(rows.filter((row) => row.status !== 'REMEDIATED').map((row) => row.ip)),
      sheets: settings.workbook, uploads: Object.values(uploads), notes, policy: settings.notes,
    });
    await audit(this.db, { orgId, actor: session.email, action: 'inventory.export', detail: { devices: assets.length, findings: rows.length }, requestId });
    reply
      .header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('content-disposition', `attachment; filename="${monthlyName(now)}"`)
      .header('cache-control', 'no-store')
      .send(content);
  }

  @Get('vulnerabilities/findings/:id/documents')
  @Permission('inventory.vulns.read')
  async list(@Param('id', ParseUUIDPipe) id: string, @Session() session: CurrentSession) {
    const rows = await this.db.select(noContent).from(documents).where(and(eq(documents.findingId, id), eq(documents.orgId, session.orgId))).orderBy(desc(documents.createdAt));
    return rows.map(documentInfo);
  }

  /** The record is built only from what was entered and what the scanner saw. The same facts give the same version back. */
  @Post('vulnerabilities/findings/:id/documents')
  @HttpCode(200)
  @Permission('inventory.vulns.work')
  async create(@Param('id', ParseUUIDPipe) id: string, @Body(new Validate(createSchema)) body: z.infer<typeof createSchema>, @Session() session: CurrentSession, @RequestId() requestId: string) {
    const kind: DocumentKind = body.kind;
    const orgId = session.orgId;
    return this.db.transaction(async (tx) => {
      const [row] = await tx.select().from(findings).where(and(eq(findings.id, id), eq(findings.orgId, orgId))).for('update');
      if (!row) throw notFound();
      if (kind === 'remediation' && !FIXABLE.includes(row.status)) throw new ConflictException({ error: 'document_not_allowed', status: row.status });
      if (kind === 'remediation' && row.evidence.length === 0) throw new ConflictException({ error: 'evidence_required' });
      if (kind === 'risk' && (row.status !== 'RISK_ACCEPTED' || row.risk?.status !== 'approved')) throw new ConflictException({ error: 'document_not_allowed', status: row.status });
      const events = await tx.select().from(findingEvents).where(and(eq(findingEvents.findingId, id), eq(findingEvents.orgId, orgId))).orderBy(asc(findingEvents.at));
      const reportIds = [...new Set(events.flatMap((event) => (event.reportId ? [event.reportId] : [])))];
      const dates = new Map((reportIds.length ? await tx.select({ id: scanReports.id, scanEnd: scanReports.scanEnd }).from(scanReports).where(and(eq(scanReports.orgId, orgId), inArray(scanReports.id, reportIds))) : []).map((report) => [report.id, report.scanEnd]));
      const facts: FindingFacts = {
        id, title: row.title, hostname: row.hostname, assetKey: row.assetKey, ip: row.ip, port: row.port, protocol: row.protocol, oid: row.oid, cves: row.cves, severity: row.severity, bucket: row.bucket,
        status: row.status, summary: row.summary, solution: row.solution, firstSeen: row.firstSeen, lastSeen: row.lastSeen, assigneeName: row.assigneeName, evidence: row.evidence, risk: row.risk,
        events: events.map((event) => ({ at: (event.reportId ? dates.get(event.reportId) : undefined) ?? event.at, actor: event.actor, rule: event.rule, to: event.toStatus })),
      };
      const content = kind === 'risk' ? riskContent(facts) : remediationContent(facts);
      const contentHash = hashOf(content);
      const [latest] = await tx.select(noContent).from(documents).where(and(eq(documents.orgId, orgId), eq(documents.findingId, id), eq(documents.kind, kind))).orderBy(desc(documents.version)).limit(1);
      if (latest?.contentHash === contentHash) return { ...documentInfo(latest), reused: true };
      const version = (latest?.version ?? 0) + 1;
      const now = new Date();
      const file = await renderDocx(content, session.email, now, `${id.slice(0, 8)}/v${String(version).padStart(3, '0')}`);
      const sha256 = hash(file);
      const [saved] = await tx.insert(documents).values({
        orgId, findingId: id, kind, version, contentHash, fileName: `${kind}-${fileSafe(row.hostname || row.assetKey)}-v${String(version).padStart(3, '0')}.docx`, sha256, content: file, createdBy: session.email, createdAt: now,
      }).returning(noContent);
      await audit(tx, { orgId, actor: session.email, action: 'inventory.document.created', target: id, detail: { kind, version, sha256 }, requestId });
      return { ...documentInfo(saved!), reused: false };
    });
  }

  @Get('vulnerabilities/documents/:documentId')
  @Permission('inventory.vulns.read')
  async download(@Param('documentId', ParseUUIDPipe) documentId: string, @Session() session: CurrentSession, @Res() reply: Reply) {
    const [row] = await this.db.select().from(documents).where(and(eq(documents.id, documentId), eq(documents.orgId, session.orgId)));
    if (!row) throw notFound();
    reply.header('content-type', DOCX_MIME).header('content-disposition', `attachment; filename*=UTF-8''${encodeURIComponent(row.fileName)}`).header('cache-control', 'private, no-store').send(row.content);
  }
}
