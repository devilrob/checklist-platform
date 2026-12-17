import { parse } from 'csv-parse/sync';
import JSZip from 'jszip';
import readXlsx from 'read-excel-file/node';
import { clean } from './normalize.js';
import type { FileRefusal } from './model.js';

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_ROWS = 100_000;

export class Refused extends Error {
  constructor(readonly code: FileRefusal) {
    super(code);
  }
}

/** UTF-8 (with or without a mark), UTF-16 with a mark, or Windows-1252. Anything else is refused, not guessed. */
function decode(buffer: Buffer): string {
  if (buffer[0] === 0xff && buffer[1] === 0xfe) return new TextDecoder('utf-16le').decode(buffer);
  if (buffer[0] === 0xfe && buffer[1] === 0xff) return new TextDecoder('utf-16be').decode(buffer);
  // A zero byte in text means UTF-16 without a mark or a binary file: guessing would yield zero devices.
  if (buffer.includes(0)) throw new Refused('encoding');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

/** The separator the header line uses most, outside quoted names. */
function delimiterOf(text: string): string {
  const header = (/^.*\S.*$/m.exec(text)?.[0] ?? '').replace(/"(?:[^"]|"")*"/g, '');
  const count = (delimiter: string) => header.split(delimiter).length - 1;
  return [';', '\t'].reduce((best, next) => (count(next) > count(best) ? next : best), ',');
}

export type Row = Record<string, string>;

function fromCsv(buffer: Buffer): Row[] {
  const text = decode(buffer).replace(/^\uFEFF/, '');
  let rows: Record<string, unknown>[];
  try {
    rows = parse(text, { columns: true, skip_empty_lines: true, relax_column_count: true, trim: true, delimiter: delimiterOf(text), to: MAX_ROWS + 1 });
  } catch {
    throw new Refused('unreadable');
  }
  return rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim(), clean(value)])));
}

async function fromXlsx(buffer: Buffer): Promise<Row[]> {
  let table: unknown[][];
  try {
    table = await readXlsx(buffer);
  } catch {
    throw new Refused('unreadable');
  }
  const [head, ...rest] = table;
  if (!head) return [];
  const names = head.map((cell) => clean(cell));
  return rest
    .slice(0, MAX_ROWS + 1)
    .map((cells) => Object.fromEntries(names.map((name, index) => [name, clean(cells[index])]).filter(([name]) => name)));
}

/** The portal's export of devices is a ZIP: the CSV of devices inside it, never anything unpacked to disk, and never more than a file may be. */
async function csvInZip(buffer: Buffer): Promise<Buffer> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Refused('unreadable');
  }
  const csvs = Object.values(zip.files).filter((entry) => !entry.dir && /\.csv$/i.test(entry.name) && !entry.name.includes('__MACOSX'));
  // The one named for devices, else the only one there is: with several and none named so, it is not guessed.
  const chosen = csvs.find((entry) => /device/i.test(entry.name)) ?? (csvs.length === 1 ? csvs[0] : undefined);
  if (!chosen) throw new Refused('unreadable');
  // A small file that unpacks to something huge is refused before it is unpacked.
  const declared = (chosen as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize;
  if (declared !== undefined && declared > MAX_FILE_BYTES) throw new Refused('file_too_large');
  const content = await chosen.async('nodebuffer');
  if (content.length > MAX_FILE_BYTES) throw new Refused('file_too_large');
  return content;
}

/** Reads a CSV, a ZIP holding one, or an .xlsx workbook into rows keyed by column header. Older .xls files are refused. */
export async function readTable(buffer: Buffer, fileName: string): Promise<Row[]> {
  if (!buffer.length) throw new Refused('unreadable');
  const isZip = buffer.subarray(0, 2).toString('latin1') === 'PK';
  const lower = fileName.toLowerCase();
  let rows: Row[];
  if (lower.endsWith('.xlsx')) {
    if (!isZip) throw new Refused('unreadable');
    rows = await fromXlsx(buffer);
  } else if (lower.endsWith('.zip')) {
    if (!isZip) throw new Refused('unreadable');
    rows = fromCsv(await csvInZip(buffer));
  } else if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    rows = fromCsv(buffer);
  } else {
    throw new Refused('unreadable');
  }
  if (rows.length > MAX_ROWS) throw new Refused('too_many_rows');
  return rows;
}
