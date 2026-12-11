import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { isoOf } from './normalize.js';
import { Refused } from './readers.js';

/** One scanned host and one finding of a Greenbone report, cleaned. */
export interface ScanHost { ip: string; hostname: string }
export interface ScanResult {
  resultId: string;
  ip: string;
  hostname: string;
  port: string;
  protocol: string;
  oid: string;
  title: string;
  severity: number;
  qod: number;
  cves: string[];
  summary: string;
  solution: string;
}
export interface ScanReport {
  externalId: string;
  taskId: string;
  taskName: string;
  targetId: string;
  scanStart: string;
  scanEnd: string;
  hosts: ScanHost[];
  /** The report's own count of hosts, when it says; a different number of hosts means the list is not whole. */
  hostsExpected: number | null;
  /** The results the report says it holds after its filter; fewer results than that means a page, not the report. */
  resultsExpected: number | null;
  results: ScanResult[];
  /** How many result entries the file held, before any were set aside for lacking a host or a weakness id. */
  resultsRaw: number;
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', parseAttributeValue: false, parseTagValue: false, trimValues: true, processEntities: true });

type Node = Record<string, unknown> | string | undefined;
const list = (node: unknown): Node[] => (node === undefined || node === null ? [] : Array.isArray(node) ? (node as Node[]) : [node as Node]);
const attr = (node: Node, name: string): string => (node && typeof node === 'object' ? String(node[`@_${name}`] ?? '') : '');
const text = (node: unknown): string => {
  if (node === undefined || node === null) return '';
  if (typeof node === 'object') return (node as Record<string, unknown>)['#text'] === undefined ? '' : String((node as Record<string, unknown>)['#text']);
  return String(node);
};
const child = (node: Node, name: string): unknown => (node && typeof node === 'object' ? node[name] : undefined);

export const MAX_HOSTS = 20_000;
export const MAX_RESULTS = 200_000;

/** "22/tcp" and "general/tcp" are split; anything else keeps the text and no protocol. */
export function splitPort(value: string): { port: string; protocol: string } {
  const match = /^(.*)\/(tcp|udp)$/i.exec(value.trim());
  return match ? { port: match[1]!, protocol: match[2]!.toLowerCase() } : { port: value.trim(), protocol: '' };
}

/** "NOCVE", empty, one id, or a list: a clean array. */
export function splitCves(value: string): string[] {
  const clean = value.trim();
  return !clean || /^nocve$/i.test(clean) ? [] : [...new Set(clean.split(/[,\s]+/).filter(Boolean))];
}

/**
 * Reads the XML of one finished Greenbone report (as `get_reports` returns it, or as the web interface exports
 * it). The report must list every host it scanned: that list is the only proof that a host with no findings
 * was really looked at.
 */
export function parseReport(xml: string): ScanReport {
  // A truncated or damaged file must not pass as a report with fewer results.
  if (XMLValidator.validate(xml) !== true) throw new Refused('unreadable');
  let root: Record<string, unknown>;
  try {
    root = parser.parse(xml) as Record<string, unknown>;
  } catch {
    throw new Refused('unreadable');
  }
  const outer = ((root.get_reports_response as Record<string, unknown> | undefined)?.report ?? root.report) as Node;
  const inner = (child(outer, 'report') ?? outer) as Node;
  if (!inner || typeof inner !== 'object') throw new Refused('not_a_report');

  const status = text(child(inner, 'scan_run_status'));
  if (status.toLowerCase() !== 'done') throw new Refused('report_not_finished');
  const task = child(inner, 'task') as Node;
  const taskId = attr(task, 'id');
  if (!taskId) throw new Refused('no_task');
  const scanEnd = isoOf(text(child(inner, 'scan_end')));
  if (!scanEnd) throw new Refused('no_scan_date');

  const rawHosts = list(child(inner, 'host'));
  const rawResults = list(child(child(inner, 'results') as Node, 'result'));
  if (rawHosts.length > MAX_HOSTS || rawResults.length > MAX_RESULTS) throw new Refused('too_many_rows');

  const hosts = rawHosts.flatMap((host): ScanHost[] => {
    const ip = text(child(host, 'ip'));
    if (!ip) return [];
    const detail = list(child(host, 'detail')).find((entry) => text(child(entry, 'name')).toLowerCase() === 'hostname');
    return [{ ip, hostname: detail ? text(child(detail, 'value')) : '' }];
  });
  const expectedNode = child(child(inner, 'hosts') as Node, 'count');
  const expected = expectedNode === undefined ? null : Number(text(expectedNode));

  const countNode = child(child(inner, 'result_count') as Node, 'filtered') ?? child(child(inner, 'result_count') as Node, 'full');
  const resultsExpected = countNode === undefined ? null : Number(text(countNode));
  const results = rawResults.flatMap((result): ScanResult[] => {
    const hostNode = child(result, 'host');
    const ip = text(hostNode).trim();
    const nvt = child(result, 'nvt') as Node;
    const oid = attr(nvt, 'oid');
    if (!ip || !oid) return [];
    const qodNode = child(result, 'qod');
    const { port, protocol } = splitPort(text(child(result, 'port')));
    return [{
      resultId: attr(result, 'id'), ip, hostname: text(child(hostNode as Node, 'hostname')), port, protocol, oid, title: text(child(nvt, 'name')),
      severity: Number(text(child(result, 'severity'))) || 0, qod: Number(text(child(qodNode as Node, 'value') ?? qodNode)) || 0,
      cves: splitCves(text(child(nvt, 'cve'))), summary: text(child(nvt, 'summary')) || text(child(nvt, 'tags')).slice(0, 500), solution: text(child(nvt, 'solution')),
    }];
  });

  return {
    externalId: attr(outer, 'id') || attr(inner, 'id'), taskId, taskName: text(child(task, 'name')), targetId: attr(child(task, 'target') as Node, 'id'),
    scanStart: isoOf(text(child(inner, 'scan_start'))), scanEnd, hosts, hostsExpected: expected !== null && Number.isFinite(expected) ? expected : null,
    resultsExpected: resultsExpected !== null && Number.isFinite(resultsExpected) ? resultsExpected : null, results, resultsRaw: rawResults.length,
  };
}

/** Whether the host list is whole: absence is only proof when the report states how many hosts it scanned and names all of them. */
export const hostsComplete = (report: ScanReport): boolean => report.hosts.length > 0 && report.hostsExpected !== null && report.hosts.length === report.hostsExpected;

/** Absence is proof only from a report that names every host it scanned and holds every result it counted. */
export const reportComplete = (report: ScanReport): boolean => hostsComplete(report) && report.resultsExpected !== null && rawLength(report) === report.resultsExpected;
const rawLength = (report: ScanReport): number => report.resultsRaw;
