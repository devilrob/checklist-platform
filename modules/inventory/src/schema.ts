import { organizations } from '@platform/db';
import { index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { SnapshotInfo, SourceKey, SourceRecord } from './model.js';

/** One upload of one system's export. The newest of each source is what the inventory uses. */
export const snapshots = pgTable('inventory_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  source: text('source').$type<SourceKey>().notNull(),
  fileName: text('file_name').notNull(),
  uploadedBy: text('uploaded_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  rowsRead: integer('rows_read').notNull(),
  kept: integer('kept').notNull(),
  dropped: integer('dropped').notNull(),
  repeated: integer('repeated').notNull(),
  warnings: jsonb('warnings').$type<SnapshotInfo['warnings']>().notNull(),
  records: jsonb('records').$type<SourceRecord[]>().notNull(),
}, (table) => [index('inventory_snapshots_current').on(table.orgId, table.source, table.createdAt)]);
