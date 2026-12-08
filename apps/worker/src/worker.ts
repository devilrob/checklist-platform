import type { MailTestResult, StoredSmtp } from '@platform/contracts';
import { audit, type Config, type Logger, readSetting, SecretStore, writeSetting } from '@platform/core';
import { connect, heartbeats } from '@platform/db';
import { DAILY_BACKUP, MAIL_TEST, startJobs } from '@platform/jobs';
import { sendMail } from '@platform/mailer';
import { backup, pruneBackups } from '@platform/ops';
import { join } from 'node:path';

const HEARTBEAT_MS = 30_000;
const DAILY_BACKUPS_KEPT = 14;

export async function startWorker(config: Config, logger: Logger): Promise<{ stop: () => Promise<void> }> {
  const database = connect(config.DATABASE_URL);
  const secrets = new SecretStore(database.db, config.APP_MASTER_KEY, config.APP_MASTER_KEY_PREVIOUS);
  const jobs = await startJobs(config.DATABASE_URL, (error) => logger.error({ err: error }, 'job queue error'));

  await jobs.work(MAIL_TEST, async ({ orgId, to, requestId }) => {
    let result: MailTestResult;
    try {
      const smtp = await readSetting<StoredSmtp>(database.db, orgId, 'smtp');
      if (!smtp) throw new Error('SMTP is not configured');
      const password = smtp.passwordRef ? await secrets.get(orgId, smtp.passwordRef) : null;
      if (smtp.passwordRef && password === null) throw new Error('The mail settings changed while sending. Try again.');
      await sendMail(smtp, password, {
        to,
        subject: 'Test email',
        text: 'The mail settings work.',
      });
      result = { status: 'sent', at: new Date().toISOString() };
    } catch (error) {
      result = { status: 'failed', at: new Date().toISOString(), error: error instanceof Error ? error.message : 'Unknown error' };
      logger.warn({ requestId, err: error }, 'test email failed');
    }
    await writeSetting(database.db, orgId, 'smtp.lastTest', result);
    await audit(database.db, { orgId, actor: 'system', action: `mail.test.${result.status}`, target: to, requestId });
  });

  if (config.PG_BIN) {
    const directory = join(config.DATA_DIR, 'backups');
    await jobs.work(DAILY_BACKUP, async () => {
      const file = await backup({ url: config.DATABASE_URL, binDirectory: config.PG_BIN }, directory, 'daily');
      await pruneBackups(directory, 'daily', DAILY_BACKUPS_KEPT);
      logger.info({ file }, 'daily backup written');
    });
    await jobs.schedule(DAILY_BACKUP, '0 2 * * *');
  } else {
    logger.warn('PG_BIN is not set: there is no daily backup');
  }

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
