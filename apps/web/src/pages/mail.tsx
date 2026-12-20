import type { MailTestResult, SmtpSettings } from '@platform/contracts';
import { api, Button, Card, Field, Notice, Page, Select } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';

interface MailSettings {
  smtp: SmtpSettings | null;
  passwordConfigured: boolean;
  lastTest: MailTestResult | null;
}

export function MailPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const mail = useQuery({
    queryKey: ['mail'],
    queryFn: () => api<MailSettings>('GET', '/api/settings/mail'),
    // Follows a queued test until the worker answers.
    refetchInterval: (query) => (query.state.data?.lastTest?.status === 'queued' ? 1500 : false),
  });
  const refresh = () => queries.invalidateQueries({ queryKey: ['mail'] });
  const save = useMutation({
    mutationFn: ({ password, removePassword, port, ...values }: Record<string, string>) =>
      api('PUT', '/api/settings/mail', {
        ...values,
        port: Number(port),
        ...(removePassword ? { password: '' } : password ? { password } : {}),
      }),
    onSuccess: refresh,
  });
  const test = useMutation({
    mutationFn: (values: Record<string, string>) => api('POST', '/api/settings/mail/test', values),
    onSuccess: refresh,
  });
  const data = mail.data;
  const result = data?.lastTest;

  return (
    <Page title={t('nav.mail')}>
      <div className="max-w-2xl space-y-4">
      <ErrorNotice error={mail.error} />
      {data?.smtp?.security === 'none' && <Notice tone="error">{t('mail.plainWarning')}</Notice>}
      {data && (
        <>
          <Card>
            <form
              className="space-y-3"
              onSubmit={onSubmit((values, form) => {
                save.mutate(values);
                (form.elements.namedItem('password') as HTMLInputElement).value = '';
              })}
            >
              <Field label={t('mail.server')} name="host" required defaultValue={data.smtp?.host} />
              <Field label={t('mail.port')} name="port" type="number" min={1} max={65535} required defaultValue={data.smtp?.port ?? 587} />
              <Select label={t('mail.security')} name="security" defaultValue={data.smtp?.security ?? 'starttls'}>
                <option value="starttls">{t('mail.starttls')}</option>
                <option value="tls">{t('mail.tls')}</option>
                <option value="none">{t('mail.none')}</option>
              </Select>
              <Field label={t('mail.username')} name="username" autoComplete="off" defaultValue={data.smtp?.username} />
              <Field label={t('mail.password')} name="password" type="password" autoComplete="new-password" hint={data.passwordConfigured ? t('mail.configured') : undefined} />
              {data.passwordConfigured && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="removePassword" /> {t('mail.remove')}
                </label>
              )}
              <Field label={t('mail.from')} name="from" type="email" required defaultValue={data.smtp?.from} />
              <ErrorNotice error={save.error} />
              {save.isSuccess && <Notice tone="success">{t('common.saved')}</Notice>}
              <Button type="submit" disabled={save.isPending}>{t('common.save')}</Button>
            </form>
          </Card>
          <Card title={t('mail.test')}>
            <form className="space-y-3" onSubmit={onSubmit((values) => test.mutate(values))}>
              <Field label={t('mail.to')} name="to" type="email" required />
              <ErrorNotice error={test.error} />
              {result && (
                <Notice tone={result.status === 'failed' ? 'error' : result.status === 'sent' ? 'success' : 'info'}>
                  {t(`mail.${result.status}`, { error: result.error })}{result.milliseconds !== undefined && ` (${result.milliseconds} ms${result.code ? `, ${result.code}` : ''})`}
                </Notice>
              )}
              <Button type="submit" variant="secondary" disabled={test.isPending}>{t('mail.test')}</Button>
            </form>
          </Card>
        </>
      )}
      </div>
    </Page>
  );
}
