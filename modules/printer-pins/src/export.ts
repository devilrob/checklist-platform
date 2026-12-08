/** The file HP imports. Its columns, order and names are fixed by HP and match V7 byte for byte. */
import { stringify } from 'csv-stringify/sync';
import { ZipFile } from 'yazl';
import { CSV_NAME, type Person, startsAsFormula } from './pin.js';

const COLUMNS = ['name', 'emailaddress', 'pin', 'permissionset', 'networkname'] as const;

export const hpRow = (person: Person, permissionSet: string): Record<(typeof COLUMNS)[number], string> => ({
  name: `${person.firstName} ${person.lastName}`.trim(),
  emailaddress: person.email,
  pin: person.pin,
  permissionset: permissionSet,
  networkname: `${person.domain}\\${person.username}`,
});

/** Rows whose value a spreadsheet would run; the format is fixed, so they are refused, not rewritten. */
export const risky = (rows: ReturnType<typeof hpRow>[]) => rows.filter((row) => Object.values(row).some(startsAsFormula));

export const hpCsv = (rows: ReturnType<typeof hpRow>[]) => stringify(rows, { header: true, columns: [...COLUMNS] });

export function zip(csv: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const archive = new ZipFile();
    const chunks: Buffer[] = [];
    archive.outputStream.on('data', (chunk: Buffer) => chunks.push(chunk));
    archive.outputStream.on('end', () => resolve(Buffer.concat(chunks)));
    archive.outputStream.on('error', reject);
    archive.addBuffer(Buffer.from(csv, 'utf8'), CSV_NAME);
    archive.end();
  });
}

const two = (value: number) => String(value).padStart(2, '0');
export const zipName = (now: Date) =>
  `Export_${two(now.getMonth() + 1)}-${two(now.getDate())}-${now.getFullYear()}-${two(now.getHours())}-${two(now.getMinutes())}-${two(now.getSeconds())}.zip`;
