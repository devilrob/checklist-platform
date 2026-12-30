import { isClosed } from './lifecycle.js';
import ExcelJS from 'exceljs';
import { COVERAGE_SHEET, coverageSheet, EXCEPTIONS_SHEET, exceptionsSheet } from './coverage-sheets.js';
import type { Asset, CoverageRow, FindingView, ScannerRow, Settings, SnapshotInfo } from './model.js';
import {
  type ActionSheet, actionSheets, type Cell, DEVICE_HEADERS, DEVICE_SHEET, deviceRows, headersOf, NETWORK_HEADERS, NETWORK_SHEET, networkRows, type ReportInput, type Section, summary,
} from './report.js';

/** A value that starts like a formula is shown as text: exports carry names typed in other systems. */
export const safe = (value: unknown): string | number | boolean => {
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const text = String(value ?? '');
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
};

// V7's palette.
const BLACK = 'FF000000';
const WHITE = 'FFFFFFFF';
const ZEBRA = 'FFF2F2F2';
const SECTION = 'FF2C3E50';
const SYSTEM_COLORS: Record<string, { fill: string; text: string }> = {
  'Active Directory': { fill: 'FF1F4E79', text: WHITE }, 'Location Logic': { fill: 'FFFFC000', text: BLACK }, 'Inventory Register': { fill: 'FFFFC000', text: BLACK }, MDR: { fill: 'FF9DC3E6', text: BLACK },
  'Manage Engine': { fill: 'FFC65911', text: WHITE }, Intune: { fill: 'FF5B9BD5', text: WHITE }, OS: { fill: 'FF70AD47', text: WHITE },
};
const VALUE_COLORS: Record<string, Record<string, string>> = {
  'IP Validation': { OK: 'FFC6EFCE', 'From AD': 'FFFFEB9C', 'From LL': 'FFFFEB9C', Missing: 'FFFFC7CE' },
  'IP Source': { ME: 'FFF8CBAD', Sophos: 'FFD9E1F2', LL: 'FFFFF2CC', AD: 'FFBDD7EE' },
  'Coverage Alert': { 'High Attention': 'FFFFC7CE', Warning: 'FFFFEB9C', 'Action Required': 'FFFFEB9C', 'Within Target': 'FFC6EFCE', Info: 'FF9DC3E6' },
};

const fill = (cell: ExcelJS.Cell, color: string) => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } }; };
const border = (cell: ExcelJS.Cell) => {
  const thin = { style: 'thin' as const, color: { argb: 'FFD3D3D3' } };
  cell.border = { top: thin, bottom: thin, left: thin, right: thin };
};
const heading = (cell: ExcelJS.Cell, color = BLACK, text = WHITE) => {
  fill(cell, color);
  cell.font = { bold: true, color: { argb: text } };
  cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
};
const put = (cell: ExcelJS.Cell, value: Cell) => {
  if (value !== null && typeof value === 'object') {
    const name = value.link.replace(/'/g, "''");
    cell.value = { formula: `HYPERLINK("#'${name}'!A1","View ${value.link}")`, result: `View ${value.link}` };
    cell.font = { color: { argb: 'FF0563C1' }, underline: true };
    return;
  }
  // An empty value leaves the cell really empty.
  cell.value = value === null || value === '' ? null : safe(value);
};

function fit(page: ExcelJS.Worksheet) {
  const widths: number[] = [];
  page.eachRow((row, number) => {
    if (number > 400) return;
    row.eachCell((cell, column) => {
      const value = cell.value;
      const text = value && typeof value === 'object' && 'result' in value ? String(value.result) : String(value ?? '');
      if (!cell.isMerged) widths[column] = Math.max(widths[column] ?? 0, text.length);
    });
  });
  page.columns.forEach((column, index) => { column.width = Math.min(55, Math.max(10, (widths[index + 1] ?? 8) + 2)); });
}

/** A sheet of rows under one header, frozen and filterable. */
function table(book: ExcelJS.Workbook, name: string, headings: string[], rows: Cell[][], colored = false) {
  const page = book.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  page.addRow(headings).eachCell((cell, column) => {
    const system = colored ? SYSTEM_COLORS[headings[column - 1]!] : undefined;
    heading(cell, system?.fill, system?.text);
  });
  rows.forEach((values, index) => {
    const row = page.getRow(index + 2);
    headings.forEach((header, column) => {
      const cell = row.getCell(column + 1);
      const value = values[column] ?? null;
      put(cell, value);
      border(cell);
      // A system's colour marks presence; the OS column is coloured only in its header.
      const system = colored && header !== 'OS' && value ? SYSTEM_COLORS[header] : undefined;
      const known = typeof value === 'string' ? VALUE_COLORS[header]?.[value] : undefined;
      fill(cell, system?.fill ?? known ?? (index % 2 === 1 ? ZEBRA : WHITE));
      if (system) cell.font = { color: { argb: system.text } };
    });
  });
  page.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headings.length } };
  fit(page);
}

