/** The PDF of an inspection and the ZIP that holds it with the photos. */
import PDFDocument from 'pdfkit';
import { ZipFile } from 'yazl';
import type { Answer, Environment } from './model.js';

export interface ReportInput {
  organization: string;
  title: string;
  closet: string;
  location: string;
  inspector: string;
  at: Date;
  answers: Answer[];
  notes: string;
  environment: Environment | null;
  photos: { name: string; content: Buffer; mime: string }[];
  imported: boolean;
  unit: 'F' | 'C';
}

const temperature = (fahrenheit: number, unit: 'F' | 'C') => (unit === 'F' ? `${fahrenheit} °F` : `${Math.round((fahrenheit - 32) * 5 / 9 * 10) / 10} °C`);

/** A photo that cannot be drawn must not lose the report: it is left for the ZIP and the report is drawn again. */
export async function renderPdf(input: ReportInput): Promise<Buffer> {
  try {
    return await draw(input);
  } catch {
    return draw({ ...input, photos: input.photos.map((photo) => ({ ...photo, mime: 'application/octet-stream' })) });
  }
}

function draw(input: ReportInput): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true, info: { Title: input.title, Author: input.inspector } });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;

  doc.font('Helvetica-Bold').fontSize(18).fillColor('#0f172a').text(input.title);
  doc.font('Helvetica').fontSize(10).fillColor('#475569').text(input.organization);
  doc.moveDown(0.8).fillColor('#0f172a').fontSize(10);
  const facts: [string, string][] = [
    ['Closet', [input.closet, input.location].filter(Boolean).join(' - ')],
    ['Inspected', input.at.toLocaleString('en-US')],
    ['Inspector', input.inspector],
  ];
  for (const [name, value] of facts) doc.font('Helvetica-Bold').text(`${name}: `, { continued: true }).font('Helvetica').text(value);
  if (input.imported) doc.moveDown(0.3).fillColor('#92400e').text('Brought from the earlier version of the application.').fillColor('#0f172a');

  doc.moveDown(0.8);
  for (const answer of input.answers) {
    if (doc.y > doc.page.height - doc.page.margins.bottom - 40) doc.addPage();
    const top = doc.y;
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a').text(answer.name, left, top, { width: width - 190 });
    const after = doc.y;
    doc.font('Helvetica-Bold').fillColor(answer.color || '#0f172a').text(answer.label, left + width - 186, top, { width: 186, align: 'right' });
    doc.y = Math.max(after, doc.y);
    if (answer.reading !== undefined && answer.reading !== null) {
      doc.font('Helvetica').fontSize(8).fillColor('#64748b').text(`Read: ${answer.reading}${answer.overridden ? ' (the inspector chose another value)' : ''}`, left, doc.y);
    }
    doc.moveDown(0.3);
  }

  const environment = input.environment;
  if (environment) {
    doc.moveDown(0.5).font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text('Readings', left, doc.y);
    doc.font('Helvetica').fontSize(9).fillColor('#334155');
    const lines = [
      environment.temperatureF === null ? null : `Temperature ${temperature(environment.temperatureF, input.unit)}`,
      environment.humidityPct === null ? null : `Humidity ${environment.humidityPct} %`,
      environment.chargePct === null ? null : `UPS charge ${environment.chargePct} %`,
    ].filter(Boolean);
    doc.text(lines.length ? lines.join('   ') : 'No recent reading: nothing was filled in from LibreNMS.');
    doc.text(`${environment.summary} (read ${new Date(environment.at).toLocaleString('en-US')})`);
  }

  if (input.notes) {
    doc.moveDown(0.8).font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text('Notes', left, doc.y);
    doc.font('Helvetica').fontSize(9).text(input.notes, left, doc.y, { width });
  }

  if (input.photos.length) {
    doc.addPage().font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text('Photos', left, doc.y);
    for (const photo of input.photos) {
      doc.font('Helvetica').fontSize(8).fillColor('#475569').text(photo.name, left, doc.y + 6);
      // Only JPEG and PNG can be drawn here; the other photos stay in the ZIP.
      if (photo.mime === 'image/jpeg' || photo.mime === 'image/png') {
        if (doc.y > doc.page.height - doc.page.margins.bottom - 230) doc.addPage();
        try {
          doc.image(photo.content, left, doc.y + 4, { fit: [width, 220] });
          doc.y += 230;
        } catch {
          doc.text('This photo could not be drawn here; it is in the ZIP.');
        }
      } else {
        doc.text('This photo is in the ZIP.');
      }
      if (doc.y > doc.page.height - doc.page.margins.bottom - 40) doc.addPage();
    }
  }

  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index += 1) {
    doc.switchToPage(range.start + index);
    doc.font('Helvetica').fontSize(8).fillColor('#64748b')
      .text(`Page ${index + 1} of ${range.count}`, left, doc.page.height - 36, { width, align: 'center', lineBreak: false });
  }
  doc.end();
  return done;
}

const safe = (name: string) => [...name].map((char) => (char.charCodeAt(0) < 32 || '\\/:*?"<>|'.includes(char) ? '_' : char)).join('').slice(0, 120) || 'file';

/** The report and `photos/<name>` for every photo; equal names get a number. */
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
    zip.addBuffer(file.content, `photos/${name}`);
  }
  zip.end();
  return done;
}
