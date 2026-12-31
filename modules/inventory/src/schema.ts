import { organizations } from '@platform/db';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { type AnyPgColumn, boolean, check, customType, date, index, integer, jsonb, pgTable, primaryKey, real, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { Bucket, Status } from './lifecycle.js';
import type { NoteStatus, SnapshotInfo, SourceKey, SourceRecord } from './model.js';
import type { ListName } from './known.js';
import type { PaperKind } from './papers.js';
import type { Category, Change, DeviceAction, DeviceInput } from './register.js';
import type { DeviceState } from './states.js';
import type { Technical, TechnicalSource } from './technical.js';
import type { Definition, FieldInput } from './templates.js';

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

/** One finished Greenbone report, kept for the hosts it looked at: only a host it lists can show a finding gone. */
export const scanReports = pgTable('inventory_scan_reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  externalId: text('external_id').notNull(),
  taskId: text('task_id').notNull(),
  taskName: text('task_name').notNull(),
  scanStart: timestamp('scan_start', { withTimezone: true, mode: 'date' }),
  scanEnd: timestamp('scan_end', { withTimezone: true, mode: 'date' }).notNull(),
  fileName: text('file_name').notNull(),
  uploadedBy: text('uploaded_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  hosts: jsonb('hosts').$type<{ ip: string; hostname: string; key: string }[]>().notNull(),
  hostsComplete: boolean('hosts_complete').notNull(),
  resultCount: integer('result_count').notNull(),
  outcome: jsonb('outcome').$type<Record<string, number>>().notNull(),
  /** Results by severity as the report gave them; "log" is information only. */
  severity: jsonb('severity').$type<Record<string, number>>().notNull().default({}),
}, (table) => [uniqueIndex('inventory_scan_reports_task_end').on(table.orgId, table.taskId, table.scanEnd)]);

export interface Risk {
  status: 'pending' | 'approved';
  requestedBy: string;
  justification: string;
  controls: string;
  expiresAt: string;
  approvedBy?: string;
  approvedAt?: string;
}

/** A weakness on a service of a device, followed from report to report until it is fixed or accepted. */
export const findings = pgTable('inventory_findings', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  stableKey: text('stable_key').notNull(),
  assetKey: text('asset_key').notNull(),
  hostname: text('hostname').notNull(),
  ip: text('ip').notNull(),
  oid: text('oid').notNull(),
  title: text('title').notNull(),
  port: text('port').notNull(),
  protocol: text('protocol').notNull(),
  severity: real('severity').notNull(),
  bucket: text('bucket').$type<Bucket>().notNull(),
  cves: jsonb('cves').$type<string[]>().notNull(),
  summary: text('summary').notNull(),
  solution: text('solution').notNull(),
  taskId: text('task_id').notNull(),
  firstSeen: timestamp('first_seen', { withTimezone: true, mode: 'date' }).notNull(),
  lastSeen: timestamp('last_seen', { withTimezone: true, mode: 'date' }).notNull(),
  /** The date of the newest report that judged this finding, either way. */
  lastReportAt: timestamp('last_report_at', { withTimezone: true, mode: 'date' }).notNull(),
  clockStart: timestamp('clock_start', { withTimezone: true, mode: 'date' }).notNull(),
  status: text('status').$type<Status>().notNull(),
  absenceStreak: integer('absence_streak').notNull().default(0),
  assigneeId: uuid('assignee_id'),
  assigneeName: text('assignee_name'),
  risk: jsonb('risk').$type<Risk | null>(),
  evidence: jsonb('evidence').$type<{ details: string; ticket: string; by: string; at: string }[]>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('inventory_findings_key').on(table.orgId, table.stableKey),
  index('inventory_findings_status').on(table.orgId, table.status),
]);

/** Every change to a finding, who or what made it and why. */
export const findingEvents = pgTable('inventory_finding_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  findingId: uuid('finding_id').notNull().references(() => findings.id, { onDelete: 'cascade' }),
  at: timestamp('at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  actor: text('actor').notNull(),
  rule: text('rule').notNull(),
  fromStatus: text('from_status'),
  toStatus: text('to_status').notNull(),
  reportId: text('report_id'),
  detail: jsonb('detail').$type<Record<string, unknown>>().notNull().default({}),
  key: text('key').notNull(),
}, (table) => [uniqueIndex('inventory_finding_events_key').on(table.orgId, table.key), index('inventory_finding_events_finding').on(table.findingId, table.at)]);