function summarySheet(book: ExcelJS.Workbook, sections: Section[]) {
  const page = book.addWorksheet('Summary');
  const width = Math.max(...sections.map((section) => section.headers.length));
  let number = 1;
  let group = '';
  for (const section of sections) {
    if (section.group !== group) {
      group = section.group;
      const cell = page.getCell(number, 1);
      cell.value = group.toUpperCase();
      cell.font = { bold: true, size: 12 };
      page.mergeCells(number, 1, number, width);
      number += 1;
    }
    const title = page.getCell(number, 1);
    title.value = section.title;
    heading(title, SECTION);
    title.alignment = { vertical: 'middle' };
    page.mergeCells(number, 1, number, section.headers.length);
    number += 1;
    section.headers.forEach((header, column) => { const cell = page.getCell(number, column + 1); cell.value = header; heading(cell); });
    number += 1;
    section.rows.forEach((values, index) => {
      values.forEach((value, column) => {
        const cell = page.getCell(number, column + 1);
        put(cell, value);
        border(cell);
        const known = typeof value === 'string' ? VALUE_COLORS[section.headers[column]!]?.[value] : undefined;
        fill(cell, known ?? (index % 2 === 1 ? ZEBRA : WHITE));
      });
      number += 1;
    });
    number += 1;
  }
  fit(page);
}

export interface WorkbookInput extends ReportInput {
  findings: FindingView[];
  coverage: CoverageRow[];
  scanners: ScannerRow[];
  /** The month whose scans count, the tasks left out, and the open findings no scan of the month looked for. */
  scans: { month: string; leftOut: ScannerRow[]; earlierOpen: number };
  sheets: Settings['workbook'];
  uploads: SnapshotInfo[];
  now: Date;
}

/** The coverage sheet: metrics by kind of device on top, then every device, and the devices nobody can vouch for on their own sheet. */
function coverageTables(book: ExcelJS.Workbook, rows: CoverageRow[], scanners: ScannerRow[]) {
  const { metrics, devices } = coverageSheet(rows, scanners);
  const page = book.addWorksheet(COVERAGE_SHEET);
  metrics.headers.forEach((header, column) => heading(page.getCell(1, column + 1), BLACK));
  metrics.headers.forEach((header, column) => { page.getCell(1, column + 1).value = header; });
  metrics.rows.forEach((values, index) => values.forEach((value, column) => { const cell = page.getCell(index + 2, column + 1); put(cell, value); border(cell); }));
  const top = metrics.rows.length + 3;
  devices.headers.forEach((header, column) => { const cell = page.getCell(top, column + 1); cell.value = header; heading(cell); });
  devices.rows.forEach((values, index) => values.forEach((value, column) => {
    const cell = page.getCell(top + 1 + index, column + 1);
    put(cell, value);
    border(cell);
    fill(cell, index % 2 === 1 ? ZEBRA : WHITE);
  }));
  page.views = [{ state: 'frozen', ySplit: top }];
  fit(page);
  const exceptions = exceptionsSheet(rows);
  table(book, EXCEPTIONS_SHEET, exceptions.headers, exceptions.rows);
}

