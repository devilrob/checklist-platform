import { createHash } from 'node:crypto';
import { BUCKETS, type Bucket } from './model.js';

export const STATUSES = ['OPEN', 'ASSIGNED', 'IN_REMEDIATION', 'PENDING_VALIDATION', 'REMEDIATED', 'RISK_ACCEPTED', 'REOPENED', 'EXCLUDED_BY_POLICY'] as const;
export type Status = (typeof STATUSES)[number];
export { BUCKETS, type Bucket };

/** CVSS bands as Greenbone draws them; a score of zero is a log entry, not a finding. */
export const bucketOf = (severity: number): Bucket | null => (severity >= 9 ? 'critical' : severity >= 7 ? 'high' : severity >= 4 ? 'medium' : severity > 0 ? 'low' : null);

const clean = (value: string) => value.trim().toLowerCase();
/** The same weakness on the same service of the same device is one finding, report after report. */
export const stableKey = (assetKey: string, oid: string, port: string, protocol: string): string =>
  createHash('sha256').update([assetKey.trim(), oid.trim(), clean(port) || 'general', clean(protocol) || 'unknown'].join('\u001f')).digest('hex');

/** Over for the report: fixed, or no longer meeting the rules for what is recorded (a quality of detection below the minimum). */
export const CLOSED: Status[] = ['REMEDIATED', 'EXCLUDED_BY_POLICY'];
export const isClosed = (status: string): boolean => (CLOSED as string[]).includes(status);
export const ACTIVE: Status[] = ['OPEN', 'ASSIGNED', 'IN_REMEDIATION', 'PENDING_VALIDATION', 'RISK_ACCEPTED', 'REOPENED'];

export interface ScannerOutcome { status: Status; absenceStreak: number; rule: string | null }

/**
 * What a finished scan does to a finding. Seen again: it is back (or still here). Not seen where it was looked for: one
 * clean report asks for validation, the confirming number of reports closes it. A risk someone accepted is untouched.
 */
export function scannerTransition(input: { status: Status; present: boolean; absenceStreak: number; riskActive: boolean; confirmations: number }): ScannerOutcome {
  const { status, present, absenceStreak, riskActive, confirmations } = input;
  if (status === 'EXCLUDED_BY_POLICY') return present ? { status: 'OPEN', absenceStreak: 0, rule: 'FINDING_INCLUDED_BY_POLICY' } : { status, absenceStreak, rule: null };
  if (present) {
    if (status === 'PENDING_VALIDATION' || status === 'REMEDIATED') return { status: 'REOPENED', absenceStreak: 0, rule: 'FINDING_REOPENED_BY_SCANNER' };
    return { status, absenceStreak: 0, rule: 'FINDING_OBSERVED_AGAIN' };
  }
  if (status === 'RISK_ACCEPTED' && riskActive) return { status, absenceStreak, rule: null };
  if (status === 'REMEDIATED') return { status, absenceStreak, rule: null };
  const streak = absenceStreak + 1;
  return streak >= confirmations
    ? { status: 'REMEDIATED', absenceStreak: streak, rule: 'FINDING_ABSENT_CONSECUTIVE_SCANS' }
    : { status: 'PENDING_VALIDATION', absenceStreak: streak, rule: 'FINDING_ABSENT_COMPLETED_SCAN' };
}

export type Action = 'assign' | 'reassign' | 'unassign' | 'start_remediation' | 'record_evidence' | 'request_risk' | 'approve_risk' | 'reject_risk';

export class InvalidTransition extends Error {
  constructor(readonly action: Action, readonly status: Status) {
    super(`${action} from ${status}`);
  }
}

const WORKING: Status[] = ['OPEN', 'ASSIGNED', 'IN_REMEDIATION', 'REOPENED'];
/** What a person's action does to a finding, or an error when the action does not fit where the finding is. */
export function userTransition(action: Action, status: Status): { status: Status; rule: string } {
  const assignable = status !== 'REMEDIATED' && status !== 'EXCLUDED_BY_POLICY';
  if ((action === 'assign' || action === 'reassign') && assignable) return { status: status === 'OPEN' || status === 'REOPENED' ? 'ASSIGNED' : status, rule: action === 'reassign' ? 'FINDING_REASSIGNED' : 'FINDING_ASSIGNED' };
  if (action === 'unassign' && assignable) return { status: status === 'ASSIGNED' ? 'OPEN' : status, rule: 'FINDING_UNASSIGNED' };
  if (action === 'start_remediation' && (status === 'OPEN' || status === 'REOPENED' || status === 'ASSIGNED')) return { status: 'IN_REMEDIATION', rule: 'REMEDIATION_STARTED' };
  if (action === 'record_evidence' && (status === 'IN_REMEDIATION' || status === 'PENDING_VALIDATION')) return { status, rule: 'REMEDIATION_EVIDENCE_RECORDED' };
  if (action === 'request_risk' && WORKING.includes(status)) return { status, rule: 'RISK_ACCEPTANCE_REQUESTED' };
  if (action === 'approve_risk' && WORKING.includes(status)) return { status: 'RISK_ACCEPTED', rule: 'RISK_ACCEPTED' };
  if (action === 'reject_risk') return { status, rule: 'RISK_ACCEPTANCE_REJECTED' };
  throw new InvalidTransition(action, status);
}

export type SlaState = 'on_track' | 'due_soon' | 'overdue' | 'paused' | 'closed';
export interface SlaSettings { days: Record<Bucket, number>; warnPercent: number }

/** The clock runs from when the finding was first seen (or came back), stops when it is closed, and pauses while a risk is accepted. */
export function slaOf(finding: { status: Status; bucket: Bucket; clockStart: Date }, sla: SlaSettings, now = Date.now()): { state: SlaState; dueAt: string } {
  const due = finding.clockStart.getTime() + sla.days[finding.bucket] * 86_400_000;
  const dueAt = new Date(due).toISOString();
  if (finding.status === 'REMEDIATED') return { state: 'closed', dueAt };
  if (finding.status === 'RISK_ACCEPTED') return { state: 'paused', dueAt };
  if (now >= due) return { state: 'overdue', dueAt };
  const warn = finding.clockStart.getTime() + sla.days[finding.bucket] * 86_400_000 * (sla.warnPercent / 100);
  return { state: now >= warn ? 'due_soon' : 'on_track', dueAt };
}

/** Time a finding spent with its risk accepted does not count against its term: the clock moves forward by that long. */
export const pausedMs = (risk: { approvedAt?: string; expiresAt: string } | null | undefined): number => {
  const from = risk?.approvedAt ? Date.parse(risk.approvedAt) : NaN;
  const to = risk ? Date.parse(risk.expiresAt) : NaN;
  return Number.isFinite(from) && Number.isFinite(to) && to > from ? to - from : 0;
};
