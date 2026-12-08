import { PgBoss } from 'pg-boss';

export const MAIL_TEST = 'mail.test';

export interface JobPayloads {
  [MAIL_TEST]: { orgId: string; to: string; requestId: string };
}

export interface Jobs {
  send<Name extends keyof JobPayloads>(name: Name, data: JobPayloads[Name]): Promise<void>;
  work<Name extends keyof JobPayloads>(name: Name, handler: (data: JobPayloads[Name]) => Promise<void>): Promise<void>;
  stop(): Promise<void>;
}

/** Persistent queue in PostgreSQL. A test email is never retried: a repeat could send it twice. */
export async function startJobs(connectionString: string, onError: (error: Error) => void): Promise<Jobs> {
  const boss = new PgBoss(connectionString);
  boss.on('error', onError);
  await boss.start();
  await boss.createQueue(MAIL_TEST, { retryLimit: 0 });
  return {
    async send(name, data) {
      await boss.send(name, data);
    },
    async work<Name extends keyof JobPayloads>(name: Name, handler: (data: JobPayloads[Name]) => Promise<void>) {
      await boss.work<JobPayloads[Name]>(name, { pollingIntervalSeconds: 1 }, async (jobs) => {
        for (const job of jobs) await handler(job.data);
      });
    },
    stop: () => boss.stop(),
  };
}
