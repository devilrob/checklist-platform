import { AUDIT_DAYS } from '@platform/contracts';
import { auditEvents, type Db, loginAttempts, organizations, sessions, systemSettings } from '@platform/db';
import { and, count, eq, lt } from 'drizzle-orm';
import { readSetting } from './settings.js';

export async function readSystem<T>(db: Pick<Db, 'select'>, key: string): Promise<T | null> {
  const [row] = await db.select().from(systemSettings).where(eq(systemSettings.key, key));
  return row ? (row.value as T) : null;
}

export async function writeSystem(db: Pick<Db, 'insert'>, key: string, value: unknown): Promise<void> {
  await db.insert(systemSettings).values({ key, value }).onConflictDoUpdate({ target: systemSettings.key, set: { value, updatedAt: new Date() } });
}

export interface BackupSchedule {
  enabled: boolean;
  /** Hour of the day, in the server's time, from which the day's backup may run. */
  hour: number;
  /** How many scheduled backups are kept. */
  keep: number;
  /** A second folder the copy is also written to, such as a network share. */
  extraDirectory: string | null;
}

export interface BackupState {
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
}

export const SCHEDULE_KEY = 'backup.schedule';
export const STATE_KEY = 'backup.state';
export const defaultSchedule: BackupSchedule = { enabled: true, hour: 2, keep: 14, extraDirectory: null };
export const noState: BackupState = { lastAttemptAt: null, lastSuccessAt: null, lastError: null };

export const readSchedule = async (db: Pick<Db, 'select'>): Promise<BackupSchedule> => ({ ...defaultSchedule, ...(await readSystem<Partial<BackupSchedule>>(db, SCHEDULE_KEY)) });
export const readBackupState = async (db: Pick<Db, 'select'>): Promise<BackupState> => ({ ...noState, ...(await readSystem<Partial<BackupState>>(db, STATE_KEY)) });

const sameDay = (left: Date, right: Date) => left.toDateString() === right.toDateString();

/** Due when it is on, the hour has come, today's has not been made, and no try was made in the last hour. */
export function backupDue(now: Date, schedule: BackupSchedule, state: BackupState): boolean {
  if (!schedule.enabled || now.getHours() < schedule.hour) return false;
  if (state.lastSuccessAt && sameDay(new Date(state.lastSuccessAt), now)) return false;
  return !state.lastAttemptAt || now.getTime() - new Date(state.lastAttemptAt).getTime() >= 60 * 60 * 1000;
}

export interface BackupActions {
  create(): Promise<string>;
  prune(keep: number): Promise<void>;
  copy(file: string, directory: string): Promise<void>;
}

/** Makes the scheduled backup if it is due. The try is recorded first, so a failure is not retried every minute. */
export async function runDueBackup(db: Db, now: Date, actions: BackupActions): Promise<'skipped' | 'done' | 'failed'> {
  const schedule = await readSchedule(db);
  const state = await readBackupState(db);
  if (!backupDue(now, schedule, state)) return 'skipped';
  await writeSystem(db, STATE_KEY, { ...state, lastAttemptAt: now.toISOString() });
  try {
    const file = await actions.create();
    if (schedule.extraDirectory) await actions.copy(file, schedule.extraDirectory);
    await actions.prune(schedule.keep);
    await writeSystem(db, STATE_KEY, { lastAttemptAt: now.toISOString(), lastSuccessAt: now.toISOString(), lastError: null });
    return 'done';
  } catch (error) {
    await writeSystem(db, STATE_KEY, { ...state, lastAttemptAt: now.toISOString(), lastError: (error instanceof Error ? error.message : String(error)).slice(0, 300) });
    return 'failed';
  }
}

export interface Retention { auditDays: number }
export const RETENTION_KEY = 'platform.retention';
export const defaultRetention: Retention = { auditDays: AUDIT_DAYS.min };

/** What a company chose when less than a year was allowed counts as a year. */
export const readRetention = async (db: Pick<Db, 'select'>, orgId: string): Promise<Retention> => {
  const saved = await readSetting<Partial<Retention>>(db, orgId, RETENTION_KEY);
  return { auditDays: Math.max(AUDIT_DAYS.min, saved?.auditDays ?? defaultRetention.auditDays) };
};

export interface RetentionResult { orgId: string; auditEvents: number }
export interface RetentionRun { at: string; dryRun: boolean; organizations: RetentionResult[]; sessions: number; loginAttempts: number }
export const RETENTION_STATE_KEY = 'retention.state';

/**
 * Deletes audit events older than each company keeps, and sign-in tries and sessions that no longer count. With `dryRun` it only
 * counts what would go.
 */
export async function runRetention(db: Db, now: Date, dryRun: boolean): Promise<RetentionRun> {
  const results: RetentionResult[] = [];
  for (const { id } of await db.select({ id: organizations.id }).from(organizations)) {
    const cutoff = new Date(now.getTime() - (await readRetention(db, id)).auditDays * 86_400_000);
    const where = and(eq(auditEvents.orgId, id), lt(auditEvents.at, cutoff));
    const total = dryRun ? ((await db.select({ total: count() }).from(auditEvents).where(where))[0]?.total ?? 0) : (await db.delete(auditEvents).where(where).returning({ id: auditEvents.id })).length;
    results.push({ orgId: id, auditEvents: total });
  }
  const attemptsBefore = new Date(now.getTime() - 86_400_000);
  const attempts = dryRun ? ((await db.select({ total: count() }).from(loginAttempts).where(lt(loginAttempts.at, attemptsBefore)))[0]?.total ?? 0) : (await db.delete(loginAttempts).where(lt(loginAttempts.at, attemptsBefore)).returning({ id: loginAttempts.id })).length;
  const expired = dryRun ? ((await db.select({ total: count() }).from(sessions).where(lt(sessions.expiresAt, now)))[0]?.total ?? 0) : (await db.delete(sessions).where(lt(sessions.expiresAt, now)).returning({ token: sessions.tokenHash })).length;
  const run: RetentionRun = { at: now.toISOString(), dryRun, organizations: results, sessions: expired, loginAttempts: attempts };
  if (!dryRun) await writeSystem(db, RETENTION_STATE_KEY, run);
  return run;
}
