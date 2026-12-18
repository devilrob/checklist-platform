import { isClosed } from './lifecycle.js';
import type { Db } from '@platform/db';
import { eq } from 'drizzle-orm';
import { analyse } from './analytics.js';
import { coverageOf, ownersIn } from './coverage.js';
import { coverageTrend } from './coverage-trend.js';
import { classHealth, executiveSummary, observations, type OpenFinding } from './insights.js';
import { scopeOf } from './scanner-health.js';
import { findingEvents, findings, scanReports } from './schema.js';
import { loadAssets, readSettings } from './store.js';
import { view } from './vulnerabilities-api.js';

export async function overview(db: Db, orgId: string, days: number) {
    const [{ analytics, rows, views, settings }, coverage, trend] = await Promise.all([compute(db, orgId), coverageOf(db, orgId), coverageTrend(db, orgId, days)]);
    const assets = await loadAssets(db, orgId);
    const scopeOfAsset = new Map(assets.map((asset) => [asset.key, scopeOf(asset.matrixKey)]));
    const ownerOf = ownersIn(assets);
    const open: OpenFinding[] = rows.filter((row) => !isClosed(row.status)).map((row) => ({
      scope: scopeOfAsset.get(ownerOf(row)) ?? 'other', bucket: row.bucket, overdue: views.get(row.id)!.sla.state === 'overdue',
    }));
    const classes = classHealth(coverage.rows, coverage.scanners, open);
    const criticalHigh = open.filter((finding) => finding.bucket === 'critical' || finding.bucket === 'high').length;
    const overdue = open.filter((finding) => finding.overdue).length;
    return { analytics, classes, trend, notes: observations(analytics, trend, classes, criticalHigh, overdue), executive: executiveSummary(coverage.rows, analytics, criticalHigh, overdue), settings };
  }

export async function compute(db: Db, orgId: string) {
    const [settings, rows, events, reports] = await Promise.all([
      readSettings(db, orgId),
      db.select().from(findings).where(eq(findings.orgId, orgId)),
      db.select({ findingId: findingEvents.findingId, fromStatus: findingEvents.fromStatus, toStatus: findingEvents.toStatus, rule: findingEvents.rule, detail: findingEvents.detail, at: findingEvents.at, reportId: findingEvents.reportId }).from(findingEvents).where(eq(findingEvents.orgId, orgId)),
      db.select({ id: scanReports.id, scanEnd: scanReports.scanEnd }).from(scanReports).where(eq(scanReports.orgId, orgId)),
    ]);
    const now = Date.now();
    const views = new Map(rows.map((row) => [row.id, view(row, settings.vulnerabilities, new Set(), now)]));
    const analytics = analyse(
      rows.map((row) => ({ id: row.id, bucket: row.bucket, firstSeen: row.firstSeen, status: row.status, slaState: views.get(row.id)!.sla.state, hostname: row.hostname, oid: row.oid, risk: row.risk ? { status: row.risk.status, expiresAt: row.risk.expiresAt } : null })),
      events, new Map(reports.map((report) => [report.id, report.scanEnd])), reports.map((report) => report.scanEnd), settings.vulnerabilities.slaDays, new Date(now),
    );
    return { analytics, rows, views, settings };
  }

