import ExcelJS from 'exceljs';
import type { Answer } from './model.js';

interface Row { localDate: string; closetCode: string; closetLocation: string; closetFloor: string; inspector: string; answers: Answer[]; notes: string }

const HEX = /^#?([0-9a-f]{6})$/i;

/** The colour as Excel wants it (opaque ARGB), or nothing if it is not a plain six-digit colour. */
export function argb(color: string): string | null {
  const found = HEX.exec(color.trim());
  return found ? `FF${found[1]!.toUpperCase()}` : null;
}

/** Black or white text, whichever reads better on the colour. */
export function readableOn(background: string): string {
  const value = Number.parseInt(background.slice(2), 16);
  const [red = 0, green = 0, blue = 0] = [value >> 16, (value >> 8) & 255, value & 255];
  return (red * 299 + green * 587 + blue * 114) / 1000 > 150 ? 'FF000000' : 'FFFFFFFF';
}

/** Cells that would run as formulas are written as text. */
const plain = (text: string) => (/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);

/** The filtered history as an Excel file in which each chosen value keeps its colour. */
export async function workbook(rows: Row[], names: string[]): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Inspections');
  sheet.addRow(['Date', 'Closet', 'Location', 'Floor', 'Inspector', ...names, 'Notes']).font = { bold: true };
  for (const row of rows) {
    const made = sheet.addRow([row.localDate, row.closetCode, row.closetLocation, row.closetFloor, row.inspector, ...names.map((name) => row.answers.find((answer) => answer.name === name)?.label ?? ''), row.notes].map(plain));
    names.forEach((name, at) => {
      const color = argb(row.answers.find((answer) => answer.name === name)?.color ?? '');
      if (!color) return;
      const cell = made.getCell(6 + at);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
      cell.font = { color: { argb: readableOn(color) } };
    });
  }
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.columns.forEach((column) => { column.width = 18; });
  return Buffer.from(await book.xlsx.writeBuffer());
}
