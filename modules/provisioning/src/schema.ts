import { organizations } from '@platform/db';
import { sql } from 'drizzle-orm';
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { GroupOutcome, NormalizedPlan, RequestStatus, TaskStatus, CloudKind } from './model.js';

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
  status: text('status').$type<TaskStatus>().notNull(),
  attempts: integer('attempts').notNull().default(0),
  error: text('error'),
  /** Not tried again before this time. */
  nextAt: at('next_at').notNull().defaultNow(),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (table) => [
  uniqueIndex('provisioning_tasks_once').on(table.requestId, table.graphId),
  index('provisioning_tasks_due').on(table.orgId, table.status, table.nextAt),
]);
