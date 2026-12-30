import { z } from 'zod';

export const ROLES = ['admin', 'operator', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

/** Permission name to the roles that hold it. Modules declare their own in their manifest. */
export type PermissionMap = Readonly<Record<string, readonly Role[]>>;

export const CORE_PERMISSIONS = {
  'users.manage': ['admin'],
  'settings.manage': ['admin'],
  'audit.read': ['admin'],
  'groups.manage': ['admin'],
  /** Install a new version of the platform. */
  'system.update': ['admin'],
} as const satisfies PermissionMap;

export function permissionsFor(role: Role, maps: readonly PermissionMap[]): string[] {
  return maps.flatMap((map) => Object.keys(map).filter((name) => map[name]?.includes(role)));
}

export type NavGroup =
  | 'home' | 'operations' | 'communications' | 'users' | 'assets' | 'knowledge' | 'reports' | 'configuration';

/** One part of a help page: a title, then a sentence, numbered steps, or both. */
export interface HelpSection { title: string; text?: string; steps?: string[] }
export interface HelpDoc { title: string; summary: string; sections: HelpSection[] }
/** A help page in both languages; the screen shows the one the person chose. */
export interface HelpBook { en: HelpDoc; es: HelpDoc }

export interface ModuleManifest {
  id: string;
  permissions: PermissionMap;
  nav: readonly { group: NavGroup; path: string; labelKey: string; permission: string }[];
}

export const CSRF_HEADER = 'x-csrf-token';
/** Required on the requests made before a session exists; a cross-site form cannot send it. */
export const CLIENT_HEADER = 'x-platform-client';

export const PASSWORD_MIN_LENGTH = 12;

const email = z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254));
const password = z.string().min(PASSWORD_MIN_LENGTH).max(200);
const name = z.string().trim().min(1).max(120);

export const setupSchema = z.object({
  code: z.string().trim().min(1).max(100),
  organizationName: name,
  displayName: name,
  email,
  password,
});

/** `email` may also be a directory username (`name` or `COMPANY\\name`): only the directory can tell. */
export const loginSchema = z.object({ email: z.string().trim().toLowerCase().min(1).max(254), password: z.string().min(1).max(200), code: z.string().trim().max(10).optional() });
export const twoFactorSchema = z.object({ password: z.string().min(1).max(200), code: z.string().trim().max(10).optional() });
export const codeSchema = z.object({ code: z.string().trim().min(6).max(10) });
export const directoryLoginSchema = z.object({
  enabled: z.boolean(),
  controller: z.string().trim().max(253),
  port: z.number().int().min(1).max(65535).nullable(),
  security: z.enum(['ldaps', 'starttls', 'none']),
  /** The name in the controller's certificate, when it is not the one typed above. */
  certificateName: z.string().trim().max(253).default(''),
  baseDn: z.string().trim().max(500),
  bindUser: z.string().trim().max(254),
  /** Left out to keep the stored one. */
  bindPassword: z.string().max(200).optional(),
  caCertificate: z.string().max(20000).nullable(),
}).refine((value) => !value.enabled || (value.controller !== '' && value.baseDn !== '' && value.bindUser !== ''), { message: 'incomplete' });
export const directoryLinksSchema = z.object({ links: z.array(z.object({ dn: z.string().trim().min(3).max(500), groupId: z.string().uuid() })).max(50) });
export const directoryTestSchema = z.object({ username: z.string().trim().toLowerCase().max(254).optional() });
export const directorySearchSchema = z.object({ text: z.string().trim().min(2).max(100) });
export const backupScheduleSchema = z.object({
  enabled: z.boolean(),
  hour: z.number().int().min(0).max(23),
  keep: z.number().int().min(2).max(100),
  extraDirectory: z.string().trim().max(500).nullable(),
});
export const alertSettingsSchema = z
  .object({ emailEnabled: z.boolean(), recipients: z.array(email).max(20) })
  .refine((value) => !value.emailEnabled || value.recipients.length > 0, { message: 'recipients_required' });
export const restoreSchema = z.object({ backup: z.string().regex(/^[\w.-]{1,120}\.dump$/) });
export const historyCleanupSchema = z.object({ olderThanDays: z.union([z.literal(30), z.literal(90), z.literal(180)]).nullable() });
/** A year at least: PCI DSS asks for twelve months of audit. */
export const AUDIT_DAYS = { min: 365, max: 3650 } as const;
export const retentionSchema = z.object({ auditDays: z.number().int().min(AUDIT_DAYS.min).max(AUDIT_DAYS.max) });
export const retentionRunSchema = z.object({ dryRun: z.boolean().default(true) });
export const IDLE_MINUTES = { min: 5, max: 480, default: 60 } as const;
export const securitySchema = z.object({ requireTwoFactor: z.boolean(), idleMinutes: z.number().int().min(IDLE_MINUTES.min).max(IDLE_MINUTES.max).optional() });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: password });
export const createUserSchema = z.object({ email, displayName: name, role: z.enum(ROLES), password });
const groupName = z.string().trim().min(2).max(60);
export const createGroupSchema = z.object({ name: groupName, permissions: z.array(z.string().min(3).max(80)).max(300) });
export const updateGroupSchema = z.object({ name: groupName, permissions: z.array(z.string().min(3).max(80)).max(300) }).partial().refine((value) => Object.keys(value).length > 0, 'Nothing to change');
export const memberSchema = z.object({ userId: z.string().uuid() });
export const updateUserSchema = z
  .object({ displayName: name, role: z.enum(ROLES), active: z.boolean(), password, /** Whether the password is the one of the company directory. */ directory: z.boolean() })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change');

