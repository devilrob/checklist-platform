import { PASSWORD_MIN_LENGTH } from '@platform/contracts';
import { api, ApiError, Button, Card, Field } from '@platform/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';
import { Logo, useBranding } from './branding.js';

function Centered({ title, children }: { title: string; children: ReactNode }) {
  const branding = useBranding().data;
  return (
    <main className="mx-auto mt-10 max-w-md space-y-4 p-4">
      <Logo branding={branding} className="h-14 w-auto" />
      {branding?.name && <p className="text-sm font-medium">{branding.name}</p>}
      <h1 className="text-2xl font-semibold">{title}</h1>
      <Card>{children}</Card>
    </main>
  );
}

export function SetupPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const setup = useMutation({
    mutationFn: (values: Record<string, string>) => api('POST', '/api/setup', values),
    onSuccess: () => queries.invalidateQueries(),
  });
  return (
    <Centered title={t('setup.title')}>
      <p className="text-sm">{t('setup.intro')}</p>
      <form className="space-y-3" onSubmit={onSubmit((values) => setup.mutate(values))}>
        <Field label={t('setup.code')} name="code" required autoComplete="off" />
        <Field label={t('setup.organization')} name="organizationName" required />
        <Field label={t('setup.name')} name="displayName" required autoComplete="name" />
        <Field label={t('auth.email')} name="email" type="email" required autoComplete="username" />
        <Field label={t('auth.password')} hint={t('auth.hint')} name="password" type="password" required minLength={PASSWORD_MIN_LENGTH} autoComplete="new-password" />
        <ErrorNotice error={setup.error} />
        <Button type="submit" disabled={setup.isPending}>{t('setup.create')}</Button>
      </form>
    </Centered>
  );
}

export function LoginPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const login = useMutation({
    mutationFn: (values: Record<string, string>) => api('POST', '/api/auth/login', values),
    onSuccess: () => queries.resetQueries(),
  });
  const needsCode = login.error instanceof ApiError && login.error.code === 'totp_required';
  const [asked, setAsked] = useState(false);
  useEffect(() => { if (needsCode) setAsked(true); }, [needsCode]);
  return (
    <Centered title={t('auth.signIn')}>
      <form className="space-y-3" onSubmit={onSubmit((values) => login.mutate(values))}>
        <Field label={t('auth.email')} name="email" type="email" required autoComplete="username" />
        <Field label={t('auth.password')} name="password" type="password" required autoComplete="current-password" />
        {asked && <Field label={t('twoFactor.code')} name="code" required inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} />}
        {!needsCode && <ErrorNotice error={login.error} />}
        <Button type="submit" disabled={login.isPending}>{t('auth.signIn')}</Button>
      </form>
    </Centered>
  );
}

export function PasswordPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const change = useMutation({
    mutationFn: (values: Record<string, string>) => api('POST', '/api/auth/password', values),
    onSuccess: () => queries.invalidateQueries(),
  });
  return (
    <Centered title={t('auth.change')}>
      <p className="text-sm">{t('auth.mustChange')}</p>
      <form className="space-y-3" onSubmit={onSubmit((values) => change.mutate(values))}>
        <Field label={t('auth.current')} name="currentPassword" type="password" required autoComplete="current-password" />
        <Field label={t('auth.next')} hint={t('auth.hint')} name="newPassword" type="password" required minLength={PASSWORD_MIN_LENGTH} autoComplete="new-password" />
        <ErrorNotice error={change.error} />
        <Button type="submit" disabled={change.isPending}>{t('auth.change')}</Button>
      </form>
    </Centered>
  );
}
