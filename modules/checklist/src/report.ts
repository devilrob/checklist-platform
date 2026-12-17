/** The PDF of a sent checklist and the ZIP that holds it with the evidence files. */
import PDFDocument from 'pdfkit';
import { ZipFile } from 'yazl';
import type { Answer, Evidence } from './model.js';

export interface ReportInput {
  /** The send's number, printed in the footer so a paper copy can be traced. */
  id: string;
  organization: string;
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

const WORD: Record<string, string> = { ok: 'OK', fail: 'FAILED', na: 'N/A', attention: 'ATTENTION', unverified: 'NOT VERIFIED' };
const COLOR: Record<string, string> = { ok: '#166534', fail: '#991b1b', attention: '#991b1b', unverified: '#92400e', na: '#475569' };

function stateOf(answer: Answer, evidence: Record<string, Evidence>): string | null {
  if (answer.kind === 'source') return evidence[answer.source ?? '']?.status ?? 'unverified';
  return answer.status;
}

export function renderPdf(input: ReportInput): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true, info: { Title: input.title, Author: input.responsible } });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  doc.font('Helvetica-Bold').fontSize(18).fillColor('#0f172a').text(input.title);
  doc.font('Helvetica').fontSize(10).fillColor('#475569').text(input.organization);
  doc.moveDown(0.8).fillColor('#0f172a').fontSize(10);
  const facts: [string, string][] = [
    ['Checklist', `${input.templateName} (version ${input.templateVersion})`],
    ['Sent', input.at.toLocaleString('en-US')],
    ['Responsible', input.responsible],
  ];
  for (const [name, value] of facts) doc.font('Helvetica-Bold').text(`${name}: `, { continued: true }).font('Helvetica').text(value);
  if (input.imported) doc.moveDown(0.3).fillColor('#92400e').text('Brought from the earlier version of the application: the answers are free text.').fillColor('#0f172a');

  doc.moveDown(1);
  for (const answer of input.answers) {
    if (doc.y > doc.page.height - doc.page.margins.bottom - 90) doc.addPage();
    const state = stateOf(answer, input.evidence);
    const word = state ? (WORD[state] ?? '') : input.imported ? '' : 'NOT ANSWERED';
    const top = doc.y;
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a').text(answer.label, doc.page.margins.left, top, { width: width - 100 });
    const after = doc.y;
    doc.font('Helvetica-Bold').fillColor(COLOR[state ?? 'na'] ?? '#475569').text(word, doc.page.margins.left + width - 96, top, { width: 96, align: 'right' });
    doc.y = after;
    doc.font('Helvetica').fontSize(9).fillColor('#0f172a');
    if (answer.note) doc.text(answer.note, doc.page.margins.left + 10, doc.y, { width: width - 10 });
    if (answer.kind === 'source') {
      const found = input.evidence[answer.source ?? ''];
      if (found) {
        doc.fillColor('#334155').text(`${found.summary} (read ${new Date(found.at).toLocaleString('en-US')})`, doc.page.margins.left + 10, doc.y, { width: width - 10 });
        if (found.figures?.length) {
          doc.font('Helvetica-Bold').fillColor('#0f172a').text(found.figures.map((figure) => `${figure.label}: ${figure.value}`).join('   '), doc.page.margins.left + 10, doc.y, { width: width - 10 });
          doc.font('Helvetica').fillColor('#334155');
        }
        for (const line of found.lines) doc.text(`• ${line}`, doc.page.margins.left + 20, doc.y, { width: width - 20 });
      }
    }
    doc.moveDown(0.4);
    doc.moveTo(doc.page.margins.left, doc.y).lineTo(doc.page.margins.left + width, doc.y).strokeColor('#e2e8f0').stroke();
    doc.moveDown(0.5);
  }

  if (input.fileNames.length) {
    if (doc.y > doc.page.height - doc.page.margins.bottom - 60) doc.addPage();
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text('Evidence files', doc.page.margins.left, doc.y);
    doc.font('Helvetica').fontSize(9);
    for (const name of input.fileNames) doc.text(`• ${name}`);
  }

  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index += 1) {
    doc.switchToPage(range.start + index);
    doc.font('Helvetica').fontSize(8).fillColor('#64748b')
      .text(`${input.title} · ${input.id.slice(0, 8)} · Page ${index + 1} of ${range.count}`, doc.page.margins.left, doc.page.height - 36, { width, align: 'center', lineBreak: false });
  }
  doc.end();
  return done;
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
