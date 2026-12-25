import { organizations, sites } from '@platform/db';
import { sql } from 'drizzle-orm';
import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { SendStatus, UserStatus } from './pin.js';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const orgId = () => uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' });
const siteId = () => uuid('site_id').references(() => sites.id, { onDelete: 'set null' });

export const departments = pgTable('printer_departments', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  siteId: siteId(),
  name: text('name').notNull(),
}, (table) => [uniqueIndex('printer_departments_name').on(table.orgId, sql`lower(${table.name})`)]);

/** A person with a printer PIN. The PIN itself is in the secret store; here only its keyed hash. */
export const printerUsers = pgTable('printer_users', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  siteId: siteId(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  email: text('email').notNull(),
  departmentId: uuid('department_id').notNull().references(() => departments.id, { onDelete: 'restrict' }),
  domain: text('domain').notNull(),
  username: text('username').notNull(),
  pinHash: text('pin_hash').notNull(),
  status: text('status').$type<UserStatus>().notNull(),
  notes: text('notes').notNull().default(''),
  createdBy: text('created_by').notNull(),
  updatedBy: text('updated_by').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
  lastEmailedAt: at('last_emailed_at'),
  lastExportedAt: at('last_exported_at'),
  /** When the printers and the person got what is current, in whatever way; empty when it is still to be done. */
  loadedAt: at('loaded_at'),
  toldAt: at('told_at'),
  version: integer('version').notNull().default(1),
  /** Set by the V7 import; a record changed here afterwards is never overwritten by a repeated import. */
  v7Id: integer('v7_id'),
  importedVersion: integer('imported_version'),
  deletedAt: at('deleted_at'),
  deletedBy: text('deleted_by'),
}, (table) => [
  uniqueIndex('printer_users_email').on(table.orgId, sql`lower(${table.email})`).where(sql`${table.deletedAt} is null`),
  uniqueIndex('printer_users_username').on(table.orgId, table.domain, table.username).where(sql`${table.deletedAt} is null`),
  uniqueIndex('printer_users_pin').on(table.orgId, table.pinHash).where(sql`${table.deletedAt} is null`),
  uniqueIndex('printer_users_v7').on(table.orgId, table.v7Id),
]);

/** One email to one person; a bulk send is the rows that share a batch. */
export const sends = pgTable('printer_sends', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  batchId: uuid('batch_id').notNull(),
  userId: uuid('user_id').notNull().references(() => printerUsers.id, { onDelete: 'cascade' }),
  status: text('status').$type<SendStatus>().notNull(),
  error: text('error').notNull().default(''),
  requestedBy: text('requested_by').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
  startedAt: at('started_at'),
}, (table) => [
  // At most one email on its way to a person, however often it is asked for.
  uniqueIndex('printer_sends_pending').on(table.userId).where(sql`${table.status} in ('queued', 'sending')`),
  index('printer_sends_batch').on(table.orgId, table.batchId),
]);
