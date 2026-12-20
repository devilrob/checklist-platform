import { api, Button, Card, Field, Notice, Page, Select } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';

interface State { enabled: boolean; required: boolean }

/** The authenticator app of the signed-in account: set up, check with a code, turn off. */
export function TwoFactorCard() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const state = useQuery({ queryKey: ['2fa'], queryFn: () => api<State>('GET', '/api/auth/2fa') });
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [image, setImage] = useState('');
  useEffect(() => { if (setup) void QRCode.toDataURL(setup.uri, { margin: 1, width: 192 }).then(setImage); else setImage(''); }, [setup]);
  const refresh = () => { setSetup(null); void queries.invalidateQueries(); };
  const start = useMutation({ mutationFn: (values: Record<string, string>) => api<{ secret: string; uri: string }>('POST', '/api/auth/2fa/setup', values), onSuccess: setSetup });
  const enable = useMutation({ mutationFn: (values: Record<string, string>) => api('POST', '/api/auth/2fa/enable', values), onSuccess: refresh });
  const disable = useMutation({ mutationFn: (values: Record<string, string>) => api('POST', '/api/auth/2fa/disable', values), onSuccess: refresh });
  if (!state.data) return null;
  return (
    <Card title={t('twoFactor.title')}>
      <p className="text-sm" role="status">{t(state.data.enabled ? 'twoFactor.on' : 'twoFactor.off')}</p>
      <ErrorNotice error={start.error ?? enable.error ?? disable.error} />
      {!state.data.enabled && !setup && (
        <form className="space-y-3" onSubmit={onSubmit((values) => start.mutate(values))}>
          <p className="text-sm">{t('twoFactor.help')}</p>
          <Field label={t('twoFactor.password')} name="password" type="password" required autoComplete="current-password" />
          <Button type="submit" disabled={start.isPending}>{t('twoFactor.start')}</Button>
        </form>
      )}
      {setup && (
        <form className="space-y-3" onSubmit={onSubmit((values) => enable.mutate(values))}>
          <p className="text-sm">{t('twoFactor.scan')}</p>
          {image && <img src={image} alt={t('twoFactor.qr')} width={192} height={192} />}
          <p className="text-sm">{t('twoFactor.secret')}: <code>{setup.secret}</code></p>
          <Field label={t('twoFactor.code')} name="code" required inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} />
          <Button type="submit" disabled={enable.isPending}>{t('twoFactor.enable')}</Button>
        </form>
      )}
      {state.data.enabled && !state.data.required && (
        <form className="space-y-3" onSubmit={onSubmit((values) => disable.mutate(values))}>
          <Field label={t('twoFactor.password')} name="password" type="password" required autoComplete="current-password" />
          <Field label={t('twoFactor.code')} name="code" required inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} />
          <Button type="submit" variant="secondary" disabled={disable.isPending}>{t('twoFactor.disable')}</Button>
        </form>
      )}
    </Card>
  );
}

/** What the organization demands of every account. */
function PolicyCard() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const policy = useQuery({ queryKey: ['security'], queryFn: () => api<{ requireTwoFactor: boolean; idleMinutes: number }>('GET', '/api/security') });
  const save = useMutation({ mutationFn: (changes: { requireTwoFactor?: boolean; idleMinutes?: number }) => api('PUT', '/api/security', { requireTwoFactor: policy.data!.requireTwoFactor, ...changes }), onSuccess: () => void queries.invalidateQueries() });
  if (!policy.data) return null;
  return (
    <Card title={t('twoFactor.policy')}>
      <ErrorNotice error={save.error} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={policy.data.requireTwoFactor} disabled={save.isPending} onChange={(event) => save.mutate({ requireTwoFactor: event.target.checked })} />
        {t('twoFactor.require')}
      </label>
      <p className="text-sm opacity-80">{t('twoFactor.requireHelp')}</p>
      <form className="flex flex-wrap items-end gap-2" onSubmit={onSubmit((values) => save.mutate({ idleMinutes: Number(values.idleMinutes) }))}>
        <Field label={t('twoFactor.idle')} hint={t('twoFactor.idleHint')} name="idleMinutes" type="number" min={5} max={480} defaultValue={policy.data.idleMinutes} required />
        <Button type="submit" disabled={save.isPending}>{t('common.save')}</Button>
      </form>
    </Card>
  );
}

