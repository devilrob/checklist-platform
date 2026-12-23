import { BUCKETS, type Bucket } from './model.js';
import { isClosed, type SlaState } from './lifecycle.js';

export interface FindingFacts {
  id: string; bucket: Bucket; firstSeen: Date; status: string; slaState: SlaState;
  /** The device and the check the finding is about, to say which come back most. */
  hostname: string; oid: string;
  risk: { status: 'pending' | 'approved'; expiresAt: string } | null;
  /** No scan of the month looked for it: it stays in the history, not in how things stand now. */
  earlier?: boolean;
}
export interface EventFacts { findingId: string; fromStatus: string | null; toStatus: string; rule: string; detail: Record<string, unknown>; at: Date; reportId: string | null }

export interface Analytics {
  /** Open findings per severity at the end of each of the last reports, oldest first. */
  trend: ({ date: string } & Record<Bucket, number>)[];
  /** Open findings of the month by how long ago they were first seen. */
  aging: { upTo30: number; upTo90: number; upTo180: number; over180: number };
  /** Open findings of the month by severity and state of their term. */
  sla: Record<Bucket, Record<SlaState, number>>;
  /** Fixed findings: how many, how long they took from first sighting, and how many met their term. */
  remediation: Record<Bucket, { count: number; meanDays: number | null; withinTerm: number }>;
  /** Of the findings that were ever fixed, how many the scanner found again, and which devices and checks most often. */
  reopen: { fixed: number; reopened: number; rate: number | null; hosts: { name: string; count: number }[]; oids: { name: string; count: number }[] };
  /** Accepted risks by when they end, and the requests waiting for approval. */
  riskCalendar: { overdue: number; within7: number; within30: number; within60: number; later: number; pending: number };
}

const DAY = 86_400_000;
export const TREND_POINTS = 26;

const emptyCounts = (): Record<Bucket, number> => ({ critical: 0, high: 0, medium: 0, low: 0 });

/**
 * Everything is replayed from the findings and their events: a finding is open from its first sighting until an event closes it,
 * and a scanner event counts at the date of the report that caused it, not the day it was processed.
 */
