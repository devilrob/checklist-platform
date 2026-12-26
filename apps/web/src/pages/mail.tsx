import type { MailTestResult, SmtpSettings } from '@platform/contracts';
import { api, Badge, Button, Confirm, Field, Notice, Page, Pill, Step, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';

interface MailSettings {
  smtp: SmtpSettings | null;
  passwordConfigured: boolean;
  lastTest: MailTestResult | null;
}
type Security = SmtpSettings['security'];
const SECURITY: Security[] = ['starttls', 'tls', 'none'];
/** The port each kind of connection usually has. */
const PORT: Record<Security, number> = { starttls: 587, tls: 465, none: 25 };

function Server({ data, onSaved }: { data: MailSettings; onSaved: () => void }) {
  const { t } = useTranslation();
  const { smtp, passwordConfigured } = data;
  const [security, setSecurity] = useState<Security>(smtp?.security ?? 'starttls');
  const [port, setPort] = useState(String(smtp?.port ?? PORT.starttls));
  const save = useMutation({
    mutationFn: ({ password, ...values }: Record<string, string>) => api('PUT', '/api/settings/mail', { ...values, security, port: Number(port), ...(password && { password }) }),
    onSuccess: onSaved,
  });
  const forget = useMutation({ mutationFn: () => api('PUT', '/api/settings/mail', { ...smtp, password: '' }), onSuccess: onSaved });
  const choose = (next: Security) => { if (port === '' || Number(port) === PORT[security]) setPort(String(PORT[next])); setSecurity(next); };
  return (
    <form className="space-y-4" onSubmit={onSubmit((values, form) => save.mutate(values, { onSuccess: () => { (form.elements.namedItem('password') as HTMLInputElement).value = ''; } }))}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={t('mail.server')} name="host" required defaultValue={smtp?.host} placeholder="smtp.example.com" />
        <Field label={t('mail.from')} hint={t('mail.fromHint')} name="from" type="email" required defaultValue={smtp?.from} />
      </div>
      <div role="group" aria-label={t('mail.security')} className="space-y-2">
        <p className="text-sm font-medium">{t('mail.security')}</p>
        <div className="flex flex-wrap gap-2">{SECURITY.map((key) => <Pill key={key} pressed={key === security} onClick={() => choose(key)}>{t(`mail.${key}`)}</Pill>)}</div>
      </div>
      {security === 'none' && <Notice tone="error">{t('mail.plainWarning')}</Notice>}
      <div className="grid gap-3 md:grid-cols-3">
        <Field label={t('mail.port')} type="number" min={1} max={65535} required value={port} onChange={(event) => setPort(event.target.value)} />
        <Field label={t('mail.username')} hint={t('mail.usernameHint')} name="username" autoComplete="off" defaultValue={smtp?.username} />
        <Field label={t('mail.password')} name="password" type="password" autoComplete="new-password" hint={passwordConfigured ? t('mail.configured') : undefined} />
      </div>
      <ErrorNotice error={save.error ?? forget.error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" busy={save.isPending}>{t('common.save')}</Button>
        {passwordConfigured && smtp && <Confirm trigger={t('mail.remove')} title={t('mail.confirmRemove')} confirm={t('mail.remove')} cancel={t('common.cancel')} onConfirm={() => forget.mutate()} />}
      </div>
    </form>
  );
}

export function MailPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const mail = useQuery({
    queryKey: ['mail'],
    queryFn: () => api<MailSettings>('GET', '/api/settings/mail'),
    // Follows a queued test until the worker answers.
    refetchInterval: (query) => (query.state.data?.lastTest?.status === 'queued' ? 1500 : false),
  });
  const refresh = () => queries.invalidateQueries({ queryKey: ['mail'] });
  const test = useMutation({ mutationFn: (values: Record<string, string>) => api('POST', '/api/settings/mail/test', values), onSuccess: refresh });
  const data = mail.data;
  const result = data?.lastTest;
  const state = !data?.smtp ? 'missing' : result?.status === 'sent' ? 'works' : result?.status === 'failed' ? 'broken' : 'untried';
  return (
    <Page wide title={t('nav.mail')}>
      <ErrorNotice error={mail.error} />
      {data && (
        <>
          <p className="flex flex-wrap items-center gap-3 text-sm"><Badge tone={state === 'works' ? 'ok' : state === 'broken' ? 'bad' : 'warn'}>{t(`mail.state.${state}`)}</Badge>{t(`mail.stateHelp.${state}`)}</p>
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Step number={1} title={t('mail.connect')}><Server key={data.smtp ? 'saved' : 'new'} data={data} onSaved={() => { void refresh(); toast('success', t('common.saved')); }} /></Step>
            <Step number={2} title={t('mail.test')}>
              <form className="space-y-3" onSubmit={onSubmit((values) => test.mutate(values))}>
                <Field label={t('mail.to')} hint={data.smtp ? t('mail.toHint') : t('mail.saveFirst')} name="to" type="email" required disabled={!data.smtp} />
                <ErrorNotice error={test.error} />
                {result && (
                  <Notice tone={result.status === 'failed' ? 'error' : result.status === 'sent' ? 'success' : 'info'}>
                    {t(`mail.${result.status}`, { error: result.error })}{result.milliseconds !== undefined && ` (${result.milliseconds} ms${result.code ? `, ${result.code}` : ''})`}
                  </Notice>
                )}
                <Button type="submit" variant="secondary" disabled={!data.smtp} busy={test.isPending || result?.status === 'queued'}>{t('mail.test')}</Button>
              </form>
            </Step>
          </div>
        </>
      )}
    </Page>
  );
}
