import { XMLParser } from 'fast-xml-parser';
import { connect } from 'node:tls';
import type { ConnectorSettings } from '../connector-model.js';
import { MAX_RESULTS, parseReport, type ScanReport } from '../greenbone.js';
import { isoOf } from '../normalize.js';
import { Refused } from '../readers.js';
import { ConnectorError } from './http.js';

/**
 * Reads finished reports from a Greenbone scanner over its management protocol (GMP): XML commands over TLS.
 * Read only: `send` refuses any command that is not on this list, so no scan is ever created, started or changed.
 */
export interface GmpSession {
  send(command: string): Promise<string>;
  close(): void;
}
/** The three secrets: the Greenbone password, and for SSH the account's password or key and the key's passphrase. */
export interface GmpSecrets { password: string; ssh: string; passphrase: string }
export type GmpConnect = (settings: ConnectorSettings['greenbone'], secrets: GmpSecrets) => Promise<GmpSession>;

const ALLOWED = new Set(['authenticate', 'get_version', 'get_tasks', 'get_reports']);
const PAGE = 1000;
const MAX_TASKS = 500;
const MAX_BYTES = 50 * 1024 * 1024;
/** A large report page can take minutes on a busy scanner. */
const TIMEOUT_MS = 5 * 60_000;

const escapeXml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]!);
const commandName = (command: string) => /^<([a-z_]+)[\s/>]/.exec(command)?.[1] ?? '';

