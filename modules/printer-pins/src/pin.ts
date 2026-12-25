/** Shapes and rules shared by the server, the interface and the V7 import. */
import { z } from 'zod';

export const STATUSES = ['active', 'inactive'] as const;
export type UserStatus = (typeof STATUSES)[number];
export type SendStatus = 'queued' | 'sending' | 'sent' | 'failed' | 'skipped';
export const PAGE_SIZE = 25;
/** How many people one list of Now shows; the rest are counted. */
export const NOW_LIMIT = 2000;
/** What is left to do for a person: the printers do not know the PIN, or the person does not. */
export const PENDING = ['printers', 'person'] as const;
export type Pending = (typeof PENDING)[number];
export const MASKED_PIN = '••••';
/** The name HP expects inside the ZIP. */
export const CSV_NAME = 'PinUserImportExportSettings.csv';

/** Excel runs a cell that starts with one of these as a formula, and the HP file may be opened there. */
export const startsAsFormula = (value: string) => /^[=+\-@\t\r]/.test(value);

const domain = z.string().trim().toLowerCase().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Invalid domain');
const text = (max: number) => z.string().trim().max(max);
const exported = (schema: z.ZodString) => schema.refine((value) => !startsAsFormula(value), 'Cannot start with = + - or @');

export const userSchema = z.object({
  firstName: exported(text(100).min(1)),
  lastName: exported(text(100).min(1)),
  email: exported(z.string().trim().toLowerCase().max(254).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'A valid email is required')),
  departmentId: z.uuid(),
  domain,
  status: z.enum(STATUSES),
  notes: text(2000),
});
export type UserInput = z.infer<typeof userSchema>;
export const createSchema = userSchema.extend({ send: z.boolean() });
/** Records brought from V7 may have no last name; editing one does not force it. */
export const updateSchema = userSchema.extend({ lastName: exported(text(100)), version: z.number().int().min(1) });
export type UserUpdate = z.infer<typeof updateSchema>;

export const revealSchema = z.object({ purpose: z.enum(['show', 'copy', 'credentials']) });
export const regenerateSchema = z.object({ send: z.boolean() });

export const filtersSchema = z.object({
  q: text(100).optional(),
  domain: text(253).optional(),
  status: z.enum(STATUSES).optional(),
  departmentId: z.uuid().optional(),
  pending: z.enum(PENDING).optional(),
});
export type Filters = z.infer<typeof filtersSchema>;
/** Chosen people, or everyone the filters match. */
export const selectionSchema = z.union([
  z.object({ ids: z.array(z.uuid()).min(1).max(5000) }),
  z.object({ all: z.literal(true), filters: filtersSchema }),
]);
export type Selection = z.infer<typeof selectionSchema>;
/** A file is made of a selection, or `again` of the people of an earlier one, named by the request that made it: they may no longer match what they were chosen by. */
export const exportSchema = z.union([selectionSchema, z.object({ again: z.uuid() })]);
export type ExportRequest = z.infer<typeof exportSchema>;
export const markSchema = z.object({ selection: selectionSchema, what: z.enum(PENDING) });
export const assignSchema = z.object({ selection: selectionSchema, departmentId: z.uuid() });
export const departmentSchema = z.object({ name: text(120).min(1) });

export const settingsSchema = z.object({
  defaultDomain: z.union([z.literal(''), domain]),
  permissionSet: exported(text(120).min(1)),
  pinLength: z.number().int().min(4).max(8),
});
export type Settings = z.infer<typeof settingsSchema>;
export const DEFAULT_SETTINGS: Settings = { defaultDomain: '', permissionSet: 'Color Users', pinLength: 4 };

export const templateSchema = z.object({ subject: text(300).min(1), body: z.string().max(10_000).refine((value) => value.trim() !== '') });
export type Template = z.infer<typeof templateSchema>;
export const DEFAULT_TEMPLATE: Template = {
  subject: 'HP printer PIN code for {{full_name}}',
  body: 'Hello {{first_name}},\n\nYour HP printer PIN code is: {{pin_code}}\nUsername: {{username}}\nDepartment: {{department}}\nDomain: {{domain}}\n\nPlease keep this PIN private.\n\nRegards,\nIT Support',
};

