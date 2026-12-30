import ExcelJS from 'exceljs';
import { safe } from './export.js';
import type { FieldInput } from './templates.js';
import type { States } from './states.js';
import { acceptedWords, columnsFor, headingOf, type Language, personalColumns } from './sheet.js';

/** The files with devices: the export, and the example to fill in. */

export const toCsv = (heads: string[], rows: string[][]): Buffer => {
  const quote = (value: string) => `"${String(safe(value)).replaceAll('"', '""')}"`;
  return Buffer.from(`\uFEFF${[heads, ...rows].map((line) => line.map(quote).join(',')).join('\r\n')}\r\n`);
};

function sheet(book: ExcelJS.Workbook, name: string, heads: string[], rows: string[][]): ExcelJS.Worksheet {
  const page = book.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  page.addRow(heads).font = { bold: true };
  for (const row of rows) page.addRow(row.map((value) => (value === '' ? null : safe(value))));
  page.columns.forEach((column, index) => {
    // Text, so that a tag keeps its zeros and a date stays as it was written.
    column.numFmt = '@';
    column.width = Math.min(50, Math.max(12, heads[index]!.length + 2, ...rows.slice(0, 200).map((row) => (row[index] ?? '').length + 2)));
  });
  return page;
}
const save = async (book: ExcelJS.Workbook) => Buffer.from(await book.xlsx.writeBuffer());

export function exportSheet(heads: string[], rows: string[][]): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  sheet(book, 'Devices', heads, rows);
  return save(book);
}

const TO_FILL = 1000;
const SAYS = {
  en: { devices: 'Devices', choices: 'Choices', dates: 'Dates are written 2026-01-31. A place that is not on the list is created by writing it.' },
  es: { devices: 'Equipos', choices: 'Opciones', dates: 'Las fechas se escriben 2026-01-31. Una ubicación que no está en la lista se crea al escribirla.' },
};

/** An empty sheet with its headings, and lists to choose from. The second page says what is accepted; only the first one is read. */
export function exampleSheet({ language, kinds, places, own, sees, states }: { language: Language; kinds: string[]; places: string[]; own: ReadonlyMap<string, FieldInput>; sees: boolean; states: States }): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const personal = new Set(sees ? [] : personalColumns(own));
  const columns = columnsFor(own).filter((column) => !personal.has(column));
  const heads = columns.map((column) => headingOf(column, language, own));
  const page = sheet(book, SAYS[language].devices, heads, []);
  const lists = new Map(columns.map((column): [string, string[]] => [column, column === 'template' ? kinds : column === 'place' ? places : own.get(column)?.options ?? acceptedWords(column, language, states)]).filter(([, list]) => list.length));
  const names = [...lists.keys()];
  const rows = Array.from({ length: Math.max(0, ...[...lists.values()].map((list) => list.length)) }, (_, index) => names.map((column) => lists.get(column)![index] ?? ''));
  const choices = sheet(book, SAYS[language].choices, names.map((column) => headingOf(column, language, own)), rows);
  choices.addRow([]);
  choices.addRow([SAYS[language].dates]);
  names.forEach((column, index) => {
    const letter = choices.getColumn(index + 1).letter;
    const formulae = [`'${SAYS[language].choices}'!$${letter}$2:$${letter}$${lists.get(column)!.length + 1}`];
    // A new place may be written; a kind or a state that does not exist may not.
    for (let row = 2; row <= TO_FILL + 1; row += 1) page.getCell(row, columns.indexOf(column) + 1).dataValidation = { type: 'list', allowBlank: true, showErrorMessage: column !== 'place', formulae };
  });
  return save(book);
}