/** V7's report: devices, network equipment, summary and action lists; then coverage and findings. Dates are text in UTC. */
export async function workbook(input: WorkbookInput): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  book.created = input.now;
  book.calcProperties.fullCalcOnLoad = true;
  const live = input.findings.filter((finding) => !isClosed(finding.status));
  // With the action lists left out, the summary still counts them: only its links have nowhere to go.
  const actions: ActionSheet[] = actionSheets(input);
  const sections = summary(input, actions, {
    findingRows: input.findings.length,
    coverageRows: input.coverage.length,
    findings: [
      ['Open findings', live.length], ['Late findings', live.filter((finding) => finding.sla.state === 'overdue').length],
      ['Unassigned open findings', live.filter((finding) => !finding.assigneeId && finding.status !== 'RISK_ACCEPTED').length],
      ['Devices not scanned', input.coverage.filter((row) => row.state === 'not_scanned').length],
      ['Devices whose last scan is too old or from another month', input.coverage.filter((row) => row.state === 'stale').length],
      [`Scans counted (ended in ${input.scans.month})`, input.scanners.length], ['Scans of other months, not counted', input.scans.leftOut.length],
      ['Open findings no scan of the month looked for, not counted', input.scans.earlierOpen],
    ],
  });
  table(book, DEVICE_SHEET, headersOf(DEVICE_HEADERS, input.registered), deviceRows(input), true);
  if (input.network.length) table(book, NETWORK_SHEET, headersOf(NETWORK_HEADERS, input.registered), networkRows(input));
  summarySheet(book, sections);
  if (input.sheets.actionSheets) for (const sheet of actions) table(book, sheet.name, sheet.headers, sheet.rows);
  coverageTables(book, input.coverage, input.scanners);
  table(book, 'Findings', ['Severity', 'Score', 'Title', 'Device', 'Address', 'Service', 'Status', 'Term', 'Due (UTC)', 'Owner', 'CVE', 'First seen (UTC)', 'Last seen (UTC)'], input.findings.map((finding) => [
    finding.bucket, finding.severity, finding.title, finding.hostname || finding.assetKey, finding.ip, `${finding.port}/${finding.protocol}`, finding.status, finding.sla.state, finding.sla.dueAt,
    finding.assigneeName ?? null, finding.cves.join(', '), finding.firstSeen, finding.lastSeen,
  ]));
  if (input.sheets.debug) {
    table(book, 'Debug', ['Computer List', 'Class', 'Subclass', 'Confidence', 'Evidence', 'Matrix row', 'Expected', 'Missing', 'Known by (last seen)', 'OS Source', 'OS Conflict', 'IP Source', 'Network only', 'Possible Sophos record'], input.assets.map((asset: Asset) => [
      asset.name, asset.assetClass, asset.subClass, asset.confidence, asset.evidence, asset.matrixKey, asset.expected.join(', '), asset.missing.join(', '),
      Object.entries(asset.presence).map(([source, seen]) => `${source}${seen.lastSeen ? ` (${seen.lastSeen})` : ''}`).join(', '),
      asset.osSource, asset.osConflict ? 'Yes' : null, asset.ipSource, asset.network ? 'Yes' : null, asset.possibleSophos,
    ]));
  }
  table(book, 'Workbook Metadata', ['Workbook Metadata', 'Value'], [
    ['Workbook Generated At', input.now.toISOString()],
    ['Month of the scans that count', input.scans.month],
    ...input.scanners.map((scan): Cell[] => ['Scan counted', `${scan.taskName || scan.taskId} — ${scan.scanEnd}`]),
    ...input.scans.leftOut.map((scan): Cell[] => ['Scan not counted (another month)', `${scan.taskName || scan.taskId} — ${scan.scanEnd}`]),
    ...input.uploads.map((upload): Cell[] => [`${upload.source} file`, `${upload.fileName} — ${upload.at} — ${upload.uploadedBy}`]),
  ]);
  // A link to a sheet that was left out of this workbook says so instead of failing when clicked.
  book.getWorksheet('Summary')!.eachRow((row) => row.eachCell((cell) => {
    const value = cell.value;
    const target = value && typeof value === 'object' && 'formula' in value ? /^HYPERLINK\("#'(.+)'!A1"/.exec(value.formula ?? '')?.[1]?.replaceAll("''", "'") : undefined;
    if (target && !book.getWorksheet(target)) cell.value = 'Not included in this workbook';
  }));
  return Buffer.from(await book.xlsx.writeBuffer());
}
