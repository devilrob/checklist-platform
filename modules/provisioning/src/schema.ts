import { organizations } from '@platform/db';
import type { MailboxRead, MailboxRight } from '@platform/directory';
import { sql } from 'drizzle-orm';
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { Source } from './membership.js';
import type { ChangeStatus, CloudKind, GroupOutcome, NormalizedPlan, RequestStatus, ReviewSnapshot, TaskStatus } from './model.js';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const orgId = () => uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' });

export const requests = pgTable('provisioning_requests', {
  /** Chosen by the screen, so that sending again after a lost answer finds this record. */
  id: uuid('id').primaryKey(),
  orgId: orgId(),
  status: text('status').$type<RequestStatus>().notNull(),
  sam: text('sam').notNull(),
  upn: text('upn').notNull(),
  displayName: text('display_name').notNull(),
  dn: text('dn').notNull().default(''),
  /** True when nothing was changed in any directory. */
  simulated: boolean('simulated').notNull(),
  actor: text('actor').notNull(),
  templateSam: text('template_sam'),
  plan: jsonb('plan').$type<NormalizedPlan>().notNull(),
  planVersion: text('plan_version').notNull(),
  /** What the person typed, so a repeat with the same id but other content is refused. */
  requestHash: text('request_hash').notNull(),
  groups: jsonb('groups').$type<GroupOutcome>().notNull(),
  message: text('message'),
  imported: boolean('imported').notNull().default(false),
  /** When somebody said that what went wrong is taken care of, and who. */
  settledAt: at('settled_at'),
  settledBy: text('settled_by'),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (table) => [
  // One real account per username; a simulation or a failed attempt never blocks it.
  uniqueIndex('provisioning_requests_live_sam').on(table.orgId, sql`lower(${table.sam})`).where(sql`${table.simulated} = false and ${table.status} <> 'failed'`),
  index('provisioning_requests_recent').on(table.orgId, table.createdAt),
]);

export const tasks = pgTable('provisioning_tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  requestId: uuid('request_id').notNull().references(() => requests.id, { onDelete: 'cascade' }),
  graphId: text('graph_id').notNull(),
  name: text('name').notNull(),
  kind: text('kind').$type<CloudKind>().notNull(),
  /** The permission, for a shared mailbox; empty for a group. */
  permission: text('permission').$type<MailboxRight | ''>().notNull().default(''),
  status: text('status').$type<TaskStatus>().notNull(),
  attempts: integer('attempts').notNull().default(0),
  error: text('error'),
  /** Not tried again before this time. */
  nextAt: at('next_at').notNull().defaultNow(),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (table) => [
  uniqueIndex('provisioning_tasks_once').on(table.requestId, table.graphId, table.permission),
  index('provisioning_tasks_due').on(table.orgId, table.status, table.nextAt),
]);

/** What was last read about a person: shown at once, with the time it was read, until someone asks for a fresh read. */
export const reviews = pgTable('provisioning_reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  /** The username or address as typed, lower case. */
  key: text('key').notNull(),
  snapshot: jsonb('snapshot').$type<ReviewSnapshot>().notNull(),
  readAt: at('read_at').notNull().defaultNow(),
}, (table) => [uniqueIndex('provisioning_reviews_key').on(table.orgId, table.key)]);

/** Every manual change to a person's groups, kept for as long as requests are. */
export const changes = pgTable('provisioning_changes', {
  /** Chosen by the screen, so a repeated click finds the same change. */
  id: uuid('id').primaryKey(),
  orgId: orgId(),
  requestHash: text('request_hash').notNull(),
  actor: text('actor').notNull(),
  identity: text('identity').notNull(),
  source: text('source').$type<Source>().notNull(),
  action: text('action').$type<'add' | 'remove'>().notNull(),
  resourceId: text('resource_id').notNull(),
  resourceName: text('resource_name').notNull(),
  reason: text('reason').notNull(),
  status: text('status').$type<ChangeStatus>().notNull(),
  message: text('message'),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (table) => [index('provisioning_changes_recent').on(table.orgId, table.createdAt)]);

/** The shared mailboxes and who may use them, as last read from Exchange: reading them live would take minutes. */
export const mailboxCache = pgTable('provisioning_mailbox_cache', {
  orgId: orgId().primaryKey(),
  /** The Exchange organization the data belongs to: another one's is never shown. */
  source: text('source').notNull(),
  status: text('status').$type<'syncing' | 'ready' | 'failed'>().notNull(),
  startedAt: at('started_at').notNull().defaultNow(),
  /** When the data below was read; null until a read has worked once. */
  syncedAt: at('synced_at'),
  error: text('error'),
  data: jsonb('data').$type<MailboxRead>(),
});
