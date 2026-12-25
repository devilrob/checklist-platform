/** Requests to create a user, and the rules for accepting them, shared by the server and the screens. */
import { z } from 'zod';
import type { Membership, Source } from './membership.js';

export const SETTINGS_KEY = 'provisioning.settings';

const FREE_TEXT = /^[\p{L}\p{M}\p{N}_ .@+\-(),'’&:/=\\]+$/u;
const PERSON_NAME = /^[\p{L}\p{M}'’ .-]+$/u;
const USERNAME = /^[A-Za-z][A-Za-z0-9._-]{1,19}$/;
const DN = /^(CN|OU|DC)=[^`|$<>\0]+$/i;

/**
 * A value read from the directory, made to fit what a request accepts: what the rules do not allow becomes a space and the
 * length is cut. The screen and the server use the same one, so what is shown is what is created.
 */
export const fitText = (value: string, max: number): string => value.replace(/[^\p{L}\p{M}\p{N}_ .@+\-(),'’&:/=\\]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();

const text = (max: number) => z.string().trim().max(max).regex(FREE_TEXT, 'unsupported_characters').or(z.literal(''));
const dn = z.string().trim().max(500).regex(DN, 'invalid_dn');
const optionalDn = dn.or(z.literal(''));

export const MODES = ['simulated', 'live'] as const;
export type Mode = (typeof MODES)[number];

export const settingsSchema = z.object({
  /** Until an administrator switches to `live`, nothing in any directory is changed. */
  mode: z.enum(MODES),
  /** A domain controller to talk to; empty lets Windows choose. */
  server: z.string().trim().max(200).regex(/^[A-Za-z0-9.-]*$/, 'invalid_server'),
  baseDn: optionalDn,
  defaultOu: optionalDn,
  upnSuffix: z.string().trim().max(200).regex(/^[A-Za-z0-9.-]*$/, 'invalid_suffix'),
  company: text(120),
  /** Empty: the service runs as an account that is already allowed to do this. */
  credentialUsername: z.string().trim().max(200).regex(/^[^\0]*$/),
  /** Groups the company also keeps out of reach, besides the ones Active Directory itself protects. */
  protectedGroups: z.array(dn).max(200),
  powershellPath: z.string().trim().max(300).regex(/^[^\0]*$/),
  retentionMonths: z.number().int().min(12).max(240),
  graphTenantId: z.string().trim().max(100).regex(/^[A-Za-z0-9.-]*$/),
  graphClientId: z.string().trim().max(100).regex(/^[A-Za-z0-9.-]*$/),
  /** Exchange Online, for reading shared mailboxes: an application registration and a certificate on this server. */
  exchangeAppId: z.string().trim().max(100).regex(/^[A-Za-z0-9.-]*$/),
  exchangeOrganization: z.string().trim().max(200).regex(/^[A-Za-z0-9.-]*$/),
  exchangeThumbprint: z.string().trim().regex(/^([A-Fa-f0-9]{40})?$/, 'invalid_thumbprint'),
  /** Off: Exchange is only read. On: new accounts may be added to distribution lists and shared mailboxes. */
  exchangeWrites: z.boolean(),
  /** Changes to memberships made by hand on the review screen; each directory is switched on apart. */
  adMembershipWrites: z.boolean(),
  cloudMembershipWrites: z.boolean(),
  /** Which administrator accounts may be used to make changes: `*` stands for any letters, so `*admin` allows names ending in admin. Empty allows any. */
  operatorPattern: z.string().trim().max(100).regex(/^[A-Za-z0-9._\-@\\*]*$/, 'invalid_pattern').default(''),
  /** Wait for the Microsoft 365 license before the cloud groups are given. */
  waitForLicense: z.boolean().default(true),
});
export type Settings = z.infer<typeof settingsSchema>;
export const DEFAULT_SETTINGS: Settings = {
  mode: 'simulated', server: '', baseDn: '', defaultOu: '', upnSuffix: '', company: '', credentialUsername: '', protectedGroups: [], powershellPath: '', retentionMonths: 60, graphTenantId: '', graphClientId: '', exchangeAppId: '', exchangeOrganization: '', exchangeThumbprint: '', exchangeWrites: false, adMembershipWrites: false, cloudMembershipWrites: false, operatorPattern: '', waitForLicense: true,
};

/** The most groups one plan holds. What is chosen by itself stops here: the rest is offered, never silently cut or refused. */
export const MAX_AD_GROUPS = 200;
export const MAX_CLOUD_ITEMS = 100;

/** Groups Microsoft Graph adds people to, and what only Exchange can give. */
export const GRAPH_KINDS = ['security', 'm365'] as const;
export const EXCHANGE_KINDS = ['distribution', 'mailbox'] as const;
export const CLOUD_KINDS = [...GRAPH_KINDS, ...EXCHANGE_KINDS] as const;
export type CloudKind = (typeof CLOUD_KINDS)[number];
export const MAILBOX_RIGHTS = ['FullAccess', 'SendAs', 'SendOnBehalf'] as const;
export const isExchangeKind = (kind: CloudKind): boolean => (EXCHANGE_KINDS as readonly string[]).includes(kind);
export const cloudItemSchema = z.object({
  /** A group's identifier in Microsoft Graph, or a shared mailbox's address: items without one are refused, never guessed. */
  graphId: z.string().trim().min(1).max(200),
  name: z.string().trim().min(1).max(200),
  kind: z.enum(CLOUD_KINDS),
  /** Only for a shared mailbox: which permission. */
  right: z.enum(MAILBOX_RIGHTS).optional(),
}).superRefine((item, context) => {
  if (item.kind === 'mailbox') {
    if (!item.right || !/^[^@\s]+@[^@\s]+$/.test(item.graphId)) context.addIssue({ code: 'custom', path: ['graphId'], message: 'invalid_mailbox' });
  } else if (item.right || !/^[0-9a-fA-F-]{36}$/.test(item.graphId)) context.addIssue({ code: 'custom', path: ['graphId'], message: 'invalid_graph_id' });
});
export type CloudItem = z.infer<typeof cloudItemSchema>;
/** What tells two entries of a plan apart: one mailbox can be in it once for each permission. */
export const cloudKey = (item: Pick<CloudItem, 'graphId' | 'right'>): string => `${item.graphId.toLowerCase()}|${item.right ?? ''}`;

export const planSchema = z.object({
  mode: z.enum(['template', 'manual']),
  /** The person whose groups were copied: kept to explain where the plan came from. */
  templateSam: z.string().trim().max(80).regex(/^[^\0]*$/).optional(),
  firstName: z.string().trim().min(1).max(60).regex(PERSON_NAME, 'unsupported_characters'),
  lastName: z.string().trim().min(1).max(60).regex(PERSON_NAME, 'unsupported_characters'),
  /** Empty: made from the name. */
  sam: z.string().trim().max(20).regex(USERNAME, 'invalid_username').or(z.literal('')).default(''),
  admin: z.boolean().default(false),
  targetOu: optionalDn.default(''),
  /** Left out: taken from the person being copied, or from the settings. An empty text is empty on purpose and stays so. */
  department: text(120).optional(),
  office: text(120).optional(),
  title: text(120).optional(),
  company: text(120).optional(),
  description: text(300).optional(),
  adGroups: z.array(dn).max(MAX_AD_GROUPS),
  cloudItems: z.array(cloudItemSchema).max(MAX_CLOUD_ITEMS),
});
export type PlanInput = z.infer<typeof planSchema>;

export const createSchema = planSchema.extend({
  /** Chosen by the browser, so a second click or a retry never makes a second account. */
  id: z.uuid(),
  /** The version of the plan that was reviewed on screen. */
  planVersion: z.string().trim().min(1).max(40),
  /** Typed by the person, or empty to have one made. Never stored. */
  password: z.string().max(128).refine((value) => value === '' || value.length >= 12, 'password_too_short').default(''),
  /** The person's own Active Directory administrator account: real accounts are created with it. */
  operator: z.object({ username: z.string().trim().min(1).max(200), password: z.string().min(1).max(200) }).optional(),
  /** Needed when the plan gives a privileged group: why, and the person's password for this application again. */
  confirmation: z.object({ reason: z.string().trim().min(10).max(500), password: z.string().min(1).max(200) }).optional(),
});

export interface AllowedGroup { dn: string; cn: string }
/** Changing which privileged groups may be given is itself confirmed. */
export const privilegedListSchema = z.object({
  groups: z.array(dn).max(50),
  reason: z.string().trim().min(10).max(500),
  password: z.string().min(1).max(200),
});
export type PrivilegedListInput = z.infer<typeof privilegedListSchema>;
export type CreateInput = z.infer<typeof createSchema>;

/** A plan with everything decided: what would actually be created. */
export interface NormalizedPlan {
  /** The privileged groups among `adGroups`, noted when the request is saved. */
  privileged?: string[];
  sam: string;
  upn: string;
  displayName: string;
  givenName: string;
  surname: string;
  targetOu: string;
  department: string;
  office: string;
  title: string;
  company: string;
  description: string;
  /** The mail addresses the account gets, the primary one (`SMTP:`) first. Missing in requests saved before this existed. */
  proxyAddresses?: string[];
  adGroups: string[];
  cloudItems: CloudItem[];
}

/** A short fingerprint of what a plan would create. It lets the server refuse a request that is not what was reviewed. */
export function planVersionOf(plan: NormalizedPlan): string {
  const canonical = JSON.stringify([
    plan.sam, plan.upn, plan.displayName, plan.givenName, plan.surname, plan.targetOu, plan.department, plan.office, plan.title, plan.company, plan.description,
    plan.proxyAddresses ?? [],
    [...plan.adGroups].map((entry) => entry.toLowerCase()).sort(), [...plan.cloudItems].map(cloudKey).sort(),
  ]);
  let hash = 0x811c9dc5;
  for (let index = 0; index < canonical.length; index += 1) {
    hash ^= canonical.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** Outcomes the application words itself: stored as codes so each screen can show them in its own language. */
export const MESSAGE_CODES = ['groups_missing', 'mode_changed', 'record_failed', 'groups_unfinished', 'never_started', 'outcome_unknown', 'ad_insufficient_rights', 'ad_already_exists', 'ad_password_policy', 'ad_ou_missing', 'ad_unreachable', 'ad_timeout', 'operator_missing'] as const;

/** Why a cloud group waits or was given up on, when it is the application that knows. What a provider says stays in its own words. */
export const TASK_CODES = ['not_created', 'not_in_cloud', 'waiting_license', 'graph_off', 'exchange_off', 'exchange_silent'] as const;
export type TaskCode = (typeof TASK_CODES)[number];

/** What asks for a look, the most urgent first. */
export type Attention = 'failed' | 'groups_missing' | 'cloud_failed' | 'cloud_paused' | 'password';
/** Something that went wrong longer ago than this is history, not something to do. */
export const PROBLEM_DAYS = 30;

export type RequestStatus = 'creating' | 'created' | 'partial' | 'failed' | 'simulated';
export type TaskStatus = 'waiting' | 'applying' | 'applied' | 'failed' | 'cancelled' | 'simulated';

export interface GroupOutcome {
  applied: string[];
  errors: { group: string; error: string }[];
}

export interface RequestRow {
  id: string;
  status: RequestStatus;
  sam: string;
  upn: string;
  displayName: string;
  simulated: boolean;
  actor: string;
  at: string;
  imported: boolean;
  /** Tasks still to do for this user. */
  open: number;
  attention: Attention[];
}
export interface RequestList {
  items: RequestRow[];
  total: number;
  page: number;
  pageSize: number;
}
export interface TaskRow {
  id: string;
  name: string;
  kind: CloudKind;
  right: (typeof MAILBOX_RIGHTS)[number] | null;
  status: TaskStatus;
  attempts: number;
  error: string | null;
  updatedAt: string;
  /** When it is tried again, while it waits. */
  nextAt: string | null;
}
export interface RequestDetail extends RequestRow {
  dn: string;
  mode: string;
  templateSam: string | null;
  plan: NormalizedPlan;
  groups: GroupOutcome;
  message: string | null;
  tasks: TaskRow[];
  /** Made for the person and not shown yet. */
  passwordAvailable: boolean;
  settledBy: string | null;
  settledAt: string | null;
}
/** The requests that are not finished or ask for a look; `more` when there are others that do not fit. */
export interface RequestsNow { items: RequestRow[]; more: boolean }
export const REQUEST_STATES = ['done', 'failed', 'simulated'] as const;
export const PAGE_SIZE = 25;

/** What the creation screen needs to know before it shows the plan. */
export interface LookedUpUser {
  sam: string;
  upn: string;
  displayName: string;
  department: string;
  office: string;
  title: string;
  company: string;
  description: string;
  /** The container the user is in: a copy of this person is created beside them. */
  ou: string;
  /** The user's direct groups, each marked with whether it may be copied. */
  groups: { dn: string; cn: string; copy: boolean; why: string | null }[];
  /** The groups the user has in Microsoft 365, read only. */
  cloud: CloudView;
  /** The shared mailboxes this person may use, from the last read of Exchange. */
  mailboxes: MailboxView;
}

/** What the last read of Exchange says about shared mailboxes. Nothing here is assigned: it is shown. */
export interface MailboxView {
  /** Not connected, never read, read and fresh, read a while ago (or the last read failed), first read running, first read failed. */
  status: 'off' | 'never' | 'ok' | 'stale' | 'syncing' | 'failed';
  syncedAt: string | null;
  /** Mailboxes whose permissions could not be read the last time: what is shown for them is older. */
  unread: number;
  /** Whether a new account may be given these: Exchange writes are switched on. */
  assignable: boolean;
  /** `auto` are the rights put in a plan by themselves. */
  items: { name: string; smtp: string; rights: ('FullAccess' | 'SendAs' | 'SendOnBehalf')[]; auto: ('FullAccess' | 'SendAs' | 'SendOnBehalf')[]; coverage: number }[];
}

/** For the settings screen. */
export interface MailboxStatus {
  configured: boolean;
  /** A read is under way, whether or not there is older data to show meanwhile. */
  running: boolean;
  status: MailboxView['status'];
  syncedAt: string | null;
  mailboxes: number;
  unread: number;
  error: string | null;
}

/** A group in Microsoft 365 as the screen shows it: what it is, and whether a plan may contain it. */
export interface CloudGroupView {
  id: string;
  name: string;
  type: 'M365Group' | 'CloudSecurityGroup' | 'MailEnabledSecurityGroup' | 'DistributionList' | 'Unknown';
  /** The kind a plan stores it as, or null when it cannot be put in one. */
  kind: CloudKind | null;
  addable: boolean;
  /** Put in the plan without being asked (only groups that are safe to give and that most people in the role have). */
  auto: boolean;
  /** Why it cannot be added: its membership follows a rule, it comes from the on-premises directory, it needs Exchange. */
  why: 'dynamic' | 'synced' | 'needs_exchange' | 'unknown' | null;
  /** The share of the people read who have it (1 for a single person copied). */
  coverage: number;
}

/** What Microsoft 365 could say about the cloud side of a person or a role. */
export interface CloudView {
  status: 'off' | 'ok' | 'not_in_cloud' | 'unavailable';
  groups: CloudGroupView[];
  /** For a role: how many people were read. */
  sampled?: number;
}

/** The groups people in the same role already have, as the creation screen shows them. */
export interface Recommendations {
  scope: 'exact' | 'department_office' | 'department' | 'none';
  /** How many similar people the groups were counted among. */
  matched: number;
  /** More people matched than could be read: the shares are of the ones read. */
  truncated: boolean;
  people: { sam: string; displayName: string }[];
  groups: { dn: string; cn: string; coverage: number; decision: 'required' | 'suggested'; sample: string[]; copy: boolean; why: 'privileged' | 'unverified' | null }[];
  cloud: CloudView;
  mailboxes: MailboxView;
}

// ---- Activity and health ----

export type ActivityView = 'all' | 'people' | 'automatic';
/** Filters of the activity list: text in the event, the person or the target, and whether it went well. */
export interface ActivityFilters { q?: string; result?: 'ok' | 'failed' }
export interface ActivityList {
  summary: { days: number; requests: Record<string, number>; changes: Record<string, number>; lastPerson: { actor: string; at: string } | null };
  items: { id: number; at: string; actor: string; action: string; detail: Record<string, unknown> }[];
  total: number;
  page: number;
  pageSize: number;
}
export interface Health {
  mode: Mode;
  directory: { configured: boolean; serviceAccount: boolean };
  cloud: { configured: boolean };
  exchange: {
    configured: boolean;
    writes: boolean;
    mailboxes: { status: MailboxView['status']; syncedAt: string | null; count: number; unread: number; error: string };
    check: import('./health.js').StoredProbe | null;
  };
  membershipWrites: { ad: boolean; cloud: boolean };
  queue: { creating: number; waiting: number; failed: number; oldestWaiting: string | null };
  groups: { privileged: number; reserved: number };
}
type Checked = { status: 'ok' | 'failed' | 'off'; message: string };
export interface CheckAnswer { ad: Checked; cloud: Checked }

// ---- Membership review ----

export type ChangeStatus = 'applying' | 'applied' | 'simulated' | 'failed' | 'uncertain';

export interface ReviewSnapshot {
  user: { sam: string; upn: string; displayName: string };
  ad: import('./membership.js').Membership[];
  /** Null when Microsoft 365 is not connected or the user is not in the cloud. */
  cloud: import('./membership.js').Membership[] | null;
  /** Why the cloud part is missing, as a code the screen can word. */
  cloudNote: 'not_connected' | 'not_in_cloud' | 'unavailable' | null;
  /** Whether the account may sign in, in each place, and whether it holds a licence; null when not known. */
  account: { enabled: boolean | null; cloudEnabled: boolean | null; licenses: number | null };
  /** Shared mailboxes from what was last read from Exchange. Only an `ok` read proves that there are none. */
  mailboxes: { status: MailboxView['status']; syncedAt: string | null; items: import('./mailbox.js').PersonMailbox[]; unread: number };
  /** Whether Exchange has set this person up yet (read only); `off` when Exchange is not connected. */
  exchange: { status: 'off' | 'ready' | 'not_provisioned' | 'unavailable'; mailbox: boolean };
}
export interface ReviewAnswer extends ReviewSnapshot {
  readAt: string;
  cached: boolean;
  mode: Mode;
  writes: { ad: boolean; cloud: boolean };
}

export const reviewSchema = z.object({
  identity: z.string().trim().min(1).max(200).regex(/^[^\0]+$/),
  /** Read again from the directories instead of showing what was read a few minutes ago. */
  refresh: z.boolean().default(false),
});
export type ReviewInput = z.infer<typeof reviewSchema>;

export const changeSchema = z.object({
  id: z.uuid(),
  identity: z.string().trim().min(1).max(200).regex(/^[^\0]+$/),
  source: z.enum(['ad', 'graph']),
  action: z.enum(['add', 'remove']),
  resourceId: z.string().trim().min(1).max(500).regex(/^[^`|$<>\0]+$/),
  /** The fingerprint of the membership as it was shown: a change of anything it depends on refuses the request. */
  fingerprint: z.string().trim().max(40).default(''),
  reason: z.string().trim().min(10).max(300),
  /** The mode the screen showed when it was read: a different one now means it must be read and confirmed again. */
  mode: z.enum(['simulated', 'live']),
  /** The person's own password, asked again for every change. Never stored. */
  password: z.string().min(1).max(200),
  /** The person's Active Directory administrator account: real changes there are made with it. Never stored. */
  operator: z.object({ username: z.string().trim().min(1).max(200), password: z.string().min(1).max(200) }).optional(),
});
export type ChangeInput = z.infer<typeof changeSchema>;

export interface ChangeRow {
  id: string;
  actor: string;
  identity: string;
  source: Source;
  action: 'add' | 'remove';
  resourceName: string;
  reason: string;
  status: ChangeStatus;
  message: string | null;
  at: string;
}
export type { Membership };
