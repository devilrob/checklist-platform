import { PgBoss } from 'pg-boss';

export const MAIL_TEST = 'mail.test';
export const DAILY_BACKUP = 'backup.daily';
/** Removes what is older than each company keeps: audit events and spent sign-in records. */
export const RETENTION = 'retention.daily';
/** Looks at the system, raises and closes alerts, and mails the new ones. */
export const ALERTS = 'alerts.check';
/** Each module's daily task. */
export const DAILY_MODULES = 'modules.daily';
export const MODULE_JOB = 'modules.job';
/** Module work that takes minutes, in its own queue so it never holds up the rest. */
export const LONG_JOB = 'modules.long';
/** Each module's work that runs every quarter hour. */
export const FREQUENT_MODULES = 'modules.frequent';

export interface JobPayloads {
  [MAIL_TEST]: { orgId: string; to: string; requestId: string };
  [DAILY_BACKUP]: object;
  [RETENTION]: object;
  [ALERTS]: object;
  [DAILY_MODULES]: object;
  [FREQUENT_MODULES]: object;
  [MODULE_JOB]: { moduleId: string; orgId: string; data: Record<string, unknown>; requestId: string };
  [LONG_JOB]: { moduleId: string; orgId: string; data: Record<string, unknown>; requestId: string };
}

export interface Jobs {
  /** `after` holds the job until that moment. */
  send<Name extends keyof JobPayloads>(name: Name, data: JobPayloads[Name], after?: Date): Promise<void>;
  work<Name extends keyof JobPayloads>(name: Name, handler: (data: JobPayloads[Name]) => Promise<void>): Promise<void>;
  /** Runs the job on a cron expression, in the server's time zone. */
  schedule<Name extends keyof JobPayloads>(name: Name, cron: string): Promise<void>;
  stop(): Promise<void>;
}

/** Persistent queue in PostgreSQL. A test email is never retried: a repeat could send it twice. */
export async function startJobs(connectionString: string, onError: (error: Error) => void): Promise<Jobs> {
  const boss = new PgBoss(connectionString);
  boss.on('error', onError);
  await boss.start();
  await boss.createQueue(MAIL_TEST, { retryLimit: 0 });
  await boss.createQueue(DAILY_BACKUP, { retryLimit: 0 });
  await boss.createQueue(ALERTS, { retryLimit: 0 });
  await boss.createQueue(RETENTION, { retryLimit: 1, retryDelay: 600 });
  await boss.createQueue(DAILY_MODULES, { retryLimit: 0 });
  await boss.createQueue(MODULE_JOB, { retryLimit: 0 });
  await boss.createQueue(LONG_JOB, { retryLimit: 0, expireInSeconds: 45 * 60 });
  // One waiting and one running at most: a slow run does not pile more behind it.
  await boss.createQueue(FREQUENT_MODULES, { retryLimit: 0, policy: 'stately' });
  return {
    async send(name, data, after) {
      await boss.send(name, data, after ? { startAfter: after } : {});
    },
    async work<Name extends keyof JobPayloads>(name: Name, handler: (data: JobPayloads[Name]) => Promise<void>) {
      await boss.work<JobPayloads[Name]>(name, { pollingIntervalSeconds: 1 }, async (jobs) => {
        for (const job of jobs) await handler(job.data);
      });
    },
    async schedule(name, cron) {
      await boss.schedule(name, cron, {}, { tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
    },
    stop: () => boss.stop(),
  };
}