export function analyse(findings: FindingFacts[], events: EventFacts[], reportDates: Map<string, Date>, scanDates: Date[], slaDays: Record<Bucket, number>, now = new Date()): Analytics {
  type Step = { at: number; status: string; rule: string; detail: Record<string, unknown>; from: string | null };
  const byFinding = new Map<string, Step[]>();
  for (const event of events) {
    const date = event.reportId ? reportDates.get(event.reportId) : undefined;
    const list = byFinding.get(event.findingId) ?? [];
    list.push({ at: (date ?? event.at).getTime(), status: event.toStatus, rule: event.rule, detail: event.detail, from: event.fromStatus });
    byFinding.set(event.findingId, list);
  }
  for (const list of byFinding.values()) list.sort((a, b) => a.at - b.at);
  // Only a real change of state moves a finding between open and closed; evidence and assignments keep the state they found.
  const transitions = (id: string) => (byFinding.get(id) ?? []).filter((step) => step.from !== step.status);
  // Whether it is open or closed changes only when it enters or leaves the fixed state; assigning or accepting a risk does not.
  const flips = (id: string) => transitions(id).filter((step) => (step.from === 'REMEDIATED') !== (step.status === 'REMEDIATED'));
  const severityChanges = (id: string) => (byFinding.get(id) ?? []).filter((step) => step.rule === 'FINDING_SEVERITY_CHANGED');
  const bucketAt = (finding: FindingFacts, end: number): Bucket => {
    const changes = severityChanges(finding.id);
    if (!changes.length) return finding.bucket;
    const last = changes.filter((step) => step.at <= end).at(-1);
    const read = (value: unknown): Bucket | null => ((value as { bucket?: Bucket } | undefined)?.bucket ?? null);
    return (last ? read(last.detail.to) : read(changes[0]!.detail.from)) ?? finding.bucket;
  };

  const days = [...new Set(scanDates.map((date) => date.toISOString().slice(0, 10)))].sort().slice(-TREND_POINTS);
  const trend = days.map((day) => {
    const end = Date.parse(`${day}T23:59:59.999Z`);
    const open = emptyCounts();
    for (const finding of findings) {
      if (finding.firstSeen.getTime() > end) continue;
      const last = flips(finding.id).filter((step) => step.at <= end).at(-1);
      if (last?.status !== 'REMEDIATED') open[bucketAt(finding, end)] += 1;
    }
    return { date: day, ...open };
  });

  const aging = { upTo30: 0, upTo90: 0, upTo180: 0, over180: 0 };
  const sla = Object.fromEntries(BUCKETS.map((bucket) => [bucket, { on_track: 0, due_soon: 0, overdue: 0, paused: 0, closed: 0 }])) as Analytics['sla'];
  const remediation = Object.fromEntries(BUCKETS.map((bucket) => [bucket, { count: 0, meanDays: null as number | null, withinTerm: 0 }])) as Analytics['remediation'];
  const totals = emptyCounts();
  for (const finding of findings) {
    if (finding.status === 'REMEDIATED') {
      const steps = transitions(finding.id);
      const closed = steps.filter((step) => step.status === 'REMEDIATED').at(-1);
      if (!closed) continue;
      // The term counts from the start of the cycle that was closed (first sighting, or the last time it came back), without the time a risk was accepted.
      const reopened = steps.filter((step) => step.status === 'REOPENED' && step.from === 'REMEDIATED' && step.at < closed.at).at(-1);
      const started = reopened ? reopened.at : finding.firstSeen.getTime();
      let paused = 0;
      let since: number | null = null;
      for (const step of steps.filter((entry) => entry.at >= started && entry.at <= closed.at)) {
        if (since !== null) {
          // A term that ended before the event was recorded stopped the pause where it ended.
          const ended = Date.parse(String(step.detail.expiredAt ?? step.detail.riskExpiredAt ?? ''));
          paused += Math.max(0, Math.min(step.at, Number.isFinite(ended) ? ended : step.at) - since);
          since = null;
        }
        if (step.status === 'RISK_ACCEPTED') since = step.at;
      }
      const took = Math.max(0, (closed.at - started - paused) / DAY);
      const row = remediation[finding.bucket];
      row.count += 1;
      totals[finding.bucket] += took;
      if (took <= slaDays[finding.bucket]) row.withinTerm += 1;
      continue;
    }
    if (finding.earlier) continue;
    sla[finding.bucket][finding.slaState] += 1;
    const age = (now.getTime() - finding.firstSeen.getTime()) / DAY;
    if (age <= 30) aging.upTo30 += 1; else if (age <= 90) aging.upTo90 += 1; else if (age <= 180) aging.upTo180 += 1; else aging.over180 += 1;
  }
  for (const bucket of BUCKETS) if (remediation[bucket].count) remediation[bucket].meanDays = Math.round((totals[bucket] / remediation[bucket].count) * 10) / 10;
  return { trend, aging, sla, remediation, reopen: reopenOf(findings, events), riskCalendar: calendarOf(findings, now) };
}

const TOP = 5;
const top = (counts: Map<string, number>) => [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, TOP);

/** "Fixed" is counted once per finding that ever left the fixed state's door; "reopened" once per finding the scanner brought back. */
function reopenOf(findings: FindingFacts[], events: EventFacts[]): Analytics['reopen'] {
  const fixed = new Set(events.filter((event) => event.toStatus === 'REMEDIATED' && event.fromStatus !== 'REMEDIATED').map((event) => event.findingId));
  const back = new Set(events.filter((event) => event.rule === 'FINDING_REOPENED_BY_SCANNER').map((event) => event.findingId));
  const hosts = new Map<string, number>();
  const oids = new Map<string, number>();
  for (const finding of findings.filter((entry) => back.has(entry.id))) {
    hosts.set(finding.hostname, (hosts.get(finding.hostname) ?? 0) + 1);
    oids.set(finding.oid, (oids.get(finding.oid) ?? 0) + 1);
  }
  // A reopened finding was fixed first, so it is always inside the fixed ones.
  const reopened = [...back].filter((id) => fixed.has(id)).length;
  return { fixed: fixed.size, reopened, rate: fixed.size ? Math.round((reopened / fixed.size) * 1000) / 10 : null, hosts: top(hosts), oids: top(oids) };
}

function calendarOf(findings: FindingFacts[], now: Date): Analytics['riskCalendar'] {
  const calendar = { overdue: 0, within7: 0, within30: 0, within60: 0, later: 0, pending: 0 };
  for (const finding of findings) {
    if (!finding.risk || isClosed(finding.status)) continue;
    if (finding.risk.status === 'pending') { calendar.pending += 1; continue; }
    const days = (Date.parse(finding.risk.expiresAt) - now.getTime()) / DAY;
    if (!Number.isFinite(days)) continue;
    if (days < 0) calendar.overdue += 1; else if (days <= 7) calendar.within7 += 1; else if (days <= 30) calendar.within30 += 1; else if (days <= 60) calendar.within60 += 1; else calendar.later += 1;
  }
  return calendar;
}