export interface PrinterUser extends UserInput {
  id: string;
  username: string;
  department: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
  lastEmailedAt: string | null;
  lastExportedAt: string | null;
  loadedAt: string | null;
  toldAt: string | null;
  /** The last email, while it is on its way or when it failed. */
  mail: 'sending' | 'failed' | null;
  mailError: string;
}
export interface Waiting {
  items: PrinterUser[];
  total: number;
}
export interface Now {
  printers: Waiting;
  person: Waiting;
  /** People in either list; somebody in both counts once. */
  left: number;
  /** Everybody with a PIN, to tell "nothing is left" from "there is nobody yet". */
  people: number;
}
export interface Config {
  zone: string;
  /** Whether the company's mail server is set up. */
  mail: boolean;
  defaultDomain: string;
}
export interface UserList {
  items: PrinterUser[];
  total: number;
  domains: string[];
}
export interface Department {
  id: string;
  name: string;
  users: number;
}
export interface HistoryRow {
  at: string;
  actor: string;
  action: string;
  detail: Record<string, unknown>;
}
export interface SendResult {
  batchId: string;
  queued: number;
  inProgress: number;
  inactive: number;
}
export interface Batch {
  total: number;
  pending: number;
  sent: number;
  failed: number;
  skipped: number;
  problems: { userId: string; name: string; error: string }[];
}
export const ACTIVITY = {
  people: ['printer.user.created', 'printer.user.updated', 'printer.user.marked', 'printer.user.department_assigned', 'printer.user.deleted', 'printer.user.recovered', 'printer.user.purged', 'printer.users.imported', 'printer.imported'],
  pin: ['printer.pin.revealed', 'printer.pin.regenerated'],
  email: ['printer.pin.emailed'],
  file: ['printer.users.exported'],
  settings: ['printer.department.created', 'printer.department.renamed', 'printer.department.deleted', 'printer.settings.saved', 'printer.template.draft_saved', 'printer.template.published'],
} as const;
export type ActivityKind = keyof typeof ACTIVITY;
export interface ActivityRow {
  id: string;
  at: string;
  actor: string;
  action: string;
  /** How many people it was about, and the first of them that are still here. */
  count: number;
  people: string[];
  detail: Record<string, unknown>;
}
export interface ActivityList {
  items: ActivityRow[];
  total: number;
}
export interface PreviewRow {
  id: string;
  name: string;
  email: string;
  subject: string;
  body: string;
}
export interface ImportResult {
  kind: 'csv' | 'json';
  rows: number;
  created: number;
  refused: { row: number; username?: string; reason: string }[];
}
export interface TrashRow {
  id: string;
  name: string;
  email: string;
  deletedAt: string;
  deletedBy: string;
}

export function baseUsername(firstName: string, lastName: string): string {
  const part = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${part(firstName)}${part(lastName)}` || 'user';
}

export interface Person {
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  domain: string;
  username: string;
  pin: string;
}

/** The placeholders V7 templates use. */
function valuesOf(person: Person): Record<string, string> {
  const full = `${person.firstName} ${person.lastName}`.trim();
  return {
    first_name: person.firstName, last_name: person.lastName, full_name: full, name: full, email: person.email,
    emailaddress: person.email, department: person.department, domain: person.domain, username: person.username,
    pin_code: person.pin, pin: person.pin, networkname: `${person.domain}\\${person.username}`,
  };
}

const PLACEHOLDER = /{{\s*([a-zA-Z0-9_]+)\s*}}/g;

export function render(template: Template, person: Person): Template {
  const values = valuesOf(person);
  const fill = (value: string) => value.replace(PLACEHOLDER, (_match, key: string) => (Object.hasOwn(values, key) ? values[key]! : ''));
  return { subject: fill(template.subject).replace(/[\r\n]+/g, ' '), body: fill(template.body) };
}

/** Somebody invented, to draw a template without reading a record or a PIN. */
export const SAMPLE: Person = { firstName: 'Alex', lastName: 'Example', email: 'alex@example.com', department: 'Accounting', domain: 'example.com', username: 'alexexample', pin: MASKED_PIN };

/** What is wrong with a template: words between {{ }} that mean nothing, which would be emailed as nothing, and a message without the PIN. */
export function checkTemplate(template: Template): { unknown: string[]; withoutPin: boolean } {
  const used = [...`${template.subject} ${template.body}`.matchAll(PLACEHOLDER)].map((match) => match[1]!);
  const known = valuesOf(SAMPLE);
  return { unknown: [...new Set(used.filter((name) => !Object.hasOwn(known, name)))], withoutPin: ![...template.body.matchAll(PLACEHOLDER)].some((match) => match[1] === 'pin' || match[1] === 'pin_code') };
}
