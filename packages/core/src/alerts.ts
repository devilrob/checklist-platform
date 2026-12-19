import { alerts, auditEvents, type Db, heartbeats } from '@platform/db';
import { and, count, desc, eq, gt, inArray, isNull, ne, sql } from 'drizzle-orm';
import { readBackupState, readSchedule } from './maintenance.js';
import { readSetting } from './settings.js';

export type Severity = 'info' | 'warning' | 'critical';
export const SEVERITIES: Severity[] = ['info', 'warning', 'critical'];

export interface AlertInput {
  key: string;
  severity: Severity;
  title: string;
  module?: string;
  action?: string;
  detail?: Record<string, unknown>;
}

const SECRET = /pass|secret|token|key|authorization|cookie|credential/i;

/** Keeps facts, never secrets: values under secret-looking names are dropped and long text is cut. */
export function safeDetail(detail: Record<string, unknown> = {}): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(detail)) {
    if (SECRET.test(name)) continue;
    clean[name] = typeof value === 'string' ? value.slice(0, 300) : typeof value === 'number' || typeof value === 'boolean' || value === null ? value : JSON.stringify(value)?.slice(0, 300);
  }
  return clean;
}

/** Raises an alert, or updates it: a repeat counts, and one that was closed opens again, unacknowledged and not yet announced. */
export async function raiseAlert(db: Pick<Db, 'insert'>, orgId: string, input: AlertInput): Promise<void> {
  const severity = SEVERITIES.includes(input.severity) ? input.severity : 'warning';
  const values = { orgId, key: input.key, severity, title: input.title.slice(0, 200), module: input.module ?? 'platform', action: (input.action ?? '').slice(0, 500), detail: safeDetail(input.detail) };
  const closed = sql`${alerts.status} = 'resolved'`;
  await db
    .insert(alerts)
    .values(values)
    .onConflictDoUpdate({
      target: [alerts.orgId, alerts.key],
      set: {
        severity: values.severity,
        title: values.title,
        action: values.action,
        detail: values.detail,
        lastAt: new Date(),
        count: sql`case when ${closed} then 1 else ${alerts.count} + 1 end`,
        status: sql`case when ${closed} then 'active' else ${alerts.status} end`,
        acknowledgedBy: sql`case when ${closed} then null else ${alerts.acknowledgedBy} end`,
        acknowledgedAt: sql`case when ${closed} then null else ${alerts.acknowledgedAt} end`,
        resolvedBy: sql`case when ${closed} then null else ${alerts.resolvedBy} end`,
        resolvedAt: sql`case when ${closed} then null else ${alerts.resolvedAt} end`,
        notifiedAt: sql`case when ${closed} then null else ${alerts.notifiedAt} end`,
      },
    });
}

/** Marks an alert as seen. Returns false when there is none. A resolved one stays resolved. */
export async function acknowledgeAlert(db: Pick<Db, 'update'>, orgId: string, id: string, actor: string): Promise<boolean> {
  const rows = await db.update(alerts).set({ status: 'acknowledged', acknowledgedBy: actor, acknowledgedAt: new Date() }).where(and(eq(alerts.orgId, orgId), eq(alerts.id, id), ne(alerts.status, 'resolved'))).returning({ id: alerts.id });
  return rows.length > 0;
}

/** Closes an alert by id or key. Closing one already closed changes nothing. Returns false when there is none. */
export async function resolveAlert(db: Pick<Db, 'update' | 'select'>, orgId: string, by: { id: string } | { key: string }, actor: string): Promise<boolean> {
  const match = 'id' in by ? eq(alerts.id, by.id) : eq(alerts.key, by.key);
  const [found] = await db.select({ id: alerts.id, status: alerts.status }).from(alerts).where(and(eq(alerts.orgId, orgId), match));
  if (!found) return false;
  if (found.status !== 'resolved') await db.update(alerts).set({ status: 'resolved', resolvedBy: actor, resolvedAt: new Date() }).where(eq(alerts.id, found.id));
  return true;
}

export async function listAlerts(db: Pick<Db, 'select'>, orgId: string, status?: 'active' | 'acknowledged' | 'resolved') {
  return db.select().from(alerts).where(status ? and(eq(alerts.orgId, orgId), eq(alerts.status, status)) : eq(alerts.orgId, orgId)).orderBy(desc(alerts.lastAt)).limit(200);
}

export async function alertSummary(db: Pick<Db, 'select'>, orgId: string) {
  const rows = await db.select({ severity: alerts.severity, status: alerts.status, total: count() }).from(alerts).where(eq(alerts.orgId, orgId)).groupBy(alerts.severity, alerts.status);
  const open = rows.filter((row) => row.status !== 'resolved');
  const sum = (items: typeof rows) => items.reduce((total, row) => total + row.total, 0);
  return { total: sum(rows), active: sum(open), critical: sum(open.filter((row) => row.severity === 'critical')), warning: sum(open.filter((row) => row.severity === 'warning')) };
}

export interface AlertSettings { emailEnabled: boolean; recipients: string[] }
export const ALERT_SETTINGS_KEY = 'platform.alerts';
export const readAlertSettings = async (db: Pick<Db, 'select'>, orgId: string): Promise<AlertSettings> => ({ emailEnabled: false, recipients: [], ...(await readSetting<Partial<AlertSettings>>(db, orgId, ALERT_SETTINGS_KEY)) });

/** What the mail server did the last time the platform tried to send, kept so a failure is not forgotten. */
export interface MailOutcome { ok: boolean; at: string; error: string | null }
export const MAIL_OUTCOME_KEY = 'smtp.lastSend';

