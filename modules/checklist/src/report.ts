/** The PDF of a sent checklist and the ZIP that holds it with the evidence files. */
import type { Company } from '@platform/core';
import { moment, renderPdf as render, type Tone } from '@platform/documents';
import { ZipFile } from 'yazl';
import { type Answer, count, type Evidence, type PointState, stateOf } from './model.js';

export interface ReportInput {
  /** The send's number, printed in the footer so a paper copy can be traced. */
  id: string;
  company: Company;
  title: string;
  templateName: string;
  templateVersion: number;
  responsible: string;
  at: Date;
  answers: Answer[];
  evidence: Record<string, Evidence>;
  fileNames: string[];
  imported: boolean;
}

const POINT: Record<PointState, { text: string; tone: Tone }> = {
  ok: { text: 'OK', tone: 'ok' }, fail: { text: 'FAILED', tone: 'bad' }, attention: { text: 'ATTENTION', tone: 'bad' },
  unverified: { text: 'NOT VERIFIED', tone: 'warning' }, na: { text: 'N/A', tone: 'plain' }, unanswered: { text: 'NOT ANSWERED', tone: 'warning' },
};

/** The whole checklist in a word or two, for the report and its email. */
export function outcome(answers: Answer[], evidence: Record<string, Evidence>): { text: string; tone: Tone } {
  const { fail, attention, unanswered } = count(answers, evidence);
  if (fail || attention) return { text: 'NEEDS ATTENTION', tone: 'bad' };
  return unanswered ? { text: 'NOT COMPLETE', tone: 'warning' } : { text: 'ALL OK', tone: 'ok' };
}

export function renderPdf(input: ReportInput): Promise<Buffer> {
  const { answers, evidence, company, imported } = input;
  const totals = count(answers, evidence);
  return render({
    title: input.title, company, author: input.responsible, trace: input.id.slice(0, 8),
    ...(!imported && { status: outcome(answers, evidence) }),
    facts: [['Checklist', `${input.templateName} (version ${input.templateVersion})`], ['Responsible', input.responsible], ['Sent', moment(input.at, company.zone)], ['Evidence files', String(input.fileNames.length)]],
  }, (sheet) => {
    if (imported) sheet.paragraph('Brought from the earlier version of the application: the answers are free text.', 'warning');
    else {
      sheet.tiles([
        { label: 'OK', value: String(totals.ok), tone: 'ok' }, { label: 'Failed', value: String(totals.fail), ...(totals.fail && { tone: 'bad' }) },
        { label: 'Need attention', value: String(totals.attention), ...(totals.attention && { tone: 'bad' }) },
        { label: 'Not applicable', value: String(totals.na) }, { label: 'Not answered', value: String(totals.unanswered), ...(totals.unanswered && { tone: 'warning' }) },
      ]);
    }
    sheet.heading('Points checked');
    for (const answer of answers) {
      const state = stateOf(answer, evidence);
      const found = answer.kind === 'source' ? evidence[answer.source ?? ''] : undefined;
      sheet.entry(answer.label, imported && state === 'unanswered' ? { text: 'SEE NOTE', tone: 'plain' } : POINT[state], [answer.note, found?.summary].filter(Boolean).join('\n'));
    }
    // What was read is long: it goes after the points, so that all of them are seen at once.
    for (const answer of answers) {
      const found = answer.kind === 'source' ? evidence[answer.source ?? ''] : undefined;
      if (!found || (!found.figures?.length && !found.lines.length && !found.noSensor?.length)) continue;
      sheet.heading(answer.label);
      sheet.paragraph(`Read on ${moment(found.at, company.zone)}.`);
      sheet.tiles((found.figures ?? []).map((figure) => ({ label: figure.label, value: String(figure.value) })));
      if (found.table?.rows.length) sheet.table(found.table.columns, found.table.rows);
      else sheet.list(found.lines);
      if (found.noSensor?.length) sheet.paragraph(`No sensor in LibreNMS: ${found.noSensor.join(', ')}. LibreNMS answers but has no temperature, humidity or charge for them. Check that each one has its probe connected and that LibreNMS has discovered it.`);
    }
    if (input.fileNames.length) {
      sheet.heading('Evidence files');
      sheet.list(input.fileNames);
    }
  });
}

const safe = (name: string) => [...name].map((char) => (char.charCodeAt(0) < 32 || '\\/:*?"<>|'.includes(char) ? '_' : char)).join('').slice(0, 120) || 'file';

/** The report and `evidence/<name>` for every file; equal names get a number. */
export function renderZip(report: { name: string; content: Buffer }, evidence: { name: string; content: Buffer }[]): Promise<Buffer> {
  const zip = new ZipFile();
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    zip.outputStream.on('data', (chunk: Buffer) => chunks.push(chunk));
    zip.outputStream.on('end', () => resolve(Buffer.concat(chunks)));
    zip.outputStream.on('error', reject);
  });
  zip.addBuffer(report.content, safe(report.name));
  const used = new Set<string>();
  for (const file of evidence) {
    const base = safe(file.name);
    let name = base;
    for (let number = 2; used.has(name.toLowerCase()); number += 1) {
      const dot = base.lastIndexOf('.');
      name = dot > 0 ? `${base.slice(0, dot)} (${number})${base.slice(dot)}` : `${base} (${number})`;
    }
    used.add(name.toLowerCase());
    zip.addBuffer(file.content, `evidence/${name}`);
  }
  zip.end();
  return done;
}

/** A ZIP of what is about to be deleted: an index of every send and each report that was made. */
export function renderArchive(entries: { name: string; content: Buffer }[]): Promise<Buffer> {
  const zip = new ZipFile();
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    zip.outputStream.on('data', (chunk: Buffer) => chunks.push(chunk));
    zip.outputStream.on('end', () => resolve(Buffer.concat(chunks)));
    zip.outputStream.on('error', reject);
  });
  for (const entry of entries) zip.addBuffer(entry.content, safe(entry.name));
  zip.end();
  return done;
}
