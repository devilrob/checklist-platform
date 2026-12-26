/** Templates, answers and the rules for accepting them, shared by the server and the screens. */
import { z } from 'zod';

export type { Evidence } from '@platform/core';
import type { Evidence } from '@platform/core';

export const STATUSES = ['ok', 'fail', 'na'] as const;
export type Status = (typeof STATUSES)[number];

const link = z.string().trim().max(500).refine((value) => {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}, 'Use an http or https address without credentials');

export const rowSchema = z.object({
  /** Stays the same when the row is renamed or moved; a new row gets one from the server. */
  id: z.uuid().optional(),
  label: z.string().trim().min(1).max(200),
  minutes: z.number().int().min(0).max(600),
  link,
  /** A manual row is answered by a person; a source row is filled in by the server when it is sent. */
  kind: z.enum(['manual', 'source']),
  source: z.string().trim().max(40).optional(),
  required: z.boolean(),
}).refine((row) => (row.kind === 'source') === Boolean(row.source), 'A source row names its source, a manual one has none');
export type RowInput = z.infer<typeof rowSchema>;
export type Row = Omit<RowInput, 'id'> & { id: string };

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const templateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  days: z.array(z.number().int().min(0).max(6)).max(7).transform((days) => [...new Set(days)].sort()),
  dueTime: time.nullable(),
  graceMinutes: z.number().int().min(0).max(720),
  active: z.boolean(),
  rows: z.array(rowSchema).min(1).max(80),
});
export type TemplateInput = z.infer<typeof templateSchema>;

export interface Template {
  id: string;
  name: string;
  days: number[];
  dueTime: string | null;
  graceMinutes: number;
  active: boolean;
  version: number;
  rows: Row[];
}

export interface VersionSummary {
  version: number;
  savedBy: string;
  savedAt: string;
  rows: number;
}

const note = z.string().max(1000);
export const answerSchema = z.object({ rowId: z.uuid(), status: z.enum(STATUSES).nullable(), note });
export type AnswerInput = z.infer<typeof answerSchema>;

/** A row as it was answered; the labels are kept so that history survives a change of template. */
export interface Answer {
  rowId: string;
  label: string;
  kind: 'manual' | 'source';
  source?: string;
  required: boolean;
  status: Status | null;
  note: string;
}

/** Archive-and-delete of the history up to a day, optionally of one checklist; `confirm` must be given on purpose. */
export const archiveSchema = z.object({
  before: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  templateId: z.uuid().optional(),
  confirm: z.literal(true),
});
export type ArchiveInput = z.infer<typeof archiveSchema>;

export const draftSchema = z.object({
  version: z.number().int().min(1),
  answers: z.array(answerSchema).max(80),
  fileIds: z.array(z.uuid()).max(30),
});
export type DraftInput = z.infer<typeof draftSchema>;

export const submissionSchema = z.object({
  id: z.uuid(),
  templateId: z.uuid(),
  version: z.number().int().min(1),
  answers: z.array(answerSchema).max(80),
  fileIds: z.array(z.uuid()).max(30),
});
export type SubmissionInput = z.infer<typeof submissionSchema>;

export const settingsSchema = z.object({
  recipients: z.array(z.email().max(200)).max(20),
  /** Tell the recipients when a scheduled checklist was not sent. */
  missedNotice: z.boolean(),
  retentionMonths: z.number().int().min(3).max(120),
  subjectPrefix: z.string().trim().min(1).max(80),
});
export type Settings = z.infer<typeof settingsSchema>;
export const DEFAULT_SETTINGS: Settings = { recipients: [], missedNotice: true, retentionMonths: 24, subjectPrefix: 'Checklist report' };
export const SETTINGS_KEY = 'checklist.settings';

export type Refusal = 'row_unanswered' | 'note_required' | 'source_note_required' | 'checklist_empty';

/** Why answers cannot be accepted, or null. Rows and sources are those the server holds, not the screen's. */
export function refusal(answers: Answer[], evidence: Record<string, Evidence>): { code: Refusal; rowId?: string } | null {
  for (const answer of answers) {
    if (answer.kind === 'manual') {
      if (answer.required && !answer.status) return { code: 'row_unanswered', rowId: answer.rowId };
      if (answer.status === 'fail' && !answer.note.trim()) return { code: 'note_required', rowId: answer.rowId };
    } else if (answer.required && evidence[answer.source ?? '']?.status === 'unverified' && !answer.note.trim()) {
      return { code: 'source_note_required', rowId: answer.rowId };
    }
  }
  const manual = answers.filter((answer) => answer.kind === 'manual');
  if (manual.length && !manual.some((answer) => answer.status)) return { code: 'checklist_empty' };
  return null;
}

export interface Counts {
  ok: number;
  fail: number;
  /** Points the application read by itself that found a problem or could not be verified. */
  attention: number;
  na: number;
  unanswered: number;
}

export type PointState = 'ok' | 'fail' | 'na' | 'attention' | 'unverified' | 'unanswered';

/** How a point came out. One the application reads by itself has no answer of a person: what it read is its answer. */
export const stateOf = (answer: Answer, evidence: Record<string, Evidence>): PointState =>
  (answer.kind === 'source' ? evidence[answer.source ?? '']?.status : answer.status) ?? 'unanswered';

export function count(answers: Answer[], evidence: Record<string, Evidence>): Counts {
  const counts: Counts = { ok: 0, fail: 0, attention: 0, na: 0, unanswered: 0 };
  for (const answer of answers) {
    const state = stateOf(answer, evidence);
    counts[state === 'unverified' ? 'attention' : state] += 1;
  }
  return counts;
}

export interface SubmissionRow {
  id: string;
  at: string;
  localDate: string;
  templateName: string;
  responsible: string;
  counts: Counts;
  /** Sources that found a problem or could not be verified. */
  attention: number;
  reportStatus: string;
  emailStatus: string;
  imported: boolean;
}

export interface SubmissionList {
  items: SubmissionRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface SubmissionDetail extends Omit<SubmissionRow, 'attention'> {
  templateVersion: number;
  submittedBy: string;
  answers: Answer[];
  evidence: Record<string, Evidence>;
  files: { id: string; name: string; size: number; mime: string }[];
  pdf: boolean;
  zip: boolean;
  reportError: string | null;
  emailError: string | null;
  emailedAt: string | null;
}

export type DayState = 'submitted' | 'missed' | 'pending' | 'none';

export interface Compliance {
  month: string;
  today: string;
  templates: {
    id: string;
    name: string;
    days: Record<string, DayState>;
    /** The last 30 days up to today. */
    expected: number;
    submitted: number;
  }[];
}

/** One active checklist as it stands today, for whoever asks. */
export interface TodayItem {
  id: string;
  name: string;
  days: number[];
  dueTime: string | null;
  points: number;
  /** `missed`: its time has passed and nobody sent it. `none`: not due today. */
  state: DayState;
  /** The last one sent today, due or not. */
  sent: { id: string; at: string; responsible: string } | null;
  /** What the person asking has answered so far, when there is anything. */
  draft: { answered: number; total: number } | null;
  /** The next day it is due after today. */
  next: string | null;
}

export interface Today {
  today: string;
  items: TodayItem[];
}

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  mime: string;
}

export interface Draft {
  version: number;
  answers: AnswerInput[];
  files: UploadedFile[];
  updatedAt: string;
}

export const PAGE_SIZE = 25;
export const MAX_UPLOADS_PER_PERSON = 30;
export const MAX_UPLOAD_BYTES_PER_PERSON = 100 * 1024 * 1024;