const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea' });

/** A generated record of a finding, kept as it was made. A new version is made only when what it says changes. */
export const documents = pgTable('inventory_documents', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  findingId: uuid('finding_id').notNull().references(() => findings.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<'remediation' | 'risk'>().notNull(),
  version: integer('version').notNull(),
  contentHash: text('content_hash').notNull(),
  fileName: text('file_name').notNull(),
  sha256: text('sha256').notNull(),
  content: bytes('content').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (table) => [uniqueIndex('inventory_documents_version').on(table.findingId, table.kind, table.version)]);

/** Why a device is missing something. The key is the device and that set of gaps. */
export const notes = pgTable('inventory_notes', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  noteKey: text('note_key').notNull(),
  assetKey: text('asset_key').notNull(),
  device: text('device').notNull(),
  problem: text('problem').notNull(),
  status: text('status').$type<NoteStatus>().notNull(),
  note: text('note').notNull(),
  updatedBy: text('updated_by').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
}, (table) => [uniqueIndex('inventory_notes_key').on(table.orgId, table.noteKey)]);

/** What a note said before each change. */
export const noteRevisions = pgTable('inventory_note_revisions', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  noteKey: text('note_key').notNull(),
  revision: integer('revision').notNull(),
  status: text('status').$type<NoteStatus>().notNull(),
  note: text('note').notNull(),
  updatedBy: text('updated_by').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  supersededAt: timestamp('superseded_at', { withTimezone: true, mode: 'date' }).notNull(),
}, (table) => [uniqueIndex('inventory_note_revisions_key').on(table.orgId, table.noteKey, table.revision)]);

/** How much of the inventory had a valid scan each time the coverage was judged: the trend is read from these, never recomputed from today's data. */
export const coverageSnapshots = pgTable('inventory_coverage_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  at: timestamp('at', { withTimezone: true, mode: 'date' }).notNull(),
  /** The report that caused it, so the same report never writes two. */
  reportId: uuid('report_id'),
  /** Devices and devices with a valid scan, overall and by kind of device. */
  total: integer('total').notNull(),
  covered: integer('covered').notNull(),
  byScope: jsonb('by_scope').$type<Record<string, { total: number; covered: number }>>().notNull(),
  /** The devices without a valid scan at that moment and how, so the ones that keep coming back can be found. */
  uncovered: jsonb('uncovered').$type<{ key: string; name: string; category: string }[]>().notNull().default([]),
  /** How healthy the newest report of each kind of device was at that moment. */
  health: jsonb('health').$type<Record<string, string>>().notNull().default({}),
}, (table) => [uniqueIndex('inventory_coverage_snapshots_report').on(table.orgId, table.reportId), index('inventory_coverage_snapshots_at').on(table.orgId, table.at)]);

/** One report asked for: who, when, from which uploads, the workbook as it was, and what happened to the email. */
export const reportRuns = pgTable('inventory_report_runs', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  requestedBy: text('requested_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true, mode: 'date' }),
  status: text('status').$type<'queued' | 'ok' | 'failed'>().notNull(),
  fileName: text('file_name').notNull().default(''),
  /** The workbook exactly as it was generated, so it can be downloaded again. */
  content: bytes('content'),
  devices: integer('devices').notNull().default(0),
  findings: integer('findings').notNull().default(0),
  uploads: jsonb('uploads').$type<{ source: string; fileName: string; at: string; uploadedBy: string }[]>().notNull().default([]),
  error: text('error').notNull().default(''),
  durationMs: integer('duration_ms').notNull().default(0),
  /** none: not asked to send; sent, failed, or skipped (with the reason). */
  mail: jsonb('mail').$type<{ state: 'none' | 'sent' | 'failed' | 'skipped'; at: string; to: string[]; reason: string }>().notNull().default({ state: 'none', at: '', to: [], reason: '' }),
}, (table) => [index('inventory_report_runs_org').on(table.orgId, table.createdAt)]);

