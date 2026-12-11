import { BUCKETS, type Bucket } from './model.js';
import type { SlaState } from './lifecycle.js';

export interface FindingFacts { id: string; bucket: Bucket; firstSeen: Date; status: string; slaState: SlaState }
export interface EventFacts { findingId: string; fromStatus: string | null; toStatus: string; rule: string; detail: Record<string, unknown>; at: Date; reportId: string | null }

export interface Analytics {
  /** Open findings per severity at the end of each of the last reports, oldest first. */
  trend: ({ date: string } & Record<Bucket, number>)[];
  /** Open findings by how long ago they were first seen. */
  aging: { upTo30: number; upTo90: number; upTo180: number; over180: number };
  /** Open findings by severity and state of their term. */
  sla: Record<Bucket, Record<SlaState, number>>;
  /** Fixed findings: how many, how long they took from first sighting, and how many met their term. */
  remediation: Record<Bucket, { count: number; meanDays: number | null; withinTerm: number }>;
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
    sla[finding.bucket][finding.slaState] += 1;
    const age = (now.getTime() - finding.firstSeen.getTime()) / DAY;
    if (age <= 30) aging.upTo30 += 1; else if (age <= 90) aging.upTo90 += 1; else if (age <= 180) aging.upTo180 += 1; else aging.over180 += 1;
  }
  for (const bucket of BUCKETS) if (remediation[bucket].count) remediation[bucket].meanDays = Math.round((totals[bucket] / remediation[bucket].count) * 10) / 10;
  return { trend, aging, sla, remediation };
}
