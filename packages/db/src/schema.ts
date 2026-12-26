import { sql } from 'drizzle-orm';
import { bigint, customType, bigserial, boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea' });

export const organizations = pgTable('organizations', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  locale: text('locale').$type<'en' | 'es'>().notNull().default('en'),
  timezone: text('timezone').notNull().default('UTC'),
  publicUrl: text('public_url').notNull().default(''),
  /** Moved to `organization_images`; kept one release so that going back to the previous version still shows it. */
  logo: bytes('logo'),
  logoType: text('logo_type'),
  logoUpdatedAt: at('logo_updated_at'),
  createdAt: at('created_at').notNull().defaultNow(),
});

export type ImageKind = 'logo' | 'logoDark' | 'icon' | 'iconDark';

/** The pictures of a company: its logo for light and for dark backgrounds, and the square icon of the browser tab. */
export const organizationImages = pgTable('organization_images', {
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<ImageKind>().notNull(),
  content: bytes('content').notNull(),
  type: text('type').$type<'image/png' | 'image/jpeg' | 'image/webp'>().notNull(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.orgId, table.kind] })]);

export const sites = pgTable('sites', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
});

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').$type<'admin' | 'operator' | 'viewer'>().notNull(),
  active: boolean('active').notNull().default(true),
  mustChangePassword: boolean('must_change_password').notNull().default(false),
  createdAt: at('created_at').notNull().defaultNow(),
  lastLoginAt: at('last_login_at'),
  /** Signs in through the company directory; the password stored here is never used. */
  directory: boolean('directory').notNull().default(false),
  /** When the second factor was switched on; the secret itself is in the secret store. */
  totpEnabledAt: at('totp_enabled_at'),
  /** The newest 30-second step already used, so a code works once. */
  totpLastStep: bigint('totp_last_step', { mode: 'number' }),
}, (table) => [uniqueIndex('users_email_unique').on(sql`lower(${table.email})`)]);

/** A set of permissions given to its members. A user's permissions are the union of their groups' (ADR 0018). */
export const groups = pgTable('groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  /** Administrators, Operators and Viewers: their permissions can change, they cannot be deleted. */
  system: boolean('system').notNull().default(false),
  /** For a system group, the role it stands for. */
  role: text('role').$type<'admin' | 'operator' | 'viewer'>(),
  /** Moved to `directory_links`; still written with the first link so that going back to the previous version keeps working. */
  directoryGroup: text('directory_group'),
  createdAt: at('created_at').notNull().defaultNow(),
}, (table) => [uniqueIndex('groups_name_unique').on(table.orgId, sql`lower(${table.name})`)]);

/** The members of a directory group belong to this group at each sign-in. A group can have several. */
export const directoryLinks = pgTable('directory_links', {
  groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
  dn: text('dn').notNull(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
}, (table) => [primaryKey({ columns: [table.groupId, table.dn] }), index('directory_links_org').on(table.orgId)]);

export const groupMembers = pgTable('group_members', {
  groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
}, (table) => [primaryKey({ columns: [table.groupId, table.userId] }), index('group_members_user').on(table.userId)]);

export const groupPermissions = pgTable('group_permissions', {
  groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
  permission: text('permission').notNull(),
}, (table) => [primaryKey({ columns: [table.groupId, table.permission] })]);

export const sessions = pgTable('sessions', {
  /** What the list of open sessions shows and revokes by; the token hash stays inside. */
  id: uuid('id').notNull().defaultRandom().unique(),
  createdAt: at('created_at').notNull().defaultNow(),
  ipHash: text('ip_hash'),
  userAgent: text('user_agent'),
  tokenHash: text('token_hash').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  csrfToken: text('csrf_token').notNull(),
  lastSeenAt: at('last_seen_at').notNull().defaultNow(),
  expiresAt: at('expires_at').notNull(),
}, (table) => [index('sessions_user').on(table.userId)]);

export const loginAttempts = pgTable('login_attempts', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  key: text('key').notNull(),
  at: at('at').notNull().defaultNow(),
}, (table) => [index('login_attempts_key').on(table.key, table.at)]);

export const auditEvents = pgTable('audit_events', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  actor: text('actor').notNull(),
  action: text('action').notNull(),
  target: text('target').notNull().default(''),
  detail: jsonb('detail').$type<Record<string, unknown>>().notNull().default({}),
  requestId: text('request_id').notNull(),
  ipHash: text('ip_hash'),
  ipNetwork: text('ip_network'),
  at: at('at').notNull().defaultNow(),
}, (table) => [index('audit_org').on(table.orgId, table.id)]);

export const settings = pgTable('settings', {
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  value: jsonb('value').notNull(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.orgId, table.key] })]);

/** Something that needs attention. One per company and key: it is reopened, not duplicated, when it comes back. */
export const alerts = pgTable('alerts', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  severity: text('severity').$type<'info' | 'warning' | 'critical'>().notNull(),
  module: text('module').notNull().default('platform'),
  title: text('title').notNull(),
  /** What to do about it. */
  action: text('action').notNull().default(''),
  /** Facts, with anything secret-looking already removed. */
  detail: jsonb('detail').$type<Record<string, unknown>>().notNull().default({}),
  status: text('status').$type<'active' | 'acknowledged' | 'resolved'>().notNull().default('active'),
  count: integer('count').notNull().default(1),
  firstAt: at('first_at').notNull().defaultNow(),
  lastAt: at('last_at').notNull().defaultNow(),
  acknowledgedBy: text('acknowledged_by'),
  acknowledgedAt: at('acknowledged_at'),
  resolvedBy: text('resolved_by'),
  resolvedAt: at('resolved_at'),
  notifiedAt: at('notified_at'),
}, (table) => [uniqueIndex('alerts_key_unique').on(table.orgId, table.key), index('alerts_status').on(table.orgId, table.status)]);

/** One row per update the updater service carried out, with what it did step by step. Installation-wide. */
export const updateHistory = pgTable('update_history', {
  id: text('id').primaryKey(),
  requestedBy: text('requested_by').notNull(),
  fromVersion: text('from_version'),
  toVersion: text('to_version'),
  state: text('state').$type<'running' | 'done' | 'failed'>().notNull(),
  startedAt: at('started_at').notNull(),
  finishedAt: at('finished_at'),
  steps: jsonb('steps').$type<string[]>().notNull().default([]),
  error: text('error'),
}, (table) => [index('update_history_started').on(table.startedAt)]);

/** Settings of the whole installation, such as when backups run; the per-company ones are in `settings`. */
export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: at('updated_at').notNull().defaultNow(),
});

export const secrets = pgTable('secrets', {
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  ciphertext: text('ciphertext').notNull(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.orgId, table.key] })]);

/** Last sign of life of each background process. */
export const heartbeats = pgTable('heartbeats', {
  name: text('name').primaryKey(),
  at: at('at').notNull().defaultNow(),
});