/** A note about a device the scanner did not cover, or about a whole kind of device. Keyed by what it is about. */
export const coverageNotes = pgTable('inventory_coverage_notes', {
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  note: text('note').notNull(),
  updatedBy: text('updated_by').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (table) => [uniqueIndex('inventory_coverage_notes_key').on(table.orgId, table.key)]);

/** What a kind of device must be in, carry and comply with. */
export const templates = pgTable('inventory_templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  icon: text('icon').$type<Definition['icon']>().notNull(),
  kind: text('kind').$type<Definition['kind']>().notNull(),
  inReport: boolean('in_report').notNull(),
  systems: jsonb('systems').$type<Definition['systems']>().notNull(),
  otherSystems: jsonb('other_systems').$type<Definition['otherSystems']>(),
  mdrEither: boolean('mdr_either').notNull(),
  whenKnown: boolean('when_known').notNull(),
  fields: jsonb('fields').$type<Definition['fields']>().notNull(),
  tools: jsonb('tools').$type<Definition['tools']>().notNull(),
  norms: jsonb('norms').$type<Definition['norms']>().notNull(),
  /** A change that waits for another person's yes. */
  pending: jsonb('pending').$type<{ by: string; at: string; definition: Definition } | null>(),
  archived: boolean('archived').notNull().default(false),
  version: integer('version').notNull().default(1),
  updatedBy: text('updated_by').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (table) => [uniqueIndex('inventory_templates_name').on(table.orgId, sql`lower(${table.name})`)]);

/** A datum a company made for its devices. */
export const deviceFields = pgTable('inventory_fields', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  type: text('type').$type<FieldInput['type']>().notNull(),
  options: jsonb('options').$type<string[]>().notNull(),
  personal: boolean('personal').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (table) => [uniqueIndex('inventory_fields_name').on(table.orgId, sql`lower(${table.name})`)]);

/** Who may have a device. The history of one names its person by id, so that a person can be erased without breaking it. */
export const people = pgTable('inventory_people', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  email: text('email').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (table) => [uniqueIndex('inventory_people_who').on(table.orgId, sql`lower(${table.name})`, sql`lower(${table.email})`)]);

/** Places, makers, models… already written once, offered to whoever writes the next. */
export const listValues = pgTable('inventory_values', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  list: text('list').$type<ListName>().notNull(),
  value: text('value').notNull(),
}, (table) => [uniqueIndex('inventory_values_value').on(table.orgId, table.list, sql`lower(${table.value})`)]);

/**
 * A device registered here. One that leaves the company changes its state; one registered by mistake goes to the trash.
 * It is deleted for good only when the company says how long to keep it after either. */
export const devices = pgTable('inventory_devices', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  /** The normalized name: what the systems, the findings and the notes know it by. Of several with one name, only one has it whole: `names.ts`. */
  key: text('key').notNull(),
  name: text('name').notNull(),
  templateId: uuid('template_id').notNull().references(() => templates.id),
  tag: text('tag').notNull(),
  serial: text('serial').notNull(),
  maker: text('maker').notNull(),
  model: text('model').notNull(),
  state: text('state').$type<DeviceState>().notNull(),
  place: text('place').notNull(),
  owner: text('owner').notNull(),
  category: text('category').$type<Category>().notNull(),
  personId: uuid('person_id').references(() => people.id, { onDelete: 'set null' }),
  /** The device it is connected to, as a monitor to its laptop. One at a time. */
  partOf: uuid('part_of').references((): AnyPgColumn => devices.id, { onDelete: 'set null' }),
  /** The devices it needs to work. Empty: none; null: nobody has said. One deleted since is passed over. */
  dependsOn: jsonb('depends_on').$type<string[]>(),
  /** The rest of its data, by name of the datum or id of the company's own. */
  values: jsonb('values').$type<Record<string, string>>().notNull().default({}),
  boughtOn: date('bought_on'),
  warrantyYears: integer('warranty_years'),
  noticeDays: integer('notice_days').$type<DeviceInput['noticeDays']>(),
  ips: jsonb('ips').$type<string[]>().notNull(),
  note: text('note').notNull(),
  /** Goes up with each save, so one made over someone else's change is refused. */
  version: integer('version').notNull().default(1),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  updatedBy: text('updated_by').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  /** In the trash since, by whom and why. It is in no list and its name is free; its Tag Ref is still its own. */
  deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
  deletedBy: text('deleted_by'),
  deletedNote: text('deleted_note'),
}, (table) => [
  uniqueIndex('inventory_devices_key').on(table.orgId, table.key).where(sql`${table.deletedAt} is null`),
  index('inventory_devices_template').on(table.templateId),
  uniqueIndex('inventory_devices_tag').on(table.orgId, sql`lower(${table.tag})`).where(sql`${table.tag} <> ''`),
  check('inventory_devices_trash', sql`${table.deletedAt} is null or (coalesce(${table.deletedBy}, '') <> '' and coalesce(${table.deletedNote}, '') <> '')`),
]);

