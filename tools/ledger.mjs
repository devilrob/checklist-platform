// Function ledger for porting a V7 module: `scan` lists what exists, `check` proves nothing was skipped.
// Usage:
//   node tools/ledger.mjs scan  <ledger.md> <PREFIX> <v7Root> <v7 file relative to v7Root>...
//   node tools/ledger.mjs check <ledger.md> [--done]
// The process these commands serve is docs/process/PORTING.md.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const STATUSES = ['unread', 'read', 'decided', 'implemented', 'tested', 'dropped', 'moved'];
const DECISIONS = ['keep', 'improve', 'drop', 'platform', 'moved'];
const FILE_HEAD = '| File | Lines | Read ranges | State |';
const ROW_HEAD = '| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |';
const TEMPLATE = (module) => `# Function ledger: ${module}

Process: docs/process/PORTING.md. Verify with \`node tools/ledger.mjs check <this file>\`.

## Files

${FILE_HEAD}
|---|---|---|---|

## Functions

${ROW_HEAD}
|---|---|---|---|---|---|---|---|
`;

// A pipe written \| belongs to the text of the cell.
const cells = (line) => line.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.replace(/\\\|/g, '|').trim());
const isRow = (line) => line.trim().startsWith('|') && !/^\|[\s|:-]+\|?$/.test(line.trim());

