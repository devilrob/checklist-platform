import { inflateSync } from 'node:zlib';
import { imageSize } from '@platform/core';
import { describe, expect, it } from 'vitest';
import { type Head, moment, type Photo, renderPdf, type Sheet } from '../src/index.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const LOGO = { content: PNG, type: 'image/png' as const, width: 1, height: 1 };
const head = (changes: Partial<Head> = {}): Head => ({ title: 'Daily report', company: { name: 'Example Co', logo: null }, author: 'Ana', facts: [['Responsible', 'Ana'], ['Sent', 'Today']], trace: 'abc', ...changes });

/** The words of each page, in the order they were written. */
function pages(pdf: Buffer): string[] {
  const raw = pdf.toString('latin1');
  const object = (id: string) => new RegExp(`(?:^|\\n)${id} 0 obj([\\s\\S]*?)endobj`).exec(raw)![1]!;
  const kids = /\/Type \/Pages[\s\S]*?\/Kids \[([^\]]*)\]|\/Kids \[([^\]]*)\][\s\S]*?\/Type \/Pages/.exec(raw)!;
  return [...(kids[1] ?? kids[2])!.matchAll(/(\d+) 0 R/g)].map(([, page]) => {
    const body = object(/\/Contents (\d+) 0 R/.exec(object(page!))![1]!);
    const stream = /stream\n([\s\S]*?)\nendstream/.exec(body)![1]!;
    const text = inflateSync(Buffer.from(stream, 'latin1')).toString('latin1');
    return [...text.matchAll(/\[([^\]]*)\] TJ/g)].map(([, run]) => [...run!.matchAll(/<([0-9a-f]*)>/g)].map(([, hex]) => Buffer.from(hex!, 'hex').toString('latin1')).join('')).join('|');
  });
}
const pictures = (pdf: Buffer) => pdf.toString('latin1').split('/Subtype /Image').length - 1;
const draw = async (write: (sheet: Sheet) => void, changes?: Partial<Head>) => pages(await renderPdf(head(changes), write));

describe('the look of a PDF', () => {
  it('has one page for one page of content, with its number at the foot', async () => {
    const [only, ...more] = await draw((sheet) => sheet.entry('Backups', { text: 'OK', tone: 'ok' }, 'all fine'));
    expect(more).toEqual([]);
    for (const piece of ['Example Co', 'Daily report', 'Backups', 'all fine', 'Page 1 of 1']) expect(only).toContain(piece);
  });

  it('never leaves a page without content, however long each part is', async () => {
    const photo = (name: string): Photo => ({ name, content: PNG, mime: 'image/png' });
    for (const count of [0, 1, 7, 18, 40, 41, 42, 43, 44, 90]) {
      const all = await draw((sheet) => {
        sheet.tiles([{ label: 'Read', value: '94' }]);
        sheet.table([{ label: 'Device', share: 1 }, { label: 'State', share: 1 }], Array.from({ length: count }, (_, index) => [{ text: `pdu-${index}` }, { text: 'critical', tone: 'bad' }]));
        sheet.heading('Photos');
        sheet.photos(Array.from({ length: count % 9 }, (_, index) => photo(`photo-${index}.png`)), 'In the ZIP:');
        sheet.list(['last']);
      });
      all.forEach((text, index) => {
        expect(text).toContain(`Page ${index + 1} of ${all.length}`);
        // More than its footer.
        expect(text.split('|').length, `${count} rows, page ${index + 1}`).toBeGreaterThan(2);
      });
      const joined = all.join('|');
      for (let index = 0; index < count; index += 1) expect(joined).toContain(`pdu-${index}|`);
      expect(joined.split('Device|State').length - 1).toBeGreaterThan(0);
    }
  });

  it('carries the logo, and is still made without it or without a photo that cannot be drawn', async () => {
    const write = (content: Buffer) => (sheet: Sheet) => sheet.photos([{ name: 'cable.png', content, mime: 'image/png' }], 'Only in the ZIP:');
    const logo = { company: { name: 'Example Co', logo: LOGO } };
    expect(pictures(await renderPdf(head(logo), (sheet) => sheet.paragraph('x')))).toBeGreaterThan(0);
    expect(pictures(await renderPdf(head(), (sheet) => sheet.paragraph('x')))).toBe(0);
    const broken = await renderPdf(head(logo), write(Buffer.from('not a picture')));
    expect(pages(broken)[0]).toContain('Only in the ZIP: cable.png');
    expect(pictures(broken)).toBeGreaterThan(0);
    const bad = { company: { name: 'Example Co', logo: { ...LOGO, content: Buffer.from('no') } } };
    expect(pages(await renderPdf(head(bad), (sheet) => sheet.paragraph('still here')))[0]).toContain('still here');
  });

  it('tells the time of the company, not of the server', () => {
    expect(moment('2026-12-26T18:06:12Z', 'America/New_York')).toBe('Dec 26, 2026, 1:06 PM');
    expect(moment('2026-12-26T18:06:12Z', 'Europe/Madrid')).toBe('Dec 26, 2026, 7:06 PM');
  });
});

describe('the size of a picture', () => {
  it('is read from a PNG and a JPEG, and from nothing else', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc2, 0, 11, 8, 0, 50, 1, 44, 3, 0, 0, 0, 0, 0]);
    expect([imageSize(PNG), imageSize(jpeg), imageSize(Buffer.from('RIFFxxxxWEBP')), imageSize(Buffer.alloc(0))]).toEqual([{ type: 'image/png', width: 1, height: 1 }, { type: 'image/jpeg', width: 300, height: 50 }, null, null]);
  });
});
