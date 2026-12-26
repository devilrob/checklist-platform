/** What a module can offer beyond its API: background work, a daily task and an import from V7. */
import type { Letter } from '@platform/contracts';
import type { Db } from '@platform/db';
import type { SecretStore } from './secrets.js';
import { readSetting } from './settings.js';

export async function isModuleEnabled(db: Db, orgId: string, id: string): Promise<boolean> {
  return (await readSetting<boolean>(db, orgId, `module.${id}.enabled`)) ?? true;
}

export interface MailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

/** One email. Optional parts are for modules that mail in threads or with layout. */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  /** The same in parts, for the look every email has. Without it the words go as one text. */
  letter?: Letter;
  /** A layout of its own, in place of that look. */
  html?: string;
  cc?: string;
  bcc?: string;
  replyTo?: string;
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
  attachments?: MailAttachment[];
}

/** What the mail server did with each address. */
export interface MailResult {
  accepted: string[];
  rejected: string[];
}

export interface TaskContext {
  db: Db;
  orgId: string;
  secrets: SecretStore;
  /** False when the company has no mail settings; otherwise what the server did with each address (true where only a yes was needed). */
  sendMail(message: MailMessage): Promise<boolean | MailResult>;
  /** Hands work that takes minutes to its own queue, so scheduled tasks behind it are not held up. */
  queueLong?(moduleId: string, data: Record<string, unknown>): Promise<void>;
}

export interface EvidenceTable {
  columns: { label: string; share: number }[];
  rows: { text: string; tone?: 'warning' | 'bad' }[][];
}

/** What a source found, written for a report: never "ok" without data behind it. */
export interface Evidence {
  status: 'ok' | 'attention' | 'unverified';
  summary: string;
  /** One line per device or finding that needs attention. */
  lines: string[];
  /** Totals the report shows beside the summary (watched, online, down...), so a short list still says how many were read. */
  figures?: { label: string; value: number }[];
  /** The same devices or findings in columns, for the printed report. */
  table?: EvidenceTable;
  /** Devices the source has no sensor for, so nothing can be said of them. */
  noSensor?: string[];
  at: string;
}

/** Data a module lends to the daily checklist, taken by the server when the checklist is sent. */
export interface EvidenceSource {
  id: string;
  moduleId: string;
  capture(context: { db: Db; orgId: string; secrets: SecretStore }, requestedBy: string): Promise<Evidence>;
}

/** What a closet reads now. A reading that is old or missing is null: the person has to choose. */
export interface Environment {
  /** False when nothing could be read (not connected, no device for this closet). */
  available: boolean;
  summary: string;
  at: string;
  devices: string[];
  temperatureF: number | null;
  humidityPct: number | null;
  chargePct: number | null;
}

/** Readings a module lends to the closet inspections, taken by the server. */
export interface EnvironmentSource {
  moduleId: string;
  read(context: { db: Db; orgId: string; secrets: SecretStore }, closet: string, requestedBy: string): Promise<Environment>;
}

export interface ScheduledTask {
  moduleId: string;
  run(context: TaskContext): Promise<void>;
}

/** Work a module queues from a request. It is never retried: a repeat could send an email twice. */
export interface ModuleJob {
  moduleId: string;
  run(context: TaskContext, data: Record<string, unknown>, requestId: string): Promise<void>;
}

export interface ImportReport {
  applied: boolean;
  counts: Record<string, number>;
  notes: string[];
}

export interface ModuleImport {
  moduleId: string;
  /** `folder` is an extracted V7 backup or a copy of the V7 application folder, and is only read. Without `apply` nothing is written. */
  run(context: { db: Db; orgId: string; secrets: SecretStore; folder: string; apply: boolean; requestId?: string }): Promise<ImportReport>;
}
