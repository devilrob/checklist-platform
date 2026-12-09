import { organizations, sites } from '@platform/db';
import { sql } from 'drizzle-orm';
import {
  boolean, customType, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid,
} from 'drizzle-orm/pg-core';
import type { Answer, Evidence, Row } from './model.js';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
const orgId = () => uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' });
const siteId = () => uuid('site_id').references(() => sites.id, { onDelete: 'set null' });

export const templates = pgTable('checklist_templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  siteId: siteId(),
  name: text('name').notNull(),
  /** Days of the week it is due, 0 = Sunday. */
  days: integer('days').array().notNull().default(sql`'{}'::integer[]`),
  /** Local time of the company, `HH:MM`. Without it nobody is told when it is not sent. */
  dueTime: text('due_time'),
  graceMinutes: integer('grace_minutes').notNull().default(60),
  active: boolean('active').notNull().default(true),
  version: integer('version').notNull().default(1),
  createdAt: at('created_at').notNull().defaultNow(),
});

/** The rows a template had at each save. A submission remembers the version it answered. */
export const templateVersions = pgTable('checklist_template_versions', {
  templateId: uuid('template_id').notNull().references(() => templates.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  orgId: orgId(),
  rows: jsonb('rows').$type<Row[]>().notNull(),
  savedBy: text('saved_by').notNull(),
  savedAt: at('saved_at').notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.templateId, table.version] })]);

/** What someone has answered so far; one per person and template. */
export const drafts = pgTable('checklist_drafts', {
  templateId: uuid('template_id').notNull().references(() => templates.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull(),
  orgId: orgId(),
  version: integer('version').notNull(),
  answers: jsonb('answers').$type<Pick<Answer, 'rowId' | 'status' | 'note'>[]>().notNull(),
  fileIds: uuid('file_ids').array().notNull().default(sql`'{}'::uuid[]`),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.templateId, table.userId] })]);

export type ReportStatus = 'pending' | 'ready' | 'failed';
export type EmailStatus = 'not_configured' | 'pending' | 'sending' | 'sent' | 'failed';

export const submissions = pgTable('checklist_submissions', {
  /** Chosen by the screen, so that sending again after a lost answer finds this record. */
  id: uuid('id').primaryKey(),
  orgId: orgId(),
  siteId: siteId(),
  templateId: uuid('template_id').references(() => templates.id, { onDelete: 'set null' }),
  templateName: text('template_name').notNull(),
  templateVersion: integer('template_version').notNull(),
  submittedBy: text('submitted_by').notNull(),
  /** Taken from the session, never from the request. */
  responsible: text('responsible').notNull(),
  at: at('at').notNull(),
  /** The company's calendar day, which the schedule and the calendar use. */
  localDate: date('local_date').notNull(),
  answers: jsonb('answers').$type<Answer[]>().notNull(),
  /** What each source found when it was sent. Never edited afterwards. */
  evidence: jsonb('evidence').$type<Record<string, Evidence>>().notNull(),
  requestHash: text('request_hash').notNull(),
  reportStatus: text('report_status').$type<ReportStatus>().notNull().default('pending'),
  reportError: text('report_error'),
  reportAttemptedAt: at('report_attempted_at'),
  emailStatus: text('email_status').$type<EmailStatus>().notNull().default('pending'),
  emailError: text('email_error'),
  emailedAt: at('emailed_at'),
  pdfFileId: uuid('pdf_file_id'),
  zipFileId: uuid('zip_file_id'),
  /** Brought from V7: free text answers, no evidence snapshot. */
  imported: boolean('imported').notNull().default(false),
  /** Lower case, for search. */
  searchText: text('search_text').notNull(),
}, (table) => [index('checklist_submissions_org').on(table.orgId, table.at), index('checklist_submissions_day').on(table.orgId, table.templateId, table.localDate)]);

export type FileKind = 'evidence' | 'pdf' | 'zip';

export const files = pgTable('checklist_files', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  kind: text('kind').$type<FileKind>().notNull(),
  /** Empty while an upload waits for its checklist. */
  submissionId: uuid('submission_id').references(() => submissions.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  mime: text('mime').notNull(),
  size: integer('size').notNull(),
  content: bytes('content').notNull(),
  uploadedBy: text('uploaded_by').notNull(),
  uploadedAt: at('uploaded_at').notNull().defaultNow(),
}, (table) => [index('checklist_files_submission').on(table.orgId, table.submissionId)]);

/** A day on which the missing-checklist notice was already sent. */
export const notices = pgTable('checklist_notices', {
  templateId: uuid('template_id').notNull().references(() => templates.id, { onDelete: 'cascade' }),
  localDate: date('local_date').notNull(),
  orgId: orgId(),
  sentAt: at('sent_at').notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.templateId, table.localDate] })]);
