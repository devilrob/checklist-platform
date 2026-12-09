import { organizations, sites } from '@platform/db';
import { sql } from 'drizzle-orm';
import { boolean, customType, date, doublePrecision, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { Answer, Environment, ReadingKind } from './model.js';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
const orgId = () => uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' });
const siteId = () => uuid('site_id').references(() => sites.id, { onDelete: 'set null' });

export const closets = pgTable('inspections_closets', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  siteId: siteId(),
  code: text('code').notNull(),
  location: text('location').notNull().default(''),
  floor: text('floor').notNull().default(''),
  days: integer('days').array().notNull().default(sql`'{}'::integer[]`),
  priority: integer('priority').notNull().default(100),
  active: boolean('active').notNull().default(true),
  createdAt: at('created_at').notNull().defaultNow(),
}, (table) => [uniqueIndex('inspections_closets_code').on(table.orgId, sql`lower(${table.code})`)]);

export const fields = pgTable('inspections_fields', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  name: text('name').notNull(),
  reading: text('reading').$type<ReadingKind>(),
  required: boolean('required').notNull().default(false),
  active: boolean('active').notNull().default(true),
  sort: integer('sort').notNull().default(0),
}, (table) => [uniqueIndex('inspections_fields_name').on(table.orgId, sql`lower(${table.name})`)]);

export const fieldValues = pgTable('inspections_field_values', {
  id: uuid('id').primaryKey().defaultRandom(),
  fieldId: uuid('field_id').notNull().references(() => fields.id, { onDelete: 'cascade' }),
  orgId: orgId(),
  label: text('label').notNull(),
  color: text('color').notNull().default(''),
  min: doublePrecision('min'),
  max: doublePrecision('max'),
  active: boolean('active').notNull().default(true),
  sort: integer('sort').notNull().default(0),
});

/** What someone has chosen so far; one per person and closet. */
export const drafts = pgTable('inspections_drafts', {
  closetId: uuid('closet_id').notNull().references(() => closets.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull(),
  orgId: orgId(),
  answers: jsonb('answers').$type<{ fieldId: string; valueId: string }[]>().notNull(),
  notes: text('notes').notNull().default(''),
  fileIds: uuid('file_ids').array().notNull().default(sql`'{}'::uuid[]`),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.closetId, table.userId] })]);

export const inspections = pgTable('inspections_inspections', {
  /** Chosen by the screen, so that sending again after a lost answer finds this record. */
  id: uuid('id').primaryKey(),
  orgId: orgId(),
  siteId: siteId(),
  closetId: uuid('closet_id').references(() => closets.id, { onDelete: 'set null' }),
  /** Kept as they were: the closet can be renamed or removed later. */
  closetCode: text('closet_code').notNull(),
  closetLocation: text('closet_location').notNull().default(''),
  closetFloor: text('closet_floor').notNull().default(''),
  submittedBy: text('submitted_by').notNull(),
  /** Taken from the session, never from the request. */
  inspector: text('inspector').notNull(),
  at: at('at').notNull(),
  /** The company's calendar day, which the rotation and the calendar use. */
  localDate: date('local_date').notNull(),
  answers: jsonb('answers').$type<Answer[]>().notNull(),
  notes: text('notes').notNull().default(''),
  /** What LibreNMS read when it was sent; null if the inspection was brought from V7. */
  environment: jsonb('environment').$type<Environment | null>(),
  requestHash: text('request_hash').notNull(),
  reportStatus: text('report_status').$type<'pending' | 'ready' | 'failed'>().notNull().default('pending'),
  reportError: text('report_error'),
  reportAttemptedAt: at('report_attempted_at'),
  emailStatus: text('email_status').$type<'not_configured' | 'pending' | 'sending' | 'sent' | 'failed'>().notNull().default('pending'),
  emailError: text('email_error'),
  emailedAt: at('emailed_at'),
  pdfFileId: uuid('pdf_file_id'),
  zipFileId: uuid('zip_file_id'),
  imported: boolean('imported').notNull().default(false),
  searchText: text('search_text').notNull(),
}, (table) => [index('inspections_inspections_org').on(table.orgId, table.at), index('inspections_inspections_closet').on(table.orgId, table.closetId, table.localDate)]);

export type FileKind = 'photo' | 'pdf' | 'zip';

export const files = pgTable('inspections_files', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  kind: text('kind').$type<FileKind>().notNull(),
  /** Empty while an upload waits for its inspection. */
  inspectionId: uuid('inspection_id').references(() => inspections.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  mime: text('mime').notNull(),
  size: integer('size').notNull(),
  content: bytes('content').notNull(),
  uploadedBy: text('uploaded_by').notNull(),
  uploadedAt: at('uploaded_at').notNull().defaultNow(),
}, (table) => [index('inspections_files_inspection').on(table.orgId, table.inspectionId)]);

/** A day on which the missed-inspection notice was already sent. */
export const notices = pgTable('inspections_notices', {
  localDate: date('local_date').notNull(),
  orgId: orgId(),
  sentAt: at('sent_at').notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.orgId, table.localDate] })]);
