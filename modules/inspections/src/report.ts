/** The PDF of an inspection and the ZIP that holds it with the photos. */
import type { Company } from '@platform/core';
import { moment, type Photo, renderPdf as render } from '@platform/documents';
import { ZipFile } from 'yazl';
import type { Answer, Environment } from './model.js';

export interface ReportInput {
  company: Company;
  title: string;
  closet: string;
  location: string;
  inspector: string;
  at: Date;
  answers: Answer[];
  notes: string;
  environment: Environment | null;
  photos: Photo[];
  imported: boolean;
  unit: 'F' | 'C';
}

const temperature = (fahrenheit: number, unit: 'F' | 'C') => (unit === 'F' ? `${fahrenheit} °F` : `${Math.round((fahrenheit - 32) * 5 / 9 * 10) / 10} °C`);

/** What was read, with the unit of what it is. Older inspections do not say what it was. */
function readOf({ reading, kind, overridden }: Answer, unit: 'F' | 'C'): string {
  if (reading === undefined || reading === null) return '';
  const value = kind === 'temperature' ? temperature(reading, unit) : kind ? `${reading} %` : String(reading);
  return overridden ? `${value} (the inspector chose another value)` : value;
}

export function renderPdf(input: ReportInput): Promise<Buffer> {
  const { environment, company, unit } = input;
  return render({
    title: input.title, company, author: input.inspector, trace: input.closet,
    facts: [['Closet', input.closet], ['Place', input.location || '-'], ['Inspector', input.inspector], ['Inspected', moment(input.at, company.zone)]],
  }, (sheet) => {
    if (input.imported) sheet.paragraph('Brought from the earlier version of the application.', 'warning');
    if (input.answers.length) {
      sheet.heading('Result');
      sheet.table([{ label: 'Point', share: 3 }, { label: 'Read', share: 4 }, { label: 'Result', share: 3 }], input.answers.map((answer) => [{ text: answer.name }, { text: readOf(answer, unit) }, { text: answer.label, color: answer.color }]));
    }
    if (environment) {
      sheet.heading('Readings');
      const tiles = [
        ...(environment.temperatureF === null ? [] : [{ label: 'Temperature', value: temperature(environment.temperatureF, unit) }]),
        ...(environment.humidityPct === null ? [] : [{ label: 'Humidity', value: `${environment.humidityPct} %` }]),
        ...(environment.chargePct === null ? [] : [{ label: 'UPS charge', value: `${environment.chargePct} %` }]),
      ];
      sheet.tiles(tiles);
      if (!tiles.length) sheet.paragraph('No recent reading: nothing was filled in from LibreNMS.');
      sheet.paragraph(`${environment.summary} Read on ${moment(environment.at, company.zone)}.`);
    }
    if (input.notes) {
      sheet.heading('Notes');
      sheet.paragraph(input.notes);
    }
    if (input.photos.length) {
      sheet.heading('Photos');
      sheet.photos(input.photos, 'Only in the ZIP:');
    }
  });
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
