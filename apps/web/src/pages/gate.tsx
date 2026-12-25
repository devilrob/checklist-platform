import { PASSWORD_MIN_LENGTH } from '@platform/contracts';
import { api, ApiError, Button, Field, Icon } from '@platform/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';
import { switchLanguage, switchTheme } from '../preferences.js';
import { Logo, useBranding } from './branding.js';

/** The screens before the application: one card in the middle with the company above it. */
export function Centered({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  const branding = useBranding().data;
  return (
    <div className="flex min-h-screen flex-col items-center p-4">
      <main className="my-auto w-full max-w-md space-y-6 py-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <Logo branding={branding} className="h-20" />
          {branding?.name && <p className="text-lg font-semibold">{branding.name}</p>}
        </div>
        <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-2xl font-semibold">{title}</h1>
          {children}
        </section>
        <div className="flex justify-center gap-2">
          <Button variant="secondary" onClick={switchLanguage}><Icon name="language" />{t('nav.language')}</Button>
          <Button variant="secondary" onClick={switchTheme}><Icon name="theme" />{t('nav.theme')}</Button>
        </div>
      </main>
      {branding?.name && <footer className="text-center text-xs text-slate-600 dark:text-slate-400">{t('nav.footer', { year: new Date().getFullYear(), company: branding.name, version: branding.version })}</footer>}
    </div>
  );
}

const WIDE = 'w-full justify-center py-2.5';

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
        <Button type="submit" className={WIDE} busy={setup.isPending}>{t('setup.create')}</Button>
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
  const directory = useBranding().data?.directory ?? false;
  const [shown, setShown] = useState(false);
  const [asked, setAsked] = useState(false);
  useEffect(() => { if (needsCode) setAsked(true); }, [needsCode]);
  return (
    <Centered title={t('auth.signIn')}>
      {directory && <p className="text-sm">{t('auth.directoryHelp')}</p>}
      <form className="space-y-4" onSubmit={onSubmit((values) => login.mutate(values))}>
        <Field key={String(directory)} label={t(directory ? 'auth.userOrEmail' : 'auth.email')} name="email" type={directory ? 'text' : 'email'} required autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} />
        <div className="space-y-2">
          <Field label={t('auth.password')} name="password" type={shown ? 'text' : 'password'} required autoComplete="current-password" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={shown} onChange={(event) => setShown(event.target.checked)} />{t('auth.show')}</label>
        </div>
        {asked && <Field label={t('twoFactor.code')} name="code" required inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} />}
        {!needsCode && <ErrorNotice error={login.error} />}
        <Button type="submit" className={WIDE} busy={login.isPending}>{t('auth.signIn')}</Button>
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
        <Button type="submit" className={WIDE} busy={change.isPending}>{t('auth.change')}</Button>
      </form>
    </Centered>
  );
}
