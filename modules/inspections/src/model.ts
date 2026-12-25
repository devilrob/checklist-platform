/** Closets, fields and inspections, and the rules for accepting them, shared by the server and the screens. */
import { z } from 'zod';

export const READINGS = ['temperature', 'humidity', 'charge'] as const;
export type ReadingKind = (typeof READINGS)[number];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/).or(z.literal(''));

export const closetSchema = z.object({
  code: z.string().trim().min(1).max(40),
  location: z.string().trim().max(120),
  floor: z.string().trim().max(40),
  /** Days of the week it may be inspected, 0 = Sunday. */
  days: z.array(z.number().int().min(0).max(6)).max(7).transform((days) => [...new Set(days)].sort()),
  /** Lower first when the rotation has to choose. */
  priority: z.number().int().min(0).max(1000),
  active: z.boolean(),
});
export type ClosetInput = z.infer<typeof closetSchema>;
export interface Closet extends ClosetInput {
  id: string;
}

const value = z.object({
  id: z.uuid().optional(),
  label: z.string().trim().min(1).max(80),
  color: hex,
  /** With a reading, the range of it that this value stands for: from min (included) to max (excluded). */
  min: z.number().finite().nullable(),
  max: z.number().finite().nullable(),
  active: z.boolean(),
});

export const fieldSchema = z.object({
  name: z.string().trim().min(1).max(80),
  /** A field tied to a reading picks its value from what LibreNMS measured. */
  reading: z.enum(READINGS).nullable(),
  required: z.boolean(),
  active: z.boolean(),
  values: z.array(value).min(1).max(40),
});
export type FieldInput = z.infer<typeof fieldSchema>;
export type FieldValue = Omit<z.infer<typeof value>, 'id'> & { id: string };
export interface Field extends Omit<FieldInput, 'values'> {
  id: string;
  values: FieldValue[];
}

/** The value of a field that a reading stands for, or null when none does or there is no reading. */
export function valueFor(field: Pick<Field, 'values'>, reading: number | null): FieldValue | null {
  if (reading === null) return null;
  return field.values.find((entry) => entry.active && (entry.min !== null || entry.max !== null) && (entry.min === null || reading >= entry.min) && (entry.max === null || reading < entry.max)) ?? null;
}

export const answerSchema = z.object({ fieldId: z.uuid(), valueId: z.uuid() });
export type AnswerInput = z.infer<typeof answerSchema>;

/** A field as it was answered; names and labels are kept so that history survives a change of fields. */
export interface Answer {
  fieldId: string | null;
  name: string;
  label: string;
  color: string;
  /** What was measured when it was sent, if the field follows a reading. */
  reading?: number | null;
  /** What kind of reading it was then: the point may follow another one today. Missing in older inspections. */
  kind?: ReadingKind;
  /** True when the person chose something other than what the reading stands for. */
  overridden?: boolean;
}

export interface Environment {
  available: boolean;
  summary: string;
  at: string;
  devices: string[];
  temperatureF: number | null;
  humidityPct: number | null;
  chargePct: number | null;
}

export const NOTES_MAX = 4000;
export const MAX_PHOTOS = 20;

export const draftSchema = z.object({
  answers: z.array(answerSchema).max(100),
  notes: z.string().max(NOTES_MAX),
  fileIds: z.array(z.uuid()).max(MAX_PHOTOS),
});
export type DraftInput = z.infer<typeof draftSchema>;
export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  mime: string;
}
export interface Draft extends Omit<DraftInput, 'fileIds'> {
  files: UploadedFile[];
  updatedAt: string;
}

export const inspectionSchema = z.object({
  /** Chosen by the screen, so that sending again after a lost answer finds the same record. */
  id: z.uuid(),
  closetId: z.uuid(),
  answers: z.array(answerSchema).max(100),
  notes: z.string().max(NOTES_MAX),
  fileIds: z.array(z.uuid()).max(MAX_PHOTOS),
  /** The person saw that this closet was already inspected today and wants another record. */
  confirmRepeat: z.boolean().optional(),
});
export type InspectionInput = z.infer<typeof inspectionSchema>;

