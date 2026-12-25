import { StatusPage as NoticeStatusPage } from '@modules/notifications/web';
import type { Me } from '@platform/contracts';
import { api, ApiError, Notice, Page, setCsrfToken, ToastProvider } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { createRootRoute, createRoute, createRouter, type AnyRoute, RouterProvider } from '@tanstack/react-router';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { IdleGuard } from './idle.js';
import { Logo, useBranding, useBrandingHead } from './pages/branding.js';
import { hasLanguageChoice } from './i18n.js';
import { webModules } from './modules.js';
import { BackupsPage } from './pages/backups.js';
import { EnrollPage, SecurityPage } from './pages/security.js';
import { HelpPage, HelpTopicPage } from './pages/help.js';
import { FirstSteps } from './pages/first-steps.js';
import { GroupsPage } from './pages/groups.js';
import { AccountsPage } from './pages/accounts.js';
import { AuditPage } from './pages/audit.js';
import { CompanyPage } from './pages/company.js';
import { LoginPage, PasswordPage, SetupPage } from './pages/gate.js';
import { MailPage } from './pages/mail.js';
import { ModulesPage } from './pages/modules.js';
import { StatusPage } from './pages/status.js';
import { NoAccess } from './pages/no-access.js';
import { coreNav, Shell } from './shell.js';

function Home({ me }: { me: Me }) {
  const { t } = useTranslation();
  return (
    <Page title={t('home.welcome', { name: me.displayName })}>
      <FirstSteps me={me} />
      <section aria-label={t('home.summary')} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {webModules.filter((module) => me.modules.includes(module.manifest.id)).flatMap((module) => (module.widgets ?? []).filter((widget) => me.permissions.includes(widget.permission)).map((widget) => <div key={`${module.manifest.id}-${widget.permission}`} className="flex empty:hidden *:flex-1">{widget.render()}</div>))}
      </section>
    </Page>
  );
}

function buildRouter(me: Me) {
  const root = createRootRoute({ component: () => <Shell me={me} /> });
  const allowed = (who: Me, permission?: string | string[]) => !permission || [permission].flat().some((entry) => who.permissions.includes(entry));
  const page = (path: string, component: () => React.ReactNode): AnyRoute => createRoute({ getParentRoute: () => root, path, component });
  const core = (path: string, component: () => React.ReactNode): AnyRoute => page(path, () => (allowed(me, coreNav.find((item) => item.path === path)?.permission) ? component() : <NoAccess />));
  const routes = [
    page('/', () => <Home me={me} />),
    page('/help', () => <HelpPage me={me} />),
    page('/help/$topic', () => <HelpTopicPage me={me} />),
    core('/reports/audit', AuditPage),
    core('/configuration/company', CompanyPage),
    core('/configuration/mail', MailPage),
    core('/configuration/accounts', AccountsPage),
    core('/configuration/groups', GroupsPage),
    page('/configuration/security', () => <SecurityPage permissions={me.permissions} />),
    core('/configuration/modules', ModulesPage),
    core('/configuration/backups', BackupsPage),
    core('/configuration/status', () => <StatusPage canClean={me.permissions.includes('system.update')} />),
    ...webModules.flatMap((module) => module.pages.map((entry) => page(entry.path, () => allowed(me, entry.needs ?? module.manifest.nav[0]?.permission) ? entry.render(me) : <NoAccess />))),
  ];
  return createRouter({ routeTree: root.addChildren(routes) });
}

function SignedIn({ me }: { me: Me }) {
  // Rebuilt only when what the account may see changes, so typing is never interrupted.
  const identity = JSON.stringify([me.id, me.permissions, me.modules, me.displayName, me.organization.name]);
  const router = useMemo(() => buildRouter(me), [identity]);
  return <RouterProvider router={router} />;
}

/** The public status page of a notice opens for anyone with the link, before any sign-in. */
const STATUS_LINK = /^\/status\/([0-9a-f]{48})\/?$/;

export function App() {
  const { t, i18n } = useTranslation();
  useBrandingHead();
  const status = STATUS_LINK.exec(window.location.pathname);
  const setup = useQuery({ queryKey: ['setup'], queryFn: () => api<{ needsSetup: boolean }>('GET', '/api/setup') });
  const me = useQuery({
    queryKey: ['me'],
    enabled: setup.data?.needsSetup === false,
    queryFn: async () => {
      const account = await api<Me>('GET', '/api/auth/me');
      setCsrfToken(account.csrfToken);
      return account;
    },
  });
  const branding = useBranding().data;
  // The company's language holds before signing in too, and on the page a notice links to.
  const locale = me.data?.organization.locale ?? branding?.locale;
  useEffect(() => {
    if (locale && !hasLanguageChoice && !localStorage.getItem('language')) void i18n.changeLanguage(locale);
  }, [locale, i18n]);

  if (status) return <NoticeStatusPage token={status[1]!} logo={<Logo branding={branding} className="h-16" />} />;
  if (setup.data?.needsSetup) return <SetupPage />;
  if (me.error instanceof ApiError && me.error.status === 401) return <LoginPage />;
  if (setup.isError || me.isError) return <Notice tone="error">{t('app.unreachable')}</Notice>;
  if (!me.data) return <p className="p-4">{t('app.loading')}</p>;
  if (me.data.mustChangePassword) return <PasswordPage />;
  if (me.data.twoFactor.required && !me.data.twoFactor.enabled) return <EnrollPage />;
  return (
    <ToastProvider closeLabel={t('common.close')}>
      <SignedIn me={me.data} />
      <IdleGuard minutes={me.data.idleMinutes} />
    </ToastProvider>
  );
}
