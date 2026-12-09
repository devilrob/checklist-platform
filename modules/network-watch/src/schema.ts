import { organizations } from '@platform/db';
import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { Assessment, Device, Power } from './model.js';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const orgId = () => uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' });

/** One check of the network: what was true at that moment. */
export const checks = pgTable('network_checks', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: orgId(),
  at: at('at').notNull().defaultNow(),
  /** The account that asked, or null for the scheduled check. */
  requestedBy: text('requested_by'),
  network: jsonb('network').$type<Assessment>().notNull(),
  power: jsonb('power').$type<Power>().notNull(),
}, (table) => [index('network_checks_when').on(table.orgId, table.at)]);

/** Every device LibreNMS listed last time, with why it is watched or not. */
export const inventory = pgTable('network_inventory', {
  orgId: orgId().primaryKey(),
  at: at('at').notNull().defaultNow(),
  devices: jsonb('devices').$type<Device[]>().notNull(),
});
