import { BUCKETS, type Bucket } from './model.js';
import type { SlaState } from './lifecycle.js';

export interface FindingFacts { id: string; bucket: Bucket; firstSeen: Date; status: string; slaState: SlaState }
export interface EventFacts { findingId: string; toStatus: string; at: Date; reportId: string | null }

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
  const byFinding = new Map<string, { at: number; status: string }[]>();
  for (const event of events) {
    const date = event.reportId ? reportDates.get(event.reportId) : undefined;
    const list = byFinding.get(event.findingId) ?? [];
    list.push({ at: (date ?? event.at).getTime(), status: event.toStatus });
    byFinding.set(event.findingId, list);
  }
  for (const list of byFinding.values()) list.sort((a, b) => a.at - b.at);

  const days = [...new Set(scanDates.map((date) => date.toISOString().slice(0, 10)))].sort().slice(-TREND_POINTS);
  const trend = days.map((day) => {
    const end = Date.parse(`${day}T23:59:59.999Z`);
    const open = emptyCounts();
    for (const finding of findings) {
      if (finding.firstSeen.getTime() > end) continue;
      const last = (byFinding.get(finding.id) ?? []).filter((event) => event.at <= end).at(-1);
      if (last?.status !== 'REMEDIATED') open[finding.bucket] += 1;
    }
    return { date: day, ...open };
  });

  const aging = { upTo30: 0, upTo90: 0, upTo180: 0, over180: 0 };
  const sla = Object.fromEntries(BUCKETS.map((bucket) => [bucket, { on_track: 0, due_soon: 0, overdue: 0, paused: 0, closed: 0 }])) as Analytics['sla'];
  const remediation = Object.fromEntries(BUCKETS.map((bucket) => [bucket, { count: 0, meanDays: null as number | null, withinTerm: 0 }])) as Analytics['remediation'];
  const totals = emptyCounts();
  for (const finding of findings) {
    if (finding.status === 'REMEDIATED') {
      const closed = (byFinding.get(finding.id) ?? []).filter((event) => event.status === 'REMEDIATED').at(-1);
      if (!closed) continue;
      const took = Math.max(0, (closed.at - finding.firstSeen.getTime()) / DAY);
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