const timeZone = z.string().refine((zone) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}, 'Unknown time zone');

export const companySchema = z.object({
  name,
  locale: z.enum(['en', 'es']),
  timezone: timeZone,
  publicUrl: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]),
});

export const smtpSchema = z.object({
  host: z.string().trim().min(1).max(253),
  port: z.number().int().min(1).max(65535),
  security: z.enum(['tls', 'starttls', 'none']),
  username: z.string().trim().max(254),
  from: email,
});
/** `password` omitted keeps the stored one; an empty string removes it. */
export const smtpUpdateSchema = smtpSchema.extend({ password: z.string().max(500).optional() });
export const smtpTestSchema = z.object({ to: email });
export const moduleToggleSchema = z.object({ enabled: z.boolean() });

export type SetupInput = z.infer<typeof setupSchema>;
export type CompanySettings = z.infer<typeof companySchema>;
export type SmtpSettings = z.infer<typeof smtpSchema>;
/**
 * The profile as one row. `passwordRef` names the secret typed for this server; a new password gets a
 * new name, so a profile can never be read together with another profile's password.
 */
export type StoredSmtp = SmtpSettings & { passwordRef: string | null };

export interface Me {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  permissions: string[];
  modules: string[];
  mustChangePassword: boolean;
  twoFactor: { enabled: boolean; required: boolean };
  /** Minutes without activity before the session ends. */
  idleMinutes: number;
  csrfToken: string;
  organization: { name: string; locale: 'en' | 'es' };
}

export interface UserRow {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  active: boolean;
  /** Signs in with the password of the company directory. */
  directory: boolean;
  lastLoginAt: string | null;
}

export interface AuditRow {
  id: number;
  at: string;
  actor: string;
  action: string;
  target: string;
  requestId: string;
}

export interface MailTestResult {
  status: 'queued' | 'sent' | 'failed';
  at: string;
  error?: string;
  /** How long the server took to answer, and the code it or the connection gave when it failed. */
  milliseconds?: number;
  code?: string;
}

/** What an administrator needs to decide on an update, and to follow one. */
export interface UpdateInfo {
  current: string;
  /** Where the running version stands against the newest published one. */
  comparison: 'current-unknown' | 'latest-unknown' | 'update-available' | 'local-newer' | 'up-to-date';
  available: { version: string; notes: string } | null;
  /** The last look at GitHub failed (wrong token, no access, no network): "nothing new" would be a wrong answer. */
  checkFailed: boolean;
  /** The service that installs updates is running, so the button works. */
  updaterRunning: boolean;
  /** Where updates come from is configured. */
  configured: boolean;
  progress: {
    id: string;
    state: 'running' | 'done' | 'failed';
    requestedBy: string;
    from: string | null;
    to: string | null;
    startedAt: string;
    finishedAt: string | null;
    steps: string[];
    error: string | null;
  } | null;
}

export interface SystemStatus {
  version: string;
  /** The worker reported in during the last two minutes. */
  workerRunning: boolean;
  backupsEnabled: boolean;
  lastBackupAt: string | null;
  /** A published release newer than the running one. */
  availableVersion: string | null;
}

export type IdlePhase = 'active' | 'warning' | 'expired';

/** Where a session is in its idle time: the warning comes at half of it, and the end at all of it. */
export function idlePhase(now: number, lastActivity: number, idleMinutes: number): IdlePhase {
  const idle = now - lastActivity;
  const limit = idleMinutes * 60_000;
  if (idle >= limit) return 'expired';
  return idle >= limit / 2 ? 'warning' : 'active';
}

export type LetterPart =
  | { facts: [label: string, value: string][] }
  | { heading?: string; text: string }
  | { heading: string; items: string[] };

/** An email in parts: its layout and its plain words are both made from them, so they always say the same. */
export interface Letter {
  title: string;
  /** In a word or two, how things are. */
  status?: string;
  tone: 'ok' | 'attention' | 'plain';
  parts: LetterPart[];
}

/** What to send: the parts, and the same words for whoever reads mail without layout. */
export const letterMail = (letter: Letter): { text: string; letter: Letter } => ({
  letter,
  text: letter.parts.map((part) => {
    if ('facts' in part) return part.facts.map(([label, value]) => `${label}: ${value}`).join('\n');
    return [...(part.heading ? [part.heading] : []), ...('items' in part ? part.items.map((item) => `- ${item}`) : [part.text])].join('\n');
  }).join('\n\n'),
});
