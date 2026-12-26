/**
 * The look every PDF of the platform has: the company's logo and name on top, the facts in a box, tables, photos in two columns
 * and a footer with the page number. A module says what goes in; nothing here knows any module.
 */
import type { Company } from '@platform/core';
import PDFDocument from 'pdfkit';

export type Tone = 'ok' | 'warning' | 'bad' | 'plain';
export interface Cell { text: string; tone?: Tone; /** A colour the company chose: a dot before the words, which stay dark so that they can be read. */ color?: string }
export interface Column { label: string; /** Share of the width, against the other columns. */ share: number }
export interface Photo { name: string; content: Buffer; mime: string }

export interface Head {
  title: string;
  company: Pick<Company, 'name' | 'logo'>;
  author: string;
  /** The result in a word or two, beside the title. */
  status?: { text: string; tone: Tone };
  facts: [label: string, value: string][];
  /** Printed in the footer so that a paper copy can be found again. */
  trace?: string;
}

const INK = '#0f172a';
const SOFT = '#475569';
const LINE = '#e2e8f0';
const PALE = '#f8fafc';
const ACCENT = '#1d4ed8';
const TONES: Record<Tone, { ink: string; paper: string }> = {
  ok: { ink: '#166534', paper: '#dcfce7' }, warning: { ink: '#92400e', paper: '#fef3c7' }, bad: { ink: '#991b1b', paper: '#fee2e2' }, plain: { ink: '#334155', paper: '#e2e8f0' },
};
const LEFT = 48;
const TOP = 48;
const FOOT = 56;
const BOLD = 'Helvetica-Bold';
const NORMAL = 'Helvetica';

/** A moment as the company reads it, in its own time zone. */
export const moment = (at: Date | string, zone: string): string =>
  new Date(at).toLocaleString('en-US', { timeZone: zone, dateStyle: 'medium', timeStyle: 'short' }).replace(/\u202f/g, ' ');

/** One document being written from top to bottom. A page is only added when something is about to be drawn on it. */
export class Sheet {
  readonly width: number;
  private readonly bottom: number;

  constructor(private readonly doc: PDFKit.PDFDocument, private readonly withPhotos: boolean) {
    this.width = doc.page.width - LEFT * 2;
    this.bottom = doc.page.height - FOOT;
  }

  /** Goes to a new page if `height` does not fit in this one. */
  private room(height: number): boolean {
    if (this.doc.y + height <= this.bottom || this.doc.y <= TOP) return false;
    this.doc.addPage();
    return true;
  }

  private tall(text: string, width: number, size: number, font = NORMAL): number {
    return this.doc.font(font).fontSize(size).heightOfString(text || ' ', { width });
  }

  private pill(text: string, tone: Tone, right: number, top: number): number {
    const { doc } = this;
    const width = doc.font(BOLD).fontSize(8).widthOfString(text) + 14;
    doc.roundedRect(right - width, top, width, 15, 7).fill(TONES[tone].paper);
    doc.fillColor(TONES[tone].ink).text(text, right - width, top + 4, { width, align: 'center', lineBreak: false });
    return width;
  }

  /** The first page starts with this, and it is never repeated. */
  head(head: Head, withLogo: boolean): void {
    const { doc, width } = this;
    let drawn = false;
    if (withLogo && head.company.logo) {
      doc.image(head.company.logo.content, LEFT, 36, { fit: [180, 48], valign: 'center' });
      drawn = true;
    }
    doc.font(BOLD).fontSize(drawn ? 11 : 15).fillColor(INK);
    doc.text(head.company.name, drawn ? LEFT + 200 : LEFT, 53, { width: drawn ? width - 200 : width, align: drawn ? 'right' : 'left', height: 18, ellipsis: true });
    doc.rect(LEFT, 94, width, 2).fill(ACCENT);

    const badge = head.status ? this.pill(head.status.text, head.status.tone, LEFT + width, 114) + 12 : 0;
    doc.font(BOLD).fontSize(20).fillColor(INK).text(head.title, LEFT, 110, { width: width - badge });
    const top = doc.y + 8;
    const half = (width - 36) / 2;
    const rows: { items: [string, string][]; height: number }[] = [];
    for (let at = 0; at < head.facts.length; at += 2) {
      const items = head.facts.slice(at, at + 2);
      rows.push({ items, height: 20 + Math.max(...items.map(([, value]) => this.tall(value, half, 10))) });
    }
    const height = rows.reduce((sum, row) => sum + row.height, 0) + 12;
    doc.roundedRect(LEFT, top, width, height, 5).fillAndStroke(PALE, LINE);
    let y = top + 10;
    for (const row of rows) {
      row.items.forEach(([label, value], index) => {
        const x = LEFT + 12 + index * (half + 12);
        doc.font(NORMAL).fontSize(8).fillColor(SOFT).text(label, x, y, { width: half });
        doc.font(NORMAL).fontSize(10).fillColor(INK).text(value, x, y + 10, { width: half });
      });
      y += row.height;
    }
    doc.y = top + height + 14;
  }

