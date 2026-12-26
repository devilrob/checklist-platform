import { api, Button, Card, Field, Page, SectionNav } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';
import { DirectoryGroups, DirectorySection } from './directory.js';
import { Centered } from './gate.js';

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


export function SecurityPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const asked = (useSearch({ strict: false }) as { section?: string }).section;
  const canManage = permissions.includes('settings.manage');
  const canGroups = permissions.includes('groups.manage');
  const sections = ['mine', ...(canManage ? ['everyone'] : []), ...(canManage || canGroups ? ['directory'] : [])];
  const section = sections.find((key) => key === asked) ?? 'mine';
  return (
    <Page wide title={t('nav.security')}>
      <div className="flex flex-col gap-4 md:flex-row md:gap-6">
        {sections.length > 1 && <SectionNav label={t('nav.security')} sections={sections.map((key) => ({ key, label: t(`security.${key}`) }))} current={section} onChange={(key) => void navigate({ to: '/configuration/security', search: { section: key } as never })} />}
        <div className="min-w-0 flex-1">
          {section === 'mine' && <TwoFactorCard />}
          {section === 'everyone' && <PolicyCard />}
          {section === 'directory' && (canManage ? <DirectorySection canGroups={canGroups} /> : <DirectoryGroups />)}
        </div>
      </div>
    </Page>
  );
}

/** Shown alone to an account that has to set it up before doing anything else. */
export function EnrollPage() {
  const { t } = useTranslation();
  return (
    <Centered title={t('twoFactor.title')}>
      <p className="text-sm">{t('twoFactor.mustEnroll')}</p>
      <TwoFactorCard />
    </Centered>
  );
}
