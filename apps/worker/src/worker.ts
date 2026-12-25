import type { MailTestResult, StoredSmtp } from '@platform/contracts';
import { announceAlerts, audit, MAIL_OUTCOME_KEY, type MailOutcome, type Config, evaluateAlerts, isModuleEnabled, type Logger, readSetting, runDueBackup, runRetention, type ScheduledTask, SecretStore, writeSetting } from '@platform/core';
import { connect, heartbeats, organizationImages, organizations } from '@platform/db';
import { ALERTS, DAILY_BACKUP, DAILY_MODULES, FREQUENT_MODULES, type JobPayloads, LONG_JOB, MAIL_TEST, MODULE_JOB, RETENTION, startJobs } from '@platform/jobs';
import { type CompanyLogo, sendMail, withLogo } from '@platform/mailer';
import { and, eq } from 'drizzle-orm';
import { backup, pruneBackups } from '@platform/ops';
import { copyFile, mkdir, statfs } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { dailyTasks, frequentTasks, moduleJobs } from './modules.js';

const HEARTBEAT_MS = 30_000;

export async function startWorker(config: Config, logger: Logger): Promise<{ stop: () => Promise<void> }> {
  const database = connect(config.DATABASE_URL);
  const secrets = new SecretStore(database.db, config.APP_MASTER_KEY, config.APP_MASTER_KEY_PREVIOUS);
  const jobs = await startJobs(config.DATABASE_URL, (error) => logger.error({ err: error }, 'job queue error'));

  const logoOf = async (orgId: string): Promise<CompanyLogo | null> => {
    const [row] = await database.db.select({ name: organizations.name, content: organizationImages.content, type: organizationImages.type })
      .from(organizationImages).innerJoin(organizations, eq(organizations.id, organizationImages.orgId)).where(and(eq(organizationImages.orgId, orgId), eq(organizationImages.kind, 'logo')));
    return row ?? null;
  };

  const send = async (orgId: string, message: Parameters<typeof sendMail>[2]) => {
    const smtp = await readSetting<StoredSmtp>(database.db, orgId, 'smtp');
    if (!smtp) return false;
    const password = smtp.passwordRef ? await secrets.get(orgId, smtp.passwordRef) : null;
    if (smtp.passwordRef && password === null) throw new Error('The mail settings changed while sending. Try again.');
    // What happened is kept, so a mail that keeps failing is seen without anyone reading the logs.
    const outcome = async (ok: boolean, error: unknown) => writeSetting(database.db, orgId, MAIL_OUTCOME_KEY, { ok, at: new Date().toISOString(), error: ok ? null : error instanceof Error ? error.message : 'Unknown error' } satisfies MailOutcome).catch(() => undefined);
    try {
      const result = await sendMail(smtp, password, withLogo(message, await logoOf(orgId)));
      await outcome(true, null);
      return result;
    } catch (error) {
      await outcome(false, error);
      throw error;
    }
  };

  await jobs.work(MAIL_TEST, async ({ orgId, to, requestId }) => {
    let result: MailTestResult;
    const started = Date.now();
    try {
      const sent = await send(orgId, { to, subject: 'Test email', text: 'The mail settings work.' });
      if (!sent) throw new Error('SMTP is not configured');
      result = { status: 'sent', at: new Date().toISOString(), milliseconds: Date.now() - started };
    } catch (error) {
      const { code, responseCode } = (error ?? {}) as { code?: string; responseCode?: number };
      result = { status: 'failed', at: new Date().toISOString(), error: error instanceof Error ? error.message : 'Unknown error', milliseconds: Date.now() - started, ...(code || responseCode ? { code: String(code ?? responseCode) } : {}) };
      logger.warn({ requestId, err: error }, 'test email failed');
    }
    await writeSetting(database.db, orgId, 'smtp.lastTest', result);
    await audit(database.db, { orgId, actor: 'system', action: `mail.test.${result.status}`, target: to, requestId });
  });

  const context = (orgId: string) => ({
    db: database.db,
    orgId,
    secrets,
    sendMail: (message: Parameters<typeof sendMail>[2]) => send(orgId, message),
    queueLong: (moduleId: string, data: Record<string, unknown>) => jobs.send(LONG_JOB, { moduleId, orgId, data, requestId: 'scheduled' }),
  });

  const runJob = async ({ moduleId, orgId, data, requestId }: JobPayloads[typeof MODULE_JOB]) => {
    const job = moduleJobs.find((entry) => entry.moduleId === moduleId);
    await job?.run(context(orgId), data, requestId).catch((error: unknown) => logger.error({ requestId, module: moduleId, err: error }, 'module job failed'));
  };
  await jobs.work(MODULE_JOB, runJob);
  await jobs.work(LONG_JOB, runJob);

  /** The tasks of every company that has the module switched on. */
  const runTasks = async (tasks: readonly ScheduledTask[]) => {
    for (const { id: orgId } of await database.db.select({ id: organizations.id }).from(organizations)) {
      for (const task of tasks) {
        if (!(await isModuleEnabled(database.db, orgId, task.moduleId))) continue;
        // One module failing must not stop the others.
        await task
          .run(context(orgId))
          .catch((error: unknown) => logger.error({ module: task.moduleId, err: error }, 'scheduled task failed'));
      }
    }
  };
  await jobs.work(DAILY_MODULES, () => runTasks(dailyTasks));
  await jobs.schedule(DAILY_MODULES, '0 6 * * *');
  await jobs.work(FREQUENT_MODULES, () => runTasks(frequentTasks));
  await jobs.schedule(FREQUENT_MODULES, '*/15 * * * *');

  if (config.PG_BIN) {
    const directory = join(config.DATA_DIR, 'backups');
    const pg = { url: config.DATABASE_URL, binDirectory: config.PG_BIN };
    // Checked every hour: the hour and the number kept are settings, and a missed day is made up at the next check.
    await jobs.work(DAILY_BACKUP, async () => {
      const outcome = await runDueBackup(database.db, new Date(), {
        create: () => backup(pg, directory, 'daily'),
        prune: (keep) => pruneBackups(directory, 'daily', keep),
        copy: async (file, target) => {
          await mkdir(target, { recursive: true });
          await copyFile(file, join(target, basename(file)));
        },
      });
      if (outcome !== 'skipped') logger[outcome === 'done' ? 'info' : 'error']({ outcome }, 'scheduled backup');
    });
    await jobs.schedule(DAILY_BACKUP, '5 * * * *');
  } else {
    logger.warn('PG_BIN is not set: there is no daily backup');
  }

  await jobs.work(ALERTS, async () => {
    const disk = await statfs(config.DATA_DIR).then((info) => ({ free: Number(info.bavail) * Number(info.bsize), total: Number(info.blocks) * Number(info.bsize) }), () => null);
    for (const { id: orgId } of await database.db.select({ id: organizations.id }).from(organizations)) {
      await evaluateAlerts(database.db, orgId, { now: new Date(), disk, backupsEnabled: config.PG_BIN !== '' })
        .then(() => announceAlerts(database.db, orgId, async (message) => { const result = await send(orgId, message); return result !== false && result.accepted.length > 0; }))
        .catch((error: unknown) => logger.error({ err: error }, 'alert check failed'));
    }
  });
  await jobs.schedule(ALERTS, '*/5 * * * *');
  await jobs.work(RETENTION, async () => {
    const result = await runRetention(database.db, new Date(), false);
    logger.info({ auditEvents: result.organizations.reduce((sum, item) => sum + item.auditEvents, 0), sessions: result.sessions, loginAttempts: result.loginAttempts }, 'retention');
  });
  await jobs.schedule(RETENTION, '30 3 * * *');

  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  /** Retries soon while it fails: on a first run the server may still be creating the tables. */
  const beat = async () => {
    const written = await database.db
      .insert(heartbeats)
      .values({ name: 'worker' })
      .onConflictDoUpdate({ target: heartbeats.name, set: { at: new Date() } })
      .then(() => true, (error: unknown) => {
        logger.warn({ err: error }, 'heartbeat failed');
        return false;
      });
    if (!stopped) timer = setTimeout(() => void beat(), written ? HEARTBEAT_MS : 2000);
  };
  await beat();

  return {
    async stop() {
      stopped = true;
      clearTimeout(timer);
      await jobs.stop();
      await database.close();
    },
  };
}
