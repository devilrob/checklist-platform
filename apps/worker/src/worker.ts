import type { MailTestResult, StoredSmtp } from '@platform/contracts';
import { audit, type Config, type Logger, readSetting, SecretStore, writeSetting } from '@platform/core';
import { connect } from '@platform/db';
import { MAIL_TEST, startJobs } from '@platform/jobs';
import { sendMail } from '@platform/mailer';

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

  return {
    async stop() {
      await jobs.stop();
      await database.close();
    },
  };
}