  heading(text: string): void {
    if (!this.room(80)) this.doc.y += 8;
    this.doc.font(BOLD).fontSize(12).fillColor(INK).text(text, LEFT, this.doc.y, { width: this.width });
    this.doc.y += 5;
  }

  paragraph(text: string, tone?: Tone): void {
    // Kept whole when it is short; a long one goes on over the page.
    this.room(Math.min(this.tall(text, this.width, 9), 120));
    this.doc.font(NORMAL).fontSize(9).fillColor(tone ? TONES[tone].ink : SOFT).text(text, LEFT, this.doc.y, { width: this.width });
    this.doc.y += 5;
  }

  list(lines: string[]): void {
    for (const line of lines) {
      this.room(this.tall(line, this.width - 14, 9));
      const top = this.doc.y;
      this.doc.circle(LEFT + 4, top + 4.5, 1.5).fill(SOFT);
      this.doc.font(NORMAL).fontSize(9).fillColor(INK).text(line, LEFT + 14, top, { width: this.width - 14 });
      this.doc.y += 2;
    }
    this.doc.y += 5;
  }

  /** Figures side by side, to be read before anything else. */
  tiles(tiles: { label: string; value: string; tone?: Tone }[]): void {
    if (!tiles.length) return;
    this.room(48);
    const { doc } = this;
    const top = doc.y;
    const gap = 8;
    const wide = (this.width - gap * (tiles.length - 1)) / tiles.length;
    tiles.forEach((tile, index) => {
      const x = LEFT + index * (wide + gap);
      doc.roundedRect(x, top, wide, 40, 4).fillAndStroke(tile.tone ? TONES[tile.tone].paper : PALE, LINE);
      doc.font(BOLD).fontSize(14).fillColor(tile.tone ? TONES[tile.tone].ink : INK).text(tile.value, x, top + 7, { width: wide, align: 'center', height: 16, ellipsis: true });
      doc.font(NORMAL).fontSize(8).fillColor(SOFT).text(tile.label, x, top + 25, { width: wide, align: 'center', height: 10, ellipsis: true });
    });
    doc.y = top + 50;
  }

  /** One point that was checked: what it is, how it came out and what was written about it. */
  entry(label: string, status: { text: string; tone: Tone }, note: string): void {
    const { doc, width } = this;
    const wide = width - 110;
    this.room(this.tall(label, wide, 10, BOLD) + (note ? Math.min(this.tall(note, wide, 9), 200) : 0) + 14);
    const top = doc.y;
    this.pill(status.text, status.tone, LEFT + width, top);
    doc.font(BOLD).fontSize(10).fillColor(INK).text(label, LEFT, top + 2, { width: wide });
    if (note) doc.font(NORMAL).fontSize(9).fillColor(SOFT).text(note, LEFT, doc.y + 1, { width: wide });
    doc.y = Math.max(doc.y, top + 15) + 5;
    this.rule();
  }

  private rule(): void {
    this.doc.moveTo(LEFT, this.doc.y).lineTo(LEFT + this.width, this.doc.y).lineWidth(0.5).strokeColor(LINE).stroke();
    this.doc.y += 6;
  }