export interface Probes {
  now: Date;
  /** Free and total bytes of the data folder's disk, or null if it cannot be read. */
  disk: { free: number; total: number } | null;
  /** Whether this installation makes backups at all. */
  backupsEnabled: boolean;
}

const WORKER_STALE_MS = 120_000;
const FAILED_LOGINS = 10;

/**
 * Looks at the system and raises what is wrong, and closes what no longer is. Only the alerts it owns (`system.` and
 * `security.` keys) are closed here; the ones modules raise are theirs.
 */
export async function evaluateAlerts(db: Db, orgId: string, probes: Probes): Promise<void> {
  const present = new Set<string>();
  const raise = async (input: AlertInput) => {
    present.add(input.key);
    await raiseAlert(db, orgId, input);
  };
  const [worker] = await db.select().from(heartbeats).where(eq(heartbeats.name, 'worker'));
  if (!worker || probes.now.getTime() - worker.at.getTime() > WORKER_STALE_MS) {
    await raise({ key: 'system.worker', severity: 'critical', title: 'The background worker is not running', action: 'Start the worker service. Scheduled backups, mail and module tasks wait for it.', detail: { lastSeen: worker?.at.toISOString() ?? 'never' } });
  }
  if (probes.backupsEnabled) {
    const state = await readBackupState(db);
    if (state.lastError) await raise({ key: 'system.backup-failed', severity: 'critical', title: 'The last scheduled backup failed', action: 'Check free disk space and the database tools, then make a backup by hand.', detail: { error: state.lastError, at: state.lastAttemptAt } });
    const schedule = await readSchedule(db);
    const last = state.lastSuccessAt ? new Date(state.lastSuccessAt).getTime() : 0;
    if (schedule.enabled && probes.now.getTime() - last > 48 * 3_600_000 && !state.lastError) {
      await raise({ key: 'system.backup-missing', severity: 'warning', title: 'No successful backup in the last two days', action: 'Check that the worker is running and the schedule is on.', detail: { lastSuccess: state.lastSuccessAt ?? 'never' } });
    }
  }
  if (probes.disk && probes.disk.total > 0) {
    const free = probes.disk.free / probes.disk.total;
    if (free < 0.1) await raise({ key: 'system.disk', severity: free < 0.05 ? 'critical' : 'warning', title: 'The data disk is almost full', action: 'Free space or move the data folder: backups and the database need room.', detail: { freePercent: Math.round(free * 100), freeBytes: probes.disk.free } });
  }
  const mail = await readSetting<MailOutcome>(db, orgId, MAIL_OUTCOME_KEY);
  if (mail && !mail.ok && probes.now.getTime() - Date.parse(mail.at) < 24 * 3_600_000) {
    await raise({ key: 'system.mail', severity: 'warning', title: 'The last email could not be sent', action: 'Check the mail settings and send a test message.', detail: { reason: (mail.error ?? '').slice(0, 200) } });
  }
  const since = new Date(probes.now.getTime() - 15 * 60_000);
  const [failed] = await db.select({ total: count() }).from(auditEvents).where(and(eq(auditEvents.orgId, orgId), eq(auditEvents.action, 'auth.login.failed'), gt(auditEvents.at, since)));
  if ((failed?.total ?? 0) >= FAILED_LOGINS) await raise({ key: 'security.failed-logins', severity: 'warning', title: 'Many failed sign-ins', action: 'Look at the audit log: someone may be guessing passwords.', detail: { last15Minutes: failed?.total ?? 0 } });

  const open = await db.select({ key: alerts.key }).from(alerts).where(and(eq(alerts.orgId, orgId), ne(alerts.status, 'resolved'), sql`(${alerts.key} like 'system.%' or ${alerts.key} like 'security.%')`));
  for (const { key } of open) if (!present.has(key)) await resolveAlert(db, orgId, { key }, 'system');
}

/** Open alerts of warning level or more that nobody has been told about yet. */
export async function unannouncedAlerts(db: Pick<Db, 'select'>, orgId: string) {
  return db.select().from(alerts).where(and(eq(alerts.orgId, orgId), inArray(alerts.status, ['active', 'acknowledged']), ne(alerts.severity, 'info'), isNull(alerts.notifiedAt)));
}

export async function markAnnounced(db: Pick<Db, 'update'>, ids: string[]): Promise<void> {
  if (ids.length) await db.update(alerts).set({ notifiedAt: new Date() }).where(inArray(alerts.id, ids));
}

/**
 * Sends one message with the open alerts nobody was told about, if the company asked for that. They are marked as announced only
 * when the mail was accepted, so a failure is tried again at the next check. Returns how many were announced.
 */
export async function announceAlerts(db: Pick<Db, 'select' | 'update'>, orgId: string, send: (mail: { to: string; subject: string; text: string }) => Promise<boolean>): Promise<number> {
  const settings = await readAlertSettings(db, orgId);
  if (!settings.emailEnabled || settings.recipients.length === 0) return 0;
  const pending = await unannouncedAlerts(db, orgId);
  if (pending.length === 0) return 0;
  const lines = pending.map((alert) => `[${alert.severity.toUpperCase()}] ${alert.title}${alert.action ? `\n    ${alert.action}` : ''}`);
  const sent = await send({ to: settings.recipients.join(', '), subject: `${pending.length} alert${pending.length === 1 ? ' needs' : 's need'} attention`, text: `${lines.join('\n\n')}\n` }).catch(() => false);
  if (!sent) return 0;
  await markAnnounced(db, pending.map((alert) => alert.id));
  return pending.length;
}
