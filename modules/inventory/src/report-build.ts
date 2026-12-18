import { isClosed } from './lifecycle.js';
import type { Db } from '@platform/db';
import { eq } from 'drizzle-orm';
import { suggestSophos } from './consolidate.js';
import { coverageOf, ownersIn } from './coverage.js';
import { workbook } from './export.js';
import { missingRequired, noteItems } from './notes.js';
import { coverageNoteItems } from './coverage-notes.js';
import { categoryOf, effective, type Preflight } from './exception-policy.js';
import { findings, scanReports } from './schema.js';
import { currentSnapshots, loadNotes, loadReport } from './store.js';
import { view } from './vulnerabilities-api.js';

/** The policy holds the report back until the required notes are written. */
export class ReportBlocked extends Error {
  constructor(readonly count: number, readonly devices: { device: string; problem: string }[]) {
    super('notes_required');
  }
}

/** The rules for devices the scanner did not cover hold the report back, or ask for a yes first. */
export class CoverageHeld extends Error {
  constructor(readonly check: Preflight) {
    super('coverage_held');
  }
}

export interface Built {
  content: Buffer;
  now: Date;
  devices: number;
  findings: number;
  uploads: { source: string; fileName: string; at: string; uploadedBy: string }[];
}

/** The workbook as of now, from the newest upload of each source and the findings. Nothing is changed. */
export async function buildWorkbook(db: Db, orgId: string, options: { confirmed: boolean } = { confirmed: true }): Promise<Built> {
  const [{ settings, assets, network }, rows, coverage, uploads, reports, saved] = await Promise.all([
    loadReport(db, orgId), db.select().from(findings).where(eq(findings.orgId, orgId)), coverageOf(db, orgId), currentSnapshots(db, orgId),
    db.select({ id: scanReports.id }).from(scanReports).where(eq(scanReports.orgId, orgId)).limit(1),
    loadNotes(db, orgId),
  ]);
  const notes = noteItems(assets, saved, settings.notes);
  const unwritten = missingRequired(notes);
  if (settings.notes.requireBeforeReport && unwritten.length) throw new ReportBlocked(unwritten.length, unwritten.slice(0, 25).map((item) => ({ device: item.asset.name, problem: item.problem })));
  const { check, policy } = await coverageNoteItems(db, orgId);
  if (!check.allowed || (check.requiresConfirmation && !options.confirmed)) throw new CoverageHeld(check);
  const detail = coverage.rows.filter((row) => { const category = categoryOf(row); return !category || effective(policy, category).includeInWorkbookDetail; });
  const keys = new Set(assets.map((asset) => asset.key));
  const now = new Date();
  const content = await workbook({
    assets: suggestSophos(assets, assets), network, findings: rows.map((row) => view(row, settings.vulnerabilities, keys, now.getTime())), coverage: detail, scanners: coverage.scanners, now,
    withFindings: reports.length ? new Set(rows.filter((row) => !isClosed(row.status)).map(ownersIn(assets))) : null,
    findingAddresses: new Set(rows.filter((row) => !isClosed(row.status)).map((row) => row.ip)),
    sheets: settings.workbook, uploads: Object.values(uploads), notes, policy: settings.notes,
  });
  return { content, now, devices: assets.length, findings: rows.length, uploads: Object.values(uploads).map((upload) => ({ source: upload.source, fileName: upload.fileName, at: upload.at, uploadedBy: upload.uploadedBy })) };
}