interface Directory { enabled: boolean; controller: string; port: number | null; security: 'ldaps' | 'starttls' | 'none'; baseDn: string; bindUser: string; caCertificate: string | null; bindPasswordSet: boolean }

/** Sign-in with the company directory: where it is, how the connection is protected, and the account that looks people up. */
function DirectoryCard() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const settings = useQuery({ queryKey: ['directory-login'], queryFn: () => api<Directory>('GET', '/api/directory-login') });
  const save = useMutation({
    mutationFn: (values: Record<string, string>) => api('PUT', '/api/directory-login', {
      enabled: values.enabled === 'yes', controller: values.controller, port: values.port ? Number(values.port) : null, security: values.security,
      baseDn: values.baseDn, bindUser: values.bindUser, caCertificate: values.caCertificate || null, ...(values.bindPassword && { bindPassword: values.bindPassword }),
    }),
    onSuccess: () => void queries.invalidateQueries({ queryKey: ['directory-login'] }),
  });
  const test = useMutation({ mutationFn: () => api<{ ok: boolean; reason?: string }>('POST', '/api/directory-login/test') });
  const current = settings.data;
  if (!current) return null;
  return (
    <Card title={t('directory.title')}>
      <p className="text-sm">{t('directory.help')}</p>
      <ErrorNotice error={save.error ?? test.error} />
      {current.security === 'none' && <Notice tone="error">{t('directory.plainWarning')}</Notice>}
      {test.data && <Notice tone={test.data.ok ? 'success' : 'error'}>{test.data.ok ? t('directory.testOk') : t(`directory.reason.${test.data.reason}`)}</Notice>}
      <form className="space-y-3" onSubmit={onSubmit((values) => save.mutate(values))}>
        <Select label={t('directory.enabled')} name="enabled" defaultValue={current.enabled ? 'yes' : 'no'}>
          <option value="no">{t('common.no')}</option>
          <option value="yes">{t('common.yes')}</option>
        </Select>
        <Field label={t('directory.controller')} name="controller" defaultValue={current.controller} />
        <Field label={t('directory.port')} name="port" type="number" min={1} max={65535} defaultValue={current.port ?? ''} />
        <Select label={t('directory.security')} name="security" defaultValue={current.security}>
          <option value="ldaps">LDAPS</option>
          <option value="starttls">StartTLS</option>
          <option value="none">{t('directory.plain')}</option>
        </Select>
        <Field label={t('directory.baseDn')} name="baseDn" defaultValue={current.baseDn} />
        <Field label={t('directory.bindUser')} name="bindUser" defaultValue={current.bindUser} />
        <Field label={t('directory.bindPassword')} hint={current.bindPasswordSet ? t('directory.kept') : undefined} name="bindPassword" type="password" autoComplete="new-password" />
        <Field label={t('directory.certificate')} name="caCertificate" defaultValue={current.caCertificate ?? ''} />
        <div className="flex gap-2">
          <Button type="submit" busy={save.isPending}>{t('directory.save')}</Button>
          <Button type="button" variant="secondary" busy={test.isPending} onClick={() => test.mutate()}>{t('directory.test')}</Button>
        </div>
      </form>
    </Card>
  );
}

export function SecurityPage({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation();
  return (
    <Page title={t('nav.security')}>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <TwoFactorCard />
        {canManage && <PolicyCard />}
      </div>
      {canManage && <DirectoryCard />}
    </Page>
  );
}

/** Shown alone to an account that has to set it up before doing anything else. */
export function EnrollPage() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <Notice tone="info">{t('twoFactor.mustEnroll')}</Notice>
      <TwoFactorCard />
    </main>
  );
}
