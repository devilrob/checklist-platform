/** Incidents, templates and the rules for accepting them, shared by the server and the screens. */
import { z } from 'zod';

export const TYPES = ['outage', 'maintenance', 'general', 'dlp'] as const;
export type IncidentType = (typeof TYPES)[number];

/** Types that have a live page and updates. The others are one message. */
export const LIVE_TYPES: readonly IncidentType[] = ['outage', 'maintenance'];
export const isLive = (type: IncidentType) => LIVE_TYPES.includes(type);

/** Whether it goes to the usual recipients. An alert names a person, so whoever writes it says who reads it. */
export const toEveryone = (type: IncidentType) => type !== 'dlp';

export const STATUSES: Record<IncidentType, readonly string[]> = {
  outage: ['investigating', 'identified', 'monitoring', 'resolved', 'closed'],
  maintenance: ['scheduled', 'in_progress', 'delayed', 'completed', 'cancelled'],
  general: ['sent'],
  dlp: ['sent'],
};
export const INITIAL_STATUS: Record<IncidentType, string> = { outage: 'investigating', maintenance: 'scheduled', general: 'sent', dlp: 'sent' };
/** Once here, only an explicit reopen changes it again. */
export const FINISHED: Record<IncidentType, readonly string[]> = { outage: ['resolved', 'closed'], maintenance: ['completed', 'cancelled'], general: ['sent'], dlp: ['sent'] };
export const ENGLISH_STATUS: Record<string, string> = {
  investigating: 'Investigating', identified: 'Identified', monitoring: 'Monitoring', resolved: 'Resolved', closed: 'Closed',
  scheduled: 'Scheduled', in_progress: 'In progress', delayed: 'Delayed', completed: 'Completed', cancelled: 'Cancelled', sent: 'Sent',
};

export type StatusRefusal = 'invalid_status' | 'must_resolve_first' | 'reopen_required';
/** What stops a change of status: an unknown value, closing what is not resolved, or touching what is finished without saying so. */
export function statusRefusal(type: IncidentType, from: string, to: string, reopen: boolean): StatusRefusal | null {
  if (!STATUSES[type].includes(to)) return 'invalid_status';
  if (from === to) return null;
  if (type === 'outage' && to === 'closed') return from === 'resolved' ? null : 'must_resolve_first';
  if (FINISHED[type].includes(from) && !reopen) return 'reopen_required';
  return null;
}

export type FieldKind = 'text' | 'long' | 'when' | 'email' | 'html';
export interface FieldSpec {
  key: string;
  kind: FieldKind;
  required: boolean;
  max: number;
}
/** What each kind of notice carries. The keys are also the variables a template can use. */
export const SPECS: Record<IncidentType, FieldSpec[]> = {
  outage: [
    { key: 'services', kind: 'text', required: true, max: 200 },
    { key: 'users', kind: 'text', required: false, max: 200 },
    { key: 'priority', kind: 'text', required: false, max: 40 },
    { key: 'started_at', kind: 'when', required: false, max: 40 },
    { key: 'description', kind: 'long', required: true, max: 8000 },
    { key: 'workaround', kind: 'long', required: false, max: 4000 },
  ],
  maintenance: [
    { key: 'services', kind: 'text', required: true, max: 200 },
    { key: 'users', kind: 'text', required: false, max: 200 },
    { key: 'starts_at', kind: 'when', required: true, max: 40 },
    { key: 'ends_at', kind: 'when', required: true, max: 40 },
    { key: 'description', kind: 'long', required: true, max: 8000 },
  ],
  general: [
    { key: 'title', kind: 'text', required: true, max: 200 },
    { key: 'body', kind: 'long', required: true, max: 8000 },
  ],
  dlp: [
    { key: 'sender_email', kind: 'email', required: true, max: 200 },
    { key: 'email_subject', kind: 'text', required: true, max: 300 },
    { key: 'detected_data', kind: 'text', required: false, max: 300 },
    { key: 'secure_method', kind: 'text', required: false, max: 100 },
    { key: 'details', kind: 'html', required: false, max: 8000 },
  ],
};

/** Filled in by the system, never typed. */
export const SYSTEM_VARIABLES = ['number', 'status', 'status_link', 'view_live_status', 'latest_update', 'timeline', 'maintenance_window', 'service_desk_contact', 'organization'] as const;
export const variablesOf = (type: IncidentType): string[] => [...SPECS[type].map((spec) => spec.key), ...SYSTEM_VARIABLES];
/** A template that lacks one of these cannot say what the notice is about. */
export const CONTENT_VARIABLES: Record<IncidentType, string[]> = { outage: ['description'], maintenance: ['description'], general: ['body'], dlp: ['sender_email', 'email_subject'] };

export const templateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  type: z.enum(TYPES),
  subject: z.string().trim().min(1).max(300),
  html: z.string().min(1).max(200_000),
});
export type TemplateInput = z.infer<typeof templateSchema>;
export interface Template extends TemplateInput {
  id: string;
  isDefault: boolean;
  version: number;
  updatedAt: string;
}

