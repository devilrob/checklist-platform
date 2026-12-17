/**
 * Brings the V7 daily checklist across: the form as the first template and the history with its PDF and ZIP files,
 * from an extracted V7 backup or a copy of the application folder, which is only read.
 * Nothing is sent and no report is built again: the old files are kept as they were.
 */
import type { Evidence, ImportReport, ModuleImport } from '@platform/core';
import { audit } from '@platform/core';
import { eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { manifest } from './manifest.js';
import type { Answer, Row } from './model.js';
import { dayOf } from './schedule.js';
import { files, submissions, templates, templateVersions } from './schema.js';
import { readSettings, zoneOf } from './store.js';

interface V7Row {
  label?: string;
  estimado?: number;
  link?: string;
  inputType?: string;
  required?: boolean;
}

interface V7Entry {
  submissionId?: string;
  historyType?: string;
  type?: string;
  source?: string;
  module?: string;
  inspectionId?: unknown;
  timestamp?: string;
  responsible?: string;
  submittedBy?: string;
  fieldsSummary?: { label?: string; value?: string }[];
  pdfFile?: string;
  zipFile?: string;
  librenmsPduSummary?: { status?: string; capturedAt?: string };
  networkWatchSummary?: { overallStatus?: string; capturedAt?: string; findings?: { deviceName?: string; status?: string; summary?: string }[] };
}

const MAX_FILE_BYTES = 100 * 1024 * 1024;
const SOURCE_OF: Record<string, string> = { librenms_network_watch: 'network', librenms_pdu_environment: 'power' };

/** The same V7 value always becomes the same id in the same company, and another one in another company. */
function idFor(orgId: string, kind: string, value: string): string {
  const hex = createHash('sha256').update(`checklist:${orgId}:${kind}:${value}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const text = (value: unknown, max: number) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** As V7 does: an entry of this checklist, not one of the inspections that share the same list. */
function isChecklist(entry: V7Entry): boolean {
  const source = String(entry.source ?? entry.module ?? '').toLowerCase();
  const kind = String(entry.historyType ?? entry.type ?? '').toLowerCase();
  if (entry.inspectionId != null || ['inspect-idf', 'idf_inspection', 'idf-inspection', 'idf inspection'].includes(source) || ['idf_inspection', 'idf-inspection', 'idf inspection'].includes(kind)) return false;
  if (['checklist', 'checklist-daily', 'checklist_daily'].includes(source) || ['checklist_daily', 'checklist-daily', 'checklist daily'].includes(kind)) return true;
  return !source && !kind && Boolean(entry.timestamp && entry.responsible && Array.isArray(entry.fieldsSummary) && (entry.pdfFile || entry.zipFile));
}

const NETWORK_ROW = /^\s*check all switches and firewalls? are online\s*$/i;

async function readJson(path: string): Promise<unknown> {
  const content = await readFile(path, 'utf8');
  return JSON.parse(content.charCodeAt(0) === 0xfeff ? content.slice(1) : content);
}

async function readHistory(folder: string): Promise<V7Entry[]> {
  // The first is the application folder, the second an extracted backup.
  const path = [join(folder, 'data', 'app.sqlite3'), join(folder, 'main-app.sqlite')].find((candidate) => existsSync(candidate));
  if (!path) throw new Error(`No V7 database in ${folder}. --from must be an extracted V7 backup or a copy of the V7 application folder.`);
  const database = new DatabaseSync(path, { readOnly: true });
  let stored: { v: string } | undefined;
  try {
    stored = database.prepare("select v from kv_json where k = 'history'").get() as { v: string } | undefined;
  } finally {
    database.close();
  }
  const list: unknown = stored ? JSON.parse(stored.v) : await readJson(join(folder, 'data', 'history.json')).catch(() => []);
  if (!Array.isArray(list)) throw new Error('V7 does not hold a list of history entries');
  return list.filter((item): item is V7Entry => item !== null && typeof item === 'object');
}

async function readForm(folder: string): Promise<V7Row[]> {
  const path = [join(folder, 'form.json'), join(folder, 'data', 'form.json')].find((candidate) => existsSync(candidate));
  if (!path) return [];
  const list = await readJson(path);
  return Array.isArray(list) ? list.filter((item): item is V7Row => item !== null && typeof item === 'object' && Boolean(text((item as V7Row).label, 200))) : [];
}

const asEvidence = (source: string, entry: V7Entry, summary: string): Evidence | null => {
  if (source === 'network' && entry.networkWatchSummary) {
    const found = entry.networkWatchSummary;
    return {
      status: found.overallStatus === 'HEALTHY' ? 'ok' : found.overallStatus === 'ATTENTION_REQUIRED' ? 'attention' : 'unverified',
      summary, at: found.capturedAt ?? entry.timestamp ?? new Date().toISOString(),
      lines: (found.findings ?? []).map((item) => `${text(item.deviceName, 80)}: ${text(item.summary || item.status, 160)}`),
    };
  }
  if (source === 'power' && entry.librenmsPduSummary) {
    const found = entry.librenmsPduSummary;
    return {
      status: found.status === 'ok' ? 'ok' : found.status === 'warning' || found.status === 'critical' ? 'attention' : 'unverified',
      summary, at: found.capturedAt ?? entry.timestamp ?? new Date().toISOString(), lines: [],
    };
  }
  return null;
};

async function readFileFor(folder: string, directory: 'pdfs' | 'zips', reference: string | undefined) {
  if (!reference) return { state: 'none' as const };
  const path = join(folder, 'uploads', directory, basename(reference));
  const info = await stat(path).catch(() => null);
  if (!info) return { state: 'missing' as const };
  if (info.size > MAX_FILE_BYTES) return { state: 'large' as const };
  return { state: 'found' as const, name: basename(reference), content: await readFile(path) };
}

export const v7Import: ModuleImport = {
  moduleId: manifest.id,
  async run({ db, orgId, folder, apply, requestId }) {
    const [form, history, zone, settings] = await Promise.all([readForm(folder), readHistory(folder), zoneOf(db, orgId), readSettings(db, orgId)]);
    const entries = history.filter(isChecklist);
    const counts: Record<string, number> = {
      'form rows': form.length, 'checklists found': entries.length, 'history entries of other modules left out': history.length - entries.length,
      'checklists to import': 0, 'checklists already here': 0, 'older than the retention period, left out': 0,
      'PDF files found': 0, 'PDF files missing': 0, 'ZIP files found': 0, 'ZIP files missing': 0, 'files too large, left out': 0,
    };
    const notes: string[] = [];
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - settings.retentionMonths);

    const templateId = idFor(orgId, 'template', 'v7');
    const rows: Row[] = form.map((row) => {
      // V7 turned this one row into the network reading when it had no type.
      const source = SOURCE_OF[String(row.inputType ?? '')] ?? (!row.inputType && NETWORK_ROW.test(String(row.label ?? '')) ? 'network' : undefined);
      return {
        id: idFor(orgId, 'row', text(row.label, 200)), label: text(row.label, 200), minutes: Math.max(0, Math.min(600, Math.round(Number(row.estimado) || 0))),
        link: /^https?:\/\//i.test(row.link ?? '') ? text(row.link, 500) : '', kind: source ? 'source' : 'manual', ...(source && { source }), required: row.required === true,
      };
    });
    const [existingTemplate] = await db.select({ id: templates.id }).from(templates).where(eq(templates.id, templateId));
    if (!existingTemplate && rows.length && apply) {
      await db.transaction(async (tx) => {
        await tx.insert(templates).values({ id: templateId, orgId, name: 'Daily checklist', days: [], active: true }).onConflictDoNothing();
        await tx.insert(templateVersions).values({ templateId, version: 1, orgId, rows, savedBy: 'V7 import' }).onConflictDoNothing();
      });
    }
    if (rows.length) notes.push('The V7 form became a template with no schedule: set its days and due time before relying on the missing-checklist notice.');
    if (rows.some((row) => row.source)) notes.push('Rows that LibreNMS filled in became network and power sources.');

    for (const entry of entries) {
      const at = new Date(entry.timestamp ?? '');
      if (Number.isNaN(at.getTime())) continue;
      if (at < cutoff) {
        counts['older than the retention period, left out']! += 1;
        continue;
      }
      const id = idFor(orgId, 'submission', text(entry.submissionId, 200) || `${entry.timestamp}|${entry.responsible}|${entry.pdfFile}`);
      const [present] = await db.select({ id: submissions.id }).from(submissions).where(eq(submissions.id, id));
      if (present) {
        counts['checklists already here']! += 1;
        continue;
      }
      counts['checklists to import']! += 1;
      const pdf = await readFileFor(folder, 'pdfs', entry.pdfFile);
      const zip = await readFileFor(folder, 'zips', entry.zipFile);
      for (const [kind, result] of [['PDF', pdf], ['ZIP', zip]] as const) {
        if (result.state === 'found') counts[`${kind} files found`]! += 1;
        else if (result.state === 'missing') counts[`${kind} files missing`]! += 1;
        else if (result.state === 'large') counts['files too large, left out']! += 1;
      }
      if (!apply) continue;

      const evidence: Record<string, Evidence> = {};
      const answers: Answer[] = (entry.fieldsSummary ?? []).map((field) => {
        const label = text(field.label, 200);
        const row = rows.find((candidate) => candidate.label === label);
        const value = text(field.value, 1000);
        const found = row?.source ? asEvidence(row.source, entry, value) : null;
        if (row?.source && found) evidence[row.source] = found;
        return {
          rowId: row?.id ?? idFor(orgId, 'row', label), label, kind: found ? 'source' : 'manual', ...(found && row?.source && { source: row.source }),
          required: false, status: null, note: value,
        };
      });
      const responsible = text(entry.responsible, 120) || 'Unknown';
      await db.transaction(async (tx) => {
        const stored = async (kind: 'pdf' | 'zip', file: Awaited<ReturnType<typeof readFileFor>>, mime: string) => {
          if (file.state !== 'found') return null;
          const [row] = await tx.insert(files).values({ orgId, kind, name: file.name, mime, size: file.content.length, content: file.content, uploadedBy: 'V7 import' }).returning({ id: files.id });
          return row!.id;
        };
        const pdfFileId = await stored('pdf', pdf, 'application/pdf');
        const zipFileId = await stored('zip', zip, 'application/zip');
        await tx.insert(submissions).values({
          id, orgId, templateId: rows.length ? templateId : null, templateName: 'Daily checklist', templateVersion: 1,
          submittedBy: text(entry.submittedBy, 120) || responsible, responsible, at, localDate: dayOf(at, zone), answers, evidence,
          requestHash: 'imported', reportStatus: 'ready', emailStatus: 'not_configured', pdfFileId, zipFileId, imported: true,
          searchText: [responsible, ...answers.flatMap((answer) => [answer.label, answer.note])].join(' ').toLowerCase().slice(0, 20_000),
        });
        if (pdfFileId) await tx.update(files).set({ submissionId: id }).where(eq(files.id, pdfFileId));
        if (zipFileId) await tx.update(files).set({ submissionId: id }).where(eq(files.id, zipFileId));
      });
    }
    if (counts['PDF files missing']! + counts['ZIP files missing']! > 0) notes.push('Some PDF or ZIP files were not in the copy: their checklists are imported without them.');
    if (apply) await audit(db, { orgId, actor: 'system', action: 'checklist.import', detail: counts, requestId: requestId ?? 'import' });
    return { applied: apply, counts, notes } satisfies ImportReport;
  },
};