/** The protocol has no length: an answer is whole when its outer element closes. */
export function answerComplete(buffer: string): boolean {
  const open = /^\s*(?:<\?[^>]*\?>\s*)?<([a-z_]+)(?:\s(?:[^>"']|"[^"]*"|'[^']*')*)?>/.exec(buffer);
  if (!open) return false;
  return open[0].endsWith('/>') || buffer.trimEnd().endsWith(`</${open[1]}>`);
}

export const connectGmp = (settings: ConnectorSettings['greenbone'], _secrets?: GmpSecrets, open: typeof connect = connect): Promise<GmpSession> => new Promise((resolve, reject) => {
  let buffer = '';
  let waiting: { resolve(value: string): void; reject(error: Error): void } | null = null;
  // Once the connection fails, nothing sent afterwards would ever be answered.
  let dead: Error | null = null;
  const socket = open({
    host: settings.host, port: settings.port, rejectUnauthorized: settings.verifyTls, ...(settings.verifyTls && settings.trustedCa ? { ca: settings.trustedCa } : {}),
  });
  const fail = (error: Error) => {
    dead ??= error;
    reject(error);
    waiting?.reject(error);
    waiting = null;
    socket.destroy();
  };
  socket.setEncoding('utf8');
  socket.setTimeout(TIMEOUT_MS, () => fail(new ConnectorError('Greenbone did not answer in time.')));
  socket.on('error', (error: NodeJS.ErrnoException) => fail(new ConnectorError(`Greenbone could not be reached${error.code ? ` (${error.code})` : ''}.`)));
  socket.on('close', () => fail(new ConnectorError('Greenbone closed the connection.')));
  socket.on('data', (chunk: string) => {
    buffer += chunk;
    if (buffer.length > MAX_BYTES) return fail(new ConnectorError('The Greenbone answer was too large.'));
    if (waiting && answerComplete(buffer)) {
      waiting.resolve(buffer);
      waiting = null;
      buffer = '';
    }
  });
  socket.once('secureConnect', () => resolve({
    send: (command) => new Promise((done, failed) => {
      if (dead) return failed(dead);
      buffer = '';
      waiting = { resolve: done, reject: failed };
      socket.write(command);
    }),
    close: () => socket.destroy(),
  }));
});

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', parseTagValue: false, parseAttributeValue: false });
type Node = Record<string, unknown>;
const node = (value: unknown): Node => (value && typeof value === 'object' && !Array.isArray(value) ? value as Node : {});
const list = (value: unknown): Node[] => (value === undefined || value === null ? [] : [value].flat().map(node));
const text = (value: unknown): string => (typeof value === 'string' ? value : typeof node(value)['#text'] === 'string' ? node(value)['#text'] as string : '');

async function ask(session: GmpSession, command: string): Promise<{ xml: string; answer: Node }> {
  const name = commandName(command);
  if (!ALLOWED.has(name)) throw new ConnectorError('Only read commands are sent to Greenbone.');
  const xml = await session.send(command);
  const answer = node(node(parser.parse(xml))[`${name}_response`]);
  const status = String(answer['@_status'] ?? '');
  if (!status.startsWith('2')) {
    if (name === 'authenticate') throw new ConnectorError('Greenbone did not accept the user and password.');
    const why = String(answer['@_status_text'] ?? '').slice(0, 200);
    throw new ConnectorError(`Greenbone refused ${name}${why ? `: ${why}` : ''}.`);
  }
  return { xml, answer };
}

/** A task's latest finished report, before it is fetched. */
export interface LatestReport { taskId: string; taskName: string; reportId: string; scanEnd: string }

async function latestReports(session: GmpSession): Promise<{ tasks: number; latest: LatestReport[] }> {
  const { answer } = await ask(session, '<get_tasks details="1" filter="rows=-1 first=1"/>');
  const tasks = list(answer.task);
  // The scanner can cap a list even when every row is asked for.
  const declared = Number(text(node(answer.task_count).filtered));
  if (Number.isFinite(declared) && tasks.length < declared) throw new ConnectorError(`Greenbone returned ${tasks.length} of ${declared} tasks. Raise its maximum rows per page.`);
  if (tasks.length > MAX_TASKS) throw new ConnectorError('Greenbone has more tasks than expected.');
  const latest = tasks.flatMap((task) => {
    const report = node(node(task.last_report).report);
    const reportId = String(report['@_id'] ?? '');
    // Only an identifier goes back into a command.
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(reportId)) return [];
    return [{ taskId: String(task['@_id'] ?? ''), taskName: text(task.name), reportId, scanEnd: isoOf(text(report.scan_end)) }];
  });
  return { tasks: tasks.length, latest };
}

/** A whole report, read page by page: the scanner gives at most a thousand results at a time. */
async function fetchReport(session: GmpSession, reportId: string): Promise<ScanReport> {
  const page = async (first: number) => {
    const filter = `apply_overrides=0 min_qod=0 result_hosts_only=0 first=${first} rows=${PAGE} sort=name`;
    const { xml } = await ask(session, `<get_reports report_id="${reportId}" details="1" filter="${escapeXml(filter)}"/>`);
    return parseReport(xml);
  };
  const report = await page(1);
  const seen = new Set(report.results.map((result) => result.resultId));
  let last = report;
  while (report.resultsExpected !== null && report.resultsRaw < report.resultsExpected && last.resultsRaw > 0 && report.resultsRaw < MAX_RESULTS) {
    last = await page(report.resultsRaw + 1);
    const fresh = last.results.filter((result) => !seen.has(result.resultId));
    // Nothing new: the pages do not move, and what is missing stays counted as missing.
    if (last.results.length && !fresh.length) break;
    fresh.forEach((result) => seen.add(result.resultId));
    report.results.push(...fresh);
    report.resultsRaw += last.resultsRaw - (last.results.length - fresh.length);
  }
  // A report kept with pages missing would never be fetched again. A scanner may count a result or two above what it
  // lists, so a small shortfall is let through (the report is then not trusted to prove a finding gone).
  const missing = (report.resultsExpected ?? 0) - report.resultsRaw;
  if (missing > Math.floor((report.resultsExpected ?? 0) * 0.01)) throw new ConnectorError(`Only ${report.resultsRaw} of ${report.resultsExpected} results could be read.`);
  return report;
}

export interface GreenboneRead {
  /** How many tasks the scanner has. */
  tasks: number;
  reports: ScanReport[];
  /** Tasks whose latest report could not be read, with the reason. */
  failed: { taskName: string; reason: string }[];
}

async function login(settings: ConnectorSettings['greenbone'], secrets: GmpSecrets, open: GmpConnect): Promise<GmpSession> {
  if (!settings.host || !settings.username) throw new ConnectorError('The Greenbone server and user are needed.');
  if (settings.transport === 'ssh' && !settings.sshUsername) throw new ConnectorError('The Linux account for SSH is needed.');
  if (settings.transport === 'ssh' && !secrets.ssh) throw new ConnectorError(`The ${settings.sshAuth === 'key' ? 'private key' : 'password'} of the Linux account is missing: type it again and save.`);
  const session = await open(settings, secrets);
  try {
    await ask(session, `<authenticate><credentials><username>${escapeXml(settings.username)}</username><password>${escapeXml(secrets.password)}</password></credentials></authenticate>`);
    return session;
  } catch (error) {
    session.close();
    throw error;
  }
}

/** Connection test: signs in and counts the tasks. Nothing is stored. */
export async function testGreenbone(settings: ConnectorSettings['greenbone'], secrets: GmpSecrets, open: GmpConnect): Promise<{ version: string; tasks: number }> {
  const session = await login(settings, secrets, open);
  try {
    const { answer } = await ask(session, '<get_version/>');
    return { version: text(answer.version), tasks: (await latestReports(session)).tasks };
  } finally {
    session.close();
  }
}

/** The latest report of every task that is not loaded yet, oldest first. */
export async function readGreenbone(settings: ConnectorSettings['greenbone'], secrets: GmpSecrets, known: (taskId: string, scanEnd: string) => boolean, open: GmpConnect): Promise<GreenboneRead> {
  const session = await login(settings, secrets, open);
  try {
    const found = await latestReports(session);
    const read: GreenboneRead = { tasks: found.tasks, reports: [], failed: [] };
    for (const latest of found.latest) {
      if (latest.scanEnd && known(latest.taskId, latest.scanEnd)) continue;
      try {
        read.reports.push(await fetchReport(session, latest.reportId));
      } catch (error) {
        const reason = error instanceof Refused ? error.code : error instanceof ConnectorError ? error.message : 'failed';
        read.failed.push({ taskName: latest.taskName, reason });
      }
    }
    read.reports.sort((a, b) => a.scanEnd.localeCompare(b.scanEnd));
    return read;
  } finally {
    session.close();
  }
}