export const settingsSchema = z.object({
  recipients: z.array(z.email()).max(20),
  missedNotice: z.boolean(),
  retentionMonths: z.number().int().min(3).max(120),
  subjectPrefix: z.string().trim().min(1).max(120),
  /** How many closets are inspected on a day the rotation is followed. */
  perDay: z.number().int().min(1).max(20),
  /** Local time of the company by which a day's inspection is expected; empty tells nobody. */
  dueTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
  graceMinutes: z.number().int().min(0).max(720),
  /** How temperatures are shown. They are always kept in °F. */
  unit: z.enum(['F', 'C']),
  maxPhotos: z.number().int().min(0).max(MAX_PHOTOS),
});
export type Settings = z.infer<typeof settingsSchema>;
export const SETTINGS_KEY = 'inspections.settings';
export const DEFAULT_SETTINGS: Settings = {
  recipients: [], missedNotice: true, retentionMonths: 24, subjectPrefix: 'Closet inspection', perDay: 1, dueTime: null, graceMinutes: 60, unit: 'F', maxPhotos: 10,
};

export type RefusalCode = 'field_required';
/** What stops a send before it is saved: a required field nobody answered. */
export function refusal(fields: Field[], answers: Answer[]): { code: RefusalCode; fieldId: string } | null {
  for (const field of fields) {
    if (field.active && field.required && !answers.some((answer) => answer.fieldId === field.id)) return { code: 'field_required', fieldId: field.id };
  }
  return null;
}

export const PAGE_SIZE = 25;
export const MAX_UPLOADS_PER_PERSON = 30;
export const MAX_UPLOAD_BYTES_PER_PERSON = 100 * 1024 * 1024;

export type ReportStatus = 'pending' | 'ready' | 'failed';
export type EmailStatus = 'not_configured' | 'pending' | 'sending' | 'sent' | 'failed';

export interface InspectionRow {
  id: string;
  at: string;
  localDate: string;
  closetCode: string;
  closetLocation: string;
  inspector: string;
  /** What was answered, to be seen without opening it. */
  answers: Pick<Answer, 'name' | 'label' | 'color'>[];
  reportStatus: ReportStatus;
  emailStatus: EmailStatus;
  imported: boolean;
  photos: number;
}
export interface InspectionList {
  items: InspectionRow[];
  total: number;
  page: number;
  pageSize: number;
}
export interface InspectionDetail extends InspectionRow {
  closetFloor: string;
  submittedBy: string;
  answers: Answer[];
  notes: string;
  environment: Environment | null;
  files: UploadedFile[];
  pdf: boolean;
  zip: boolean;
  reportError: string | null;
  emailError: string | null;
  emailedAt: string | null;
}

export interface TodayCloset {
  id: string;
  code: string;
  location: string;
  floor: string;
  /** Days since its last inspection; null when it never had one. */
  daysSince: number | null;
  /** The rotation asks for it today and it is not done yet. */
  due: boolean;
  /** Its place in today's rotation, from 0; null when it is not due. */
  turn: number | null;
  /** The last inspection made today, by anyone. */
  sent: { id: string; inspector: string; at: string } | null;
  /** The caller's own draft, when it holds something. */
  draft: { answered: number; total: number } | null;
}
export interface Today {
  today: string;
  /** The time by which today's inspection was expected has passed. */
  late: boolean;
  /** The next day the rotation asks for something, looking a week ahead. */
  next: { date: string; codes: string[] } | null;
  closets: TodayCloset[];
}

export interface PlanDay {
  date: string;
  weekday: number;
  /** Closets inspected that day. */
  done: { id: string; code: string }[];
  eligible: number;
  /** Who is next, by the rotation. Only for today and later. */
  proposals: { id: string; code: string; location: string; floor: string }[];
}

export type DayState = 'complete' | 'partial' | 'missed' | 'pending' | 'none';
export interface Compliance {
  month: string;
  today: string;
  days: Record<string, DayState>;
  /** Over the last 30 days. */
  expected: number;
  done: number;
  closets: { id: string; code: string; location: string; last: string | null; daysSince: number | null; count: number }[];
}

export interface Summary { total: number; groups: { label: string; color: string; count: number }[] }
export interface Range {
  from: string; to: string; bucket: 'day' | 'week' | 'month'; planned: number; done: number;
  trend: { period: string; planned: number; done: number }[];
  closets: { id: string; code: string; planned: number; done: number }[];
}

export const csvCell = (value: string) => {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
