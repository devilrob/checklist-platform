import ExcelJS from 'exceljs';
import type { CoverageRow, FindingView } from './model.js';
import type { Asset } from './model.js';

/** A value that starts like a formula is shown as text: exports carry names typed in other systems. */
export const safe = (value: unknown): string | number | boolean => {
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const text = String(value ?? '');
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
};

const sheet = (book: ExcelJS.Workbook, name: string, headings: string[], rows: unknown[][]) => {
  const page = book.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  page.addRow(headings).font = { bold: true };
  for (const row of rows) page.addRow(row.map(safe));
  page.columns.forEach((column, index) => { column.width = Math.min(60, Math.max(12, headings[index]!.length + 4)); });
  page.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headings.length } };
};


/** One workbook with what the screens show: devices and their gaps, findings with their terms, and coverage. Dates are text in UTC. */
export async function workbook(input: { assets: Asset[]; findings: FindingView[]; coverage: CoverageRow[]; now: Date }): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  book.created = input.now;
  const live = input.findings.filter((finding) => finding.status !== 'REMEDIATED');
  sheet(book, 'Summary', ['Measure', 'Value'], [
    ['Generated (UTC)', input.now.toISOString()], ['Devices', input.assets.length], ['Devices with a gap', input.assets.filter((asset) => asset.missing.length).length],
    ['Open findings', live.length], ['Late findings', live.filter((finding) => finding.sla.state === 'overdue').length], ['Unassigned open findings', live.filter((finding) => !finding.assigneeId && finding.status !== 'RISK_ACCEPTED').length],
    ['Devices not scanned', input.coverage.filter((row) => row.state === 'not_scanned').length],
  ]);
  sheet(book, 'Devices', ['Name', 'Kind', 'OS', 'Address', 'Known by', 'Missing from', 'Person', 'Serial', 'Possible Sophos record'], input.assets.map((asset) => [
    asset.name, asset.assetClass, asset.os, asset.ip, Object.keys(asset.presence).join(', '), asset.missing.join(', '), asset.user, asset.serial, asset.possibleSophos,
  ]));
  sheet(book, 'Findings', ['Severity', 'Score', 'Title', 'Device', 'Address', 'Service', 'Status', 'Term', 'Due (UTC)', 'Owner', 'CVE', 'First seen (UTC)', 'Last seen (UTC)'], input.findings.map((finding) => [
    finding.bucket, finding.severity, finding.title, finding.hostname || finding.assetKey, finding.ip, `${finding.port}/${finding.protocol}`, finding.status, finding.sla.state, finding.sla.dueAt,
    finding.assigneeName ?? '', finding.cves.join(', '), finding.firstSeen, finding.lastSeen,
  ]));
  sheet(book, 'Coverage', ['Device', 'Kind', 'Address', 'State', 'Last scan (UTC)', 'Open findings'], input.coverage.map((row) => [row.name, row.assetClass, row.ip, row.state, row.scannedAt ?? '', row.activeFindings]));
  return Buffer.from(await book.xlsx.writeBuffer());
}
