import { api, Button, Card, Field, Notice, Page } from '@platform/ui';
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
  const policy = useQuery({ queryKey: ['security'], queryFn: () => api<{ requireTwoFactor: boolean }>('GET', '/api/security') });
  const save = useMutation({ mutationFn: (requireTwoFactor: boolean) => api('PUT', '/api/security', { requireTwoFactor }), onSuccess: () => void queries.invalidateQueries() });
  if (!policy.data) return null;
  return (
    <Card title={t('twoFactor.policy')}>
      <ErrorNotice error={save.error} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={policy.data.requireTwoFactor} disabled={save.isPending} onChange={(event) => save.mutate(event.target.checked)} />
        {t('twoFactor.require')}
      </label>
      <p className="text-sm opacity-80">{t('twoFactor.requireHelp')}</p>
    </Card>
  );
}

export function SecurityPage({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation();
  return (
    <Page title={t('nav.security')}>
      <TwoFactorCard />
      {canManage && <PolicyCard />}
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