  /** Its head is repeated on every page it reaches, and a row is never cut in two. */
  table(columns: Column[], rows: Cell[][]): void {
    const { doc } = this;
    const total = columns.reduce((sum, column) => sum + column.share, 0);
    const wide = columns.map((column) => (column.share / total) * this.width);
    const dot = (cell: Cell) => (cell.color ? 14 : 0);
    const from = wide.map((_, index) => LEFT + wide.slice(0, index).reduce((sum, value) => sum + value, 0));
    const top = () => {
      const y = doc.y;
      doc.rect(LEFT, y, this.width, 17).fill('#e2e8f0');
      columns.forEach((column, index) => doc.font(BOLD).fontSize(8).fillColor(INK).text(column.label, from[index]! + 6, y + 5, { width: wide[index]! - 12, height: 10, ellipsis: true }));
      doc.y = y + 17;
    };
    this.room(17 + 18);
    top();
    rows.forEach((row, number) => {
      const height = Math.max(...row.map((cell, index) => this.tall(cell.text, wide[index]! - 12 - dot(cell), 9, cell.tone ? BOLD : NORMAL))) + 7;
      if (this.room(height)) top();
      const y = doc.y;
      if (number % 2) doc.rect(LEFT, y, this.width, height).fill(PALE);
      row.forEach((cell, index) => {
        const x = from[index]! + 6;
        if (cell.color) doc.circle(x + 4, y + 8, 3.5).fill(cell.color);
        doc.font(cell.tone ? BOLD : NORMAL).fontSize(9).fillColor(cell.tone ? TONES[cell.tone].ink : INK).text(cell.text, x + dot(cell), y + 4, { width: wide[index]! - 12 - dot(cell) });
      });
      doc.y = y + height;
    });
    doc.y += 8;
  }

  /** Two in a row, whole and in proportion, each with its name. Those that cannot be drawn here are named. */
  photos(photos: Photo[], elsewhere: string): void {
    const { doc } = this;
    const drawable = this.withPhotos ? photos.filter((photo) => photo.mime === 'image/jpeg' || photo.mime === 'image/png') : [];
    const others = photos.filter((photo) => !drawable.includes(photo));
    const perRow = drawable.length === 1 ? 1 : 2;
    const wide = (this.width - 12 * (perRow - 1)) / perRow;
    const high = perRow === 1 ? 320 : 180;
    for (let at = 0; at < drawable.length; at += perRow) {
      this.room(high + 18);
      const top = doc.y;
      drawable.slice(at, at + perRow).forEach((photo, index) => {
        const x = LEFT + index * (wide + 12);
        doc.roundedRect(x, top, wide, high, 4).fillAndStroke(PALE, LINE);
        doc.image(photo.content, x + 4, top + 4, { fit: [wide - 8, high - 8], align: 'center', valign: 'center' });
        doc.font(NORMAL).fontSize(8).fillColor(SOFT).text(photo.name, x, top + high + 4, { width: wide, height: 10, ellipsis: true });
      });
      doc.y = top + high + 22;
    }
    if (others.length) this.paragraph(`${elsewhere} ${others.map((photo) => photo.name).join(', ')}`);
  }
}

function footers(doc: PDFKit.PDFDocument, head: Head): void {
  const { start, count } = doc.bufferedPageRange();
  for (let index = 0; index < count; index += 1) {
    doc.switchToPage(start + index);
    // Text below the margin makes a new page, so the footer is written with none.
    doc.page.margins.bottom = 0;
    const width = doc.page.width - LEFT * 2;
    const y = doc.page.height - 38;
    doc.moveTo(LEFT, y - 7).lineTo(LEFT + width, y - 7).lineWidth(0.5).strokeColor(LINE).stroke();
    doc.font(NORMAL).fontSize(8).fillColor(SOFT);
    doc.text([head.company.name, head.title, head.trace].filter(Boolean).join(' · '), LEFT, y, { width: width - 90, height: 10, ellipsis: true });
    doc.text(`Page ${index + 1} of ${count}`, LEFT + width - 80, y, { width: 80, align: 'right', lineBreak: false });
  }
}

async function attempt(head: Head, write: (sheet: Sheet) => void, withLogo: boolean, withPhotos: boolean): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'LETTER', margins: { top: TOP, bottom: FOOT, left: LEFT, right: LEFT }, bufferPages: true, info: { Title: head.title, Author: head.author } });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const sheet = new Sheet(doc, withPhotos);
  sheet.head(head, withLogo);
  write(sheet);
  footers(doc, head);
  doc.end();
  return done;
}

/** A picture that cannot be drawn must not lose the report: it is written again without the photos, and then without the logo. */
export async function renderPdf(head: Head, write: (sheet: Sheet) => void): Promise<Buffer> {
  try {
    return await attempt(head, write, true, true);
  } catch {
    return attempt(head, write, true, false).catch(() => attempt(head, write, false, true)).catch(() => attempt(head, write, false, false));
  }
}
