import { organizations } from '@platform/db';
import { sql } from 'drizzle-orm';
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { EmailKind, EmailStatus, IncidentType } from './model.js';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const orgId = () => uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' });
const list = (name: string) => text(name).array().notNull().default(sql`'{}'::text[]`);

export const templates = pgTable('notifications_templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  name: text('name').notNull(),
  type: text('type').$type<IncidentType>().notNull(),
  subject: text('subject').notNull(),
  html: text('html').notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  version: integer('version').notNull().default(1),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (table) => [uniqueIndex('notifications_templates_default').on(table.orgId, table.type).where(sql`${table.isDefault}`)]);

export const incidents = pgTable('notifications_incidents', {
  /** Chosen by the screen, so that sending again after a lost answer finds this record. */
  id: uuid('id').primaryKey(),
  orgId: orgId(),
  number: text('number').notNull(),
  type: text('type').$type<IncidentType>().notNull(),
  status: text('status').notNull(),
  fields: jsonb('fields').$type<Record<string, string>>().notNull(),
  toList: list('to_list'),
  ccList: list('cc_list'),
  bccList: list('bcc_list'),
  /** The template as it was sent: later changes to it do not rewrite what was sent. */
  templateId: uuid('template_id').references(() => templates.id, { onDelete: 'set null' }),
  templateName: text('template_name').notNull(),
  templateSubject: text('template_subject').notNull(),
  templateHtml: text('template_html').notNull(),
  publicToken: text('public_token'),
  linkRevokedAt: at('link_revoked_at'),
  archivedAt: at('archived_at'),
  archivedBy: text('archived_by'),
  archiveReason: text('archive_reason'),
  createdBy: text('created_by').notNull(),
  createdByName: text('created_by_name').notNull(),
  requestHash: text('request_hash').notNull(),
  imported: boolean('imported').notNull().default(false),
  searchText: text('search_text').notNull().default(''),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (table) => [
  uniqueIndex('notifications_incidents_number').on(table.orgId, sql`lower(${table.number})`),
  uniqueIndex('notifications_incidents_token').on(table.publicToken).where(sql`${table.publicToken} is not null`),
  index('notifications_incidents_created').on(table.orgId, table.createdAt),
]);

export const updates = pgTable('notifications_updates', {
  id: uuid('id').primaryKey().defaultRandom(),
  incidentId: uuid('incident_id').notNull().references(() => incidents.id, { onDelete: 'cascade' }),
  orgId: orgId(),
  kind: text('kind').$type<'initial' | 'progress' | 'status' | 'internal'>().notNull(),
  visibility: text('visibility').$type<'public' | 'internal'>().notNull(),
  text: text('text').notNull(),
  status: text('status'),
  authorName: text('author_name').notNull(),
  authorEmail: text('author_email').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
  emailId: uuid('email_id'),
}, (table) => [index('notifications_updates_incident').on(table.incidentId, table.createdAt)]);

export const emails = pgTable('notifications_emails', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  /** Empty for the test email, which belongs to no incident. */
  incidentId: uuid('incident_id').references(() => incidents.id, { onDelete: 'cascade' }),
  updateId: uuid('update_id'),
  kind: text('kind').$type<EmailKind>().notNull(),
  toList: list('to_list'),
  ccList: list('cc_list'),
  bccList: list('bcc_list'),
  subject: text('subject').notNull().default(''),
  /** Only for the test email, which has no incident to be built from. */
  html: text('html'),
  messageId: text('message_id').notNull(),
  status: text('status').$type<EmailStatus>().notNull().default('pending'),
  error: text('error'),
  rejected: list('rejected'),
  /** Not before this moment: a scheduled notice waits for it. */
  dueAt: at('due_at').notNull().defaultNow(),
  scheduled: boolean('scheduled').notNull().default(false),
  attemptedAt: at('attempted_at'),
  sentAt: at('sent_at'),
  createdBy: text('created_by').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
}, (table) => [index('notifications_emails_incident').on(table.incidentId, table.createdAt), index('notifications_emails_waiting').on(table.status, table.dueAt)]);