/** The devices of a company that are not in the trash. What reads `devices` starts here, unless it says why not. */
export const live = (orgId: string) => and(eq(devices.orgId, orgId), isNull(devices.deletedAt));

/** What a person answered of another name: that it is this device too, and then what is known under it is this device's, or that it is another one, and it is not asked again. */
export const deviceNames = pgTable('inventory_device_names', {
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  deviceId: uuid('device_id').notNull().references(() => devices.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  name: text('name').notNull(),
  same: boolean('same').notNull(),
  by: text('by').notNull(),
  at: timestamp('at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.deviceId, table.key] }), uniqueIndex('inventory_device_names_same').on(table.orgId, table.key).where(sql`${table.same}`)]);

/** Every change to a registered device. Only added to, except that erasing a person takes the personal data out of it. */
export const deviceEvents = pgTable('inventory_device_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  deviceId: uuid('device_id').notNull().references(() => devices.id, { onDelete: 'cascade' }),
  at: timestamp('at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  actor: text('actor').notNull(),
  action: text('action').$type<DeviceAction>().notNull(),
  changes: jsonb('changes').$type<Change[]>().notNull(),
  requestId: text('request_id').notNull(),
}, (table) => [index('inventory_device_events_device').on(table.deviceId, table.at), index('inventory_device_events_request').on(table.orgId, table.requestId)]);

/** A file attached to a device. The same content is kept once in each company. */
export const deviceFiles = pgTable('inventory_files', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  sha256: text('sha256').notNull(),
  size: integer('size').notNull(),
  content: bytes('content').notNull(),
  uploadedBy: text('uploaded_by').notNull(),
  uploadedAt: timestamp('uploaded_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (table) => [uniqueIndex('inventory_files_content').on(table.orgId, table.sha256)]);

/** What goes with a device: its documents, where its credentials are kept, and the proof that it was sent for disposal. An address or a file, never both. */
export const devicePapers = pgTable('inventory_papers', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  deviceId: uuid('device_id').notNull().references(() => devices.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<PaperKind>().notNull(),
  name: text('name').notNull().default(''),
  url: text('url'),
  fileId: uuid('file_id').references(() => deviceFiles.id, { onDelete: 'restrict' }),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
}, (table) => [index('inventory_papers_device').on(table.deviceId, table.kind), index('inventory_papers_file').on(table.fileId), check('inventory_papers_one', sql`(${table.url} is null) <> (${table.fileId} is null)`)]);

/** What ManageEngine and Intune said of a device when asked about it alone. One answer each, replaced by the next good one. */
export const deviceFacts = pgTable('inventory_device_facts', {
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  deviceId: uuid('device_id').notNull().references(() => devices.id, { onDelete: 'cascade' }),
  source: text('source').$type<TechnicalSource>().notNull(),
  /** The number that system knows it by: when it changes, what was kept is of another machine. */
  ref: text('ref').notNull(),
  data: jsonb('data').$type<Technical>().notNull(),
  readAt: timestamp('read_at', { withTimezone: true, mode: 'date' }),
  triedAt: timestamp('tried_at', { withTimezone: true, mode: 'date' }).notNull(),
}, (table) => [primaryKey({ columns: [table.deviceId, table.source] }), index('inventory_device_facts_org').on(table.orgId)]);

/** That someone went over the register, and what it held. Only added to: it is the proof an auditor asks for. */
export const reviews = pgTable('inventory_reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  at: timestamp('at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  by: text('by').notNull(),
  inService: integer('in_service').notNull(),
  needs: integer('needs').notNull(),
  out: integer('out').notNull(),
  note: text('note').notNull(),
}, (table) => [index('inventory_reviews_org').on(table.orgId, table.at)]);
