import { organizations, sites } from '@platform/db';
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn, boolean, customType, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';
import type { Severity, Status } from './article.js';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
const orgId = () => uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' });
const siteId = () => uuid('site_id').references(() => sites.id, { onDelete: 'set null' });

/** Managed lists: categories (two levels) and systems. */
export const terms = pgTable('kb_terms', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  siteId: siteId(),
  kind: text('kind').$type<'category' | 'system'>().notNull(),
  parentId: uuid('parent_id').references((): AnyPgColumn => terms.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
}, (table) => [
  uniqueIndex('kb_terms_name').on(table.orgId, table.kind, sql`coalesce(${table.parentId}, '00000000-0000-0000-0000-000000000000')`, sql`lower(${table.name})`),
]);

export const articles = pgTable('kb_articles', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  siteId: siteId(),
  title: text('title').notNull(),
  problem: text('problem').notNull().default(''),
  solution: text('solution').notNull().default(''),
  notes: text('notes').notNull().default(''),
  tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
  categoryId: uuid('category_id').references(() => terms.id, { onDelete: 'set null' }),
  systemId: uuid('system_id').references(() => terms.id, { onDelete: 'set null' }),
  severity: text('severity').$type<Severity>().notNull().default(''),
  status: text('status').$type<Status>().notNull(),
  /** When the writer of a draft finished it and asked for it to be published. */
  readyAt: at('ready_at'),
  author: text('author').notNull(),
  updatedBy: text('updated_by').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
  version: integer('version').notNull().default(1),
  /** Set by the V7 import; an article saved here afterwards is never overwritten by a repeated import. */
  importedVersion: integer('imported_version'),
  reviewedOn: date('reviewed_on'),
  reviewDue: date('review_due'),
  reviewMonths: integer('review_months'),
  reviewNotified: boolean('review_notified').notNull().default(false),
  /** Lower case without accents, for search. */
  searchTitle: text('search_title').notNull(),
  searchText: text('search_text').notNull(),
  views: integer('views').notNull().default(0),
  deletedAt: at('deleted_at'),
  deletedBy: text('deleted_by'),
}, (table) => [index('kb_articles_org').on(table.orgId, table.updatedAt)]);

/** What an article was before each save. */
export const versions = pgTable('kb_versions', {
  articleId: uuid('article_id').notNull().references(() => articles.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  orgId: orgId(),
  snapshot: jsonb('snapshot').$type<Snapshot>().notNull(),
  savedBy: text('saved_by').notNull(),
  savedAt: at('saved_at').notNull(),
}, (table) => [primaryKey({ columns: [table.articleId, table.version] })]);

export interface Snapshot {
  title: string;
  problem: string;
  solution: string;
  notes: string;
  tags: string[];
  categoryId: string | null;
  systemId: string | null;
  severity: Severity;
  files: { fileId: string; name: string; attached: boolean }[];
}

/** Kept in the database so that one backup holds articles and their files together. */
export const files = pgTable('kb_files', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  siteId: siteId(),
  sha256: text('sha256').notNull(),
  name: text('name').notNull(),
  mime: text('mime').notNull(),
  size: integer('size').notNull(),
  content: bytes('content').notNull(),
  uploadedBy: text('uploaded_by').notNull(),
  uploadedAt: at('uploaded_at').notNull().defaultNow(),
}, (table) => [uniqueIndex('kb_files_content').on(table.orgId, table.sha256)]);

export const articleFiles = pgTable('kb_article_files', {
  articleId: uuid('article_id').notNull().references(() => articles.id, { onDelete: 'cascade' }),
  fileId: uuid('file_id').notNull().references(() => files.id, { onDelete: 'restrict' }),
  orgId: orgId(),
  /** The name shown on this article. */
  name: text('name').notNull(),
  /** False for a file that only appears inside the text. */
  attached: boolean('attached').notNull(),
  position: integer('position').notNull(),
}, (table) => [primaryKey({ columns: [table.articleId, table.fileId] }), index('kb_article_files_file').on(table.fileId)]);

export const feedback = pgTable('kb_feedback', {
  articleId: uuid('article_id').notNull().references(() => articles.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull(),
  orgId: orgId(),
  useful: boolean('useful').notNull(),
  /** Only an opinion given after the article's last change says that something is still wrong. Empty for one already dealt with. */
  votedAt: at('voted_at'),
}, (table) => [primaryKey({ columns: [table.articleId, table.userId] })]);