const addresses = z.array(z.email()).max(50);
export const incidentSchema = z.object({
  /** Chosen by the screen, so that sending again after a lost answer finds the same record. */
  id: z.uuid(),
  type: z.enum(TYPES),
  /** Empty: the server assigns one. */
  number: z.string().trim().max(60).optional(),
  templateId: z.uuid().optional(),
  fields: z.record(z.string(), z.string().max(20_000)),
  to: addresses.optional(),
  cc: addresses.optional(),
  bcc: addresses.optional(),
  /** Wall-clock time of the company, or a full date with its offset. Empty: send now. */
  sendAt: z.string().max(40).optional(),
});
export type IncidentInput = z.infer<typeof incidentSchema>;

export const previewSchema = incidentSchema.omit({ id: true, sendAt: true }).extend({ status: z.string().max(40).optional(), draft: z.object({ subject: z.string().max(300), html: z.string().max(200_000) }).optional(),
  /** Draws the email of an update that says this, instead of the first notice. */
  news: z.string().max(4000).optional(),
});
export type PreviewInput = z.infer<typeof previewSchema>;

export const updateSchema = z.object({
  text: z.string().trim().min(1).max(4000),
  visibility: z.enum(['public', 'internal']),
  status: z.string().max(40).optional(),
  reopen: z.boolean().optional(),
  /** A public update is also mailed unless the sender says otherwise. */
  email: z.boolean().optional(),
});
export type UpdateInput = z.infer<typeof updateSchema>;

export const settingsSchema = z.object({
  to: addresses,
  cc: addresses,
  bcc: addresses,
  replyTo: z.email().or(z.literal('')),
  /** Where the live-status links point. Required to send outages and maintenances. */
  publicBaseUrl: z.url({ protocol: /^https?$/ }).or(z.literal('')),
  serviceDeskContact: z.string().max(1000),
  retentionMonths: z.number().int().min(6).max(120),
});
export type Settings = z.infer<typeof settingsSchema>;
export const SETTINGS_KEY = 'notifications.settings';
export const DEFAULT_SETTINGS: Settings = { to: [], cc: [], bcc: [], replyTo: '', publicBaseUrl: '', serviceDeskContact: '', retentionMonths: 36 };

export const PAGE_SIZE = 25;

export type EmailKind = 'initial' | 'update' | 'resend' | 'test';
/** `cancelled`: it was scheduled, and its notice was archived before it left. */
export type EmailStatus = 'pending' | 'sending' | 'sent' | 'failed' | 'not_configured' | 'cancelled';
export interface MailState { status: EmailStatus }

/** An open outage without a word for this long asks for an update. */
export const QUIET_HOURS = 24;
/** How many days a finished notice whose email failed stays under Now. */
export const MAIL_PROBLEM_DAYS = 14;
export type Attention = 'mail_failed' | 'mail_off' | 'mail_stuck' | 'mail_rejected' | 'should_start' | 'should_end' | 'quiet';

export interface EmailRow {
  id: string;
  kind: EmailKind;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  status: EmailStatus;
  error: string | null;
  rejected: string[];
  dueAt: string;
  sentAt: string | null;
  createdBy: string;
}
export interface UpdateRow {
  id: string;
  kind: 'initial' | 'progress' | 'status' | 'internal';
  visibility: 'public' | 'internal';
  text: string;
  status: string | null;
  author: string;
  at: string;
  emailId: string | null;
}
export interface IncidentRow {
  id: string;
  number: string;
  type: IncidentType;
  status: string;
  title: string;
  at: string;
  createdByName: string;
  archived: boolean;
  imported: boolean;
  email: EmailStatus | null;
  scheduledFor: string | null;
}
/** A notice somebody is waiting on: open, not gone out yet, or with an email that failed. */
export interface NowRow extends IncidentRow {
  open: boolean;
  attention: Attention[];
  /** The last thing said to everyone. */
  lastNews: string;
}
export interface IncidentList {
  items: NowRow[];
  total: number;
  page: number;
  pageSize: number;
}
export interface IncidentDetail extends NowRow {
  fields: Record<string, string>;
  to: string[];
  cc: string[];
  bcc: string[];
  templateName: string;
  updates: UpdateRow[];
  emails: EmailRow[];
  link: string | null;
  linkRevoked: boolean;
  archiveReason: string | null;
  /** Who did what to this notification and when, newest first. */
  audit: { action: string; actor: string; at: string; detail: Record<string, unknown> }[];
}

/** What the public page may show: no recipients, no internal notes, no author. */
export interface PublicIncident {
  organization: string;
  /** The company's clock, which its times are shown in. */
  zone: string;
  number: string;
  type: IncidentType;
  status: string;
  title: string;
  fields: Record<string, string>;
  updates: { text: string; at: string; status: string | null }[];
  updatedAt: string;
}
export const PUBLIC_FIELDS = ['services', 'users', 'priority', 'started_at', 'starts_at', 'ends_at', 'description', 'workaround'] as const;