function parse(path) {
  const lines = readFileSync(path, 'utf8').replace(/\r\n/g, '\n').split('\n');
  const files = [];
  const rows = [];
  let section = '';
  for (const [index, line] of lines.entries()) {
    if (/^##\s+Files/.test(line)) section = 'files';
    else if (/^##\s+Functions/.test(line)) section = 'rows';
    else if (/^##\s/.test(line)) section = '';
    else if (isRow(line) && section) {
      const parts = cells(line);
      if (parts[0] === 'File' || parts[0] === 'ID') continue;
      if (section === 'files') files.push({ file: parts[0], lines: Number(parts[1]), ranges: parts[2] ?? '', state: parts[3] ?? '', at: index });
      else rows.push({ id: parts[0], v7: parts[1] ?? '', does: parts[2] ?? '', decision: parts[3] ?? '', approved: parts[4] ?? '', v8: parts[5] ?? '', test: parts[6] ?? '', status: parts[7] ?? '', at: index });
    }
  }
  return { lines, files, rows };
}

function covered(ranges, total) {
  const spans = ranges.split(',').map((part) => part.trim()).filter(Boolean).map((part) => part.split('-').map(Number)).map(([from, to]) => [from, to ?? from]);
  if (spans.some(([from, to]) => !Number.isInteger(from) || !Number.isInteger(to) || from > to)) return false;
  spans.sort((a, b) => a[0] - b[0]);
  let next = 1;
  for (const [from, to] of spans) {
    if (from > next) return false;
    next = Math.max(next, to + 1);
  }
  return next > total;
}

const KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'else', 'do', 'try', 'with', 'constructor']);
function functionsOf(text) {
  const found = [];
  for (const [index, line] of text.split('\n').entries()) {
    let name = '';
    let match;
    if ((match = /^\s*(?:async\s+)?function\s*\*?\s*([\w$]+)\s*\(/.exec(line))) name = match[1];
    else if ((match = /^\s*(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[\w$]+\s*=>)/.exec(line))) name = match[1];
    else if ((match = /^\s*[\w$.]*(?:router|app|Router)\.(get|post|put|patch|delete)\(\s*['"`]([^'"`]+)/.exec(line))) name = `${match[1].toUpperCase()} ${match[2]}`;
    else if ((match = /^\s{2,}(?:async\s+)?([\w$]+)\s*\([^)]*\)\s*\{\s*$/.exec(line)) && !KEYWORDS.has(match[1])) name = match[1];
    if (name) found.push({ name, line: index + 1 });
  }
  return found;
}

function scan(ledger, prefix, root, targets) {
  if (!existsSync(ledger)) writeFileSync(ledger, TEMPLATE(prefix));
  const { lines, files, rows } = parse(ledger);
  let next = rows.reduce((max, row) => Math.max(max, Number(row.id.split('-')[1]) || 0), 0) + 1;
  const newFiles = [];
  const newRows = [];
  for (const target of targets) {
    const text = readFileSync(join(root, target), 'utf8').replace(/\r\n/g, '\n');
    if (!files.some((file) => file.file === target)) newFiles.push(`| ${target} | ${text.replace(/\n$/, '').split('\n').length} | | unread |`);
    for (const { name, line } of functionsOf(text)) {
      const where = `${target}:${line}`;
      // A row exists for a place when it starts on that line (with or without a range). Names repeat inside a file, places do not.
      if (rows.some((row) => { const [file, place = ''] = row.v7.split(':'); return file === target && place.split('-')[0] === String(line); })) continue;
      newRows.push(`| ${prefix}-${String(next).padStart(3, '0')} | ${where} | \`${name.replace(/\|/g, '\\|')}\` | | | | | unread |`);
      next += 1;
    }
  }
  const filesEnd = files.length ? Math.max(...files.map((file) => file.at)) : lines.findIndex((line) => line.startsWith(FILE_HEAD)) + 1;
  const body = [...lines.slice(0, filesEnd + 1), ...newFiles, ...lines.slice(filesEnd + 1)];
  // New rows go right after the last row of the Functions table, so a section written after it stays after it.
  const header = body.findIndex((line) => line.startsWith(ROW_HEAD));
  let rowsEnd = header + 1;
  while (rowsEnd + 1 < body.length && body[rowsEnd + 1].trim().startsWith('|')) rowsEnd += 1;
  const text = [...body.slice(0, rowsEnd + 1), ...newRows, ...body.slice(rowsEnd + 1)].join('\n').replace(/\n+$/, '\n');
  writeFileSync(ledger, text);
  console.log(`scan: ${newFiles.length} new files, ${newRows.length} new rows (the scan is a lower bound: reading adds rows).`);
}

function check(ledger, done) {
  const { files, rows } = parse(ledger);
  const problems = [];
  const fileNames = new Set(files.map((file) => file.file));
  const seen = new Set();
  for (const file of files) {
    if (file.state !== 'unread' && file.state !== 'read') problems.push(`file ${file.file}: state must be unread or read`);
    if (file.state === 'read' && !covered(file.ranges, file.lines)) problems.push(`file ${file.file}: marked read but the ranges "${file.ranges}" do not cover 1-${file.lines}`);
  }
  const rank = (status) => STATUSES.indexOf(status);
  for (const row of rows) {
    const at = `row ${row.id}`;
    if (seen.has(row.id)) problems.push(`${at}: repeated id`);
    seen.add(row.id);
    if (rank(row.status) < 0) { problems.push(`${at}: status "${row.status}" is not one of ${STATUSES.join(', ')}`); continue; }
    if (!fileNames.has(row.v7.split(':')[0])) problems.push(`${at}: its V7 file is not in the Files table`);
    if (rank(row.status) >= 1 && !row.does.replace(/`[^`]*`/g, '').trim()) problems.push(`${at}: read, but "What it does" only has the name`);
    if (row.status !== 'unread' && row.status !== 'read' && !DECISIONS.includes(row.decision)) problems.push(`${at}: decision must be one of ${DECISIONS.join(', ')}`);
    if (row.status !== 'unread' && row.status !== 'read' && !['yes', 'eng'].includes(row.approved)) problems.push(`${at}: decided without Approved = yes (owner) or eng (the engineer's call)`);
    if (row.v8) {
      const refs = [...row.v8.matchAll(/([\w@./-]+\.(?:ts|tsx|sql|md|mjs|json|css|ps1|cmd|js)):?(\d+)?/g)];
      if (!refs.length) problems.push(`${at}: V8 cell names no file (write path or path:line)`);
      for (const [, file, line] of refs) {
        if (!existsSync(file)) { problems.push(`${at}: V8 file ${file} does not exist`); continue; }
        if (line && Number(line) > readFileSync(file, 'utf8').split('\n').length) problems.push(`${at}: V8 line ${file}:${line} is past the end of the file`);
      }
    }
    if (row.status === 'dropped' && row.decision !== 'drop') problems.push(`${at}: dropped needs the decision drop`);
    if (row.status === 'moved' && (row.decision !== 'moved' || !row.v8)) problems.push(`${at}: moved needs the decision moved and, in V8, the ledger and id it went to`);
    if (['implemented', 'tested'].includes(row.status) && !row.v8) problems.push(`${at}: ${row.status} without the V8 location`);
    if (row.status === 'tested' && !row.test) problems.push(`${at}: tested without the test name`);
  }
  const count = Object.fromEntries(STATUSES.map((status) => [status, rows.filter((row) => row.status === status).length]));
  const unreadFiles = files.filter((file) => file.state !== 'read');
  console.log(`files: ${files.length - unreadFiles.length}/${files.length} read`);
  console.log(`rows: ${rows.length} (${STATUSES.map((status) => `${status} ${count[status]}`).join(', ')})`);
  const next = unreadFiles.length ? `read file ${unreadFiles[0].file} (${unreadFiles[0].lines} lines) from the first line to the last, then mark it read with its ranges`
    : count.unread ? `read the code of row ${rows.find((row) => row.status === 'unread').id} and fill "What it does"`
      : count.read ? `propose a decision for row ${rows.find((row) => row.status === 'read').id}; ask the owner before marking decided`
        : rows.some((row) => row.status === 'decided') ? `implement row ${rows.find((row) => row.status === 'decided').id}`
          : count.implemented ? `test row ${rows.find((row) => row.status === 'implemented').id}` : 'nothing left: run check --done and pnpm check';
  if (done) {
    if (unreadFiles.length) problems.push(`${unreadFiles.length} files are not read`);
    const open = rows.filter((row) => !['tested', 'dropped', 'moved'].includes(row.status));
    if (open.length) problems.push(`${open.length} rows are not tested, dropped or moved (first: ${open[0].id})`);
    if (!rows.length) problems.push('the ledger has no rows');
  }
  for (const problem of problems) console.log(`PROBLEM: ${problem}`);
  if (!problems.length) console.log(`NEXT: ${next}`);
  process.exit(problems.length ? 1 : 0);
}

const [command, ledger, ...rest] = process.argv.slice(2);
if (command === 'scan' && ledger && rest.length >= 3) scan(ledger, rest[0], rest[1], rest.slice(2));
else if (command === 'check' && ledger) check(ledger, rest.includes('--done'));
else { console.log('usage: ledger.mjs scan <ledger.md> <PREFIX> <v7Root> <file>...  |  ledger.mjs check <ledger.md> [--done]'); process.exit(2); }
