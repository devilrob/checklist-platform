import type { Me, NavGroup } from '@platform/contracts';
import { api, Button, Icon, type IconName } from '@platform/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { webModules } from './modules.js';
import { Logo, useBranding } from './pages/branding.js';
import { topicOf } from './pages/help.js';

const GROUPS: NavGroup[] = ['home', 'operations', 'communications', 'users', 'assets', 'knowledge', 'reports', 'configuration'];

/** The icon of an entry; entries without their own fall back to the icon of their group. */
const ENTRY_ICONS: Record<string, IconName> = {
  '/network': 'network', '/inspections': 'inspections', '/notifications': 'bell', '/provisioning': 'userPlus', '/printers': 'printer', '/inventory': 'assets',
  '/help': 'help', '/reports/audit': 'reports', '/configuration/company': 'company', '/configuration/mail': 'communications', '/configuration/security': 'shield',
  '/configuration/accounts': 'users', '/configuration/groups': 'users', '/configuration/modules': 'modules', '/configuration/backups': 'backup', '/configuration/status': 'pulse',
};

export interface NavItem {
  group: NavGroup;
  path: string;
  labelKey: string;
  permission?: string;
}

export const coreNav: NavItem[] = [
  { group: 'home', path: '/', labelKey: 'nav.home' },
  { group: 'knowledge', path: '/help', labelKey: 'nav.help' },
  { group: 'reports', path: '/reports/audit', labelKey: 'nav.audit', permission: 'audit.read' },
  { group: 'configuration', path: '/configuration/company', labelKey: 'nav.company', permission: 'settings.manage' },
  { group: 'configuration', path: '/configuration/mail', labelKey: 'nav.mail', permission: 'settings.manage' },
  { group: 'configuration', path: '/configuration/security', labelKey: 'nav.security' },
  { group: 'configuration', path: '/configuration/accounts', labelKey: 'nav.accounts', permission: 'users.manage' },
  { group: 'configuration', path: '/configuration/groups', labelKey: 'nav.groups', permission: 'groups.manage' },
  { group: 'configuration', path: '/configuration/modules', labelKey: 'nav.modules', permission: 'settings.manage' },
  { group: 'configuration', path: '/configuration/backups', labelKey: 'nav.backups', permission: 'settings.manage' },
  { group: 'configuration', path: '/configuration/status', labelKey: 'nav.status', permission: 'settings.manage' },
];

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('') || '?';

export function Shell({ me }: { me: Me }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);
  const branding = useBranding().data;
  useEffect(() => setOpen(false), [path]);

  const items: NavItem[] = [
    ...coreNav,
    ...webModules.filter((module) => me.modules.includes(module.manifest.id)).flatMap((module) => module.manifest.nav),
  ].filter((item) => !item.permission || me.permissions.includes(item.permission));

  const signOut = async () => {
    await api('POST', '/api/auth/logout').catch(() => {});
    await queries.resetQueries();
  };
  const switchLanguage = () => {
    const next = i18n.language === 'es' ? 'en' : 'es';
    localStorage.setItem('language', next);
    void i18n.changeLanguage(next);
  };
  const switchTheme = () => {
    const dark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  };

  return (
    <div className="min-h-screen print:block md:grid md:grid-cols-[15rem_1fr]">
      <a href="#content" className="sr-only focus:not-sr-only">{t('nav.skip')}</a>
      <header className="print:hidden border-b border-slate-200 bg-white p-3 md:border-r md:border-b-0 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2">
            <Logo branding={branding} className="h-8 w-auto" />
            <strong className="truncate">{me.organization.name}</strong>
          </span>
          <Button variant="secondary" className="md:hidden" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{t('nav.menu')}</Button>
        </div>
        <div id="menu" className={`${open ? 'block' : 'hidden'} md:block`}>
          <nav aria-label={t('nav.menu')} className="mt-3 space-y-3">
            {GROUPS.map((group) => {
              const entries = items.filter((item) => item.group === group);
              if (entries.length === 0) return null;
              return (
                <div key={group}>
                  {group !== 'home' && <p className="px-2 text-xs font-semibold text-slate-500 uppercase dark:text-slate-400">{t(`nav.${group}`)}</p>}
                  {entries.map((item) => (
                    <Link
                      key={item.path}
                      to={item.path}
                      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                      activeProps={{ className: 'bg-slate-100 font-semibold dark:bg-slate-800' }}
                      activeOptions={{ exact: item.path === '/', includeSearch: false }}
                    >
                      <Icon name={ENTRY_ICONS[item.path] ?? group} />
                      {t(item.labelKey)}
                    </Link>
                  ))}
                </div>
              );
            })}
          </nav>
          <details className="group relative mt-4 border-t border-slate-200 pt-3 text-sm dark:border-slate-800">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-900 dark:bg-blue-950 dark:text-blue-100">{initials(me.displayName)}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{me.displayName}</span>
              <span aria-hidden="true">▾</span>
            </summary>
            <div className="mt-1 space-y-1">
              <Button variant="secondary" className="w-full justify-start" onClick={switchLanguage}><Icon name="language" />{t('nav.language')}</Button>
              <Button variant="secondary" className="w-full justify-start" onClick={switchTheme}><Icon name="theme" />{t('nav.theme')}</Button>
              <Button variant="secondary" className="w-full justify-start" onClick={() => void signOut()}><Icon name="signOut" />{t('nav.signOut')}</Button>
            </div>
          </details>
        </div>
      </header>
      <div className="flex min-w-0 flex-col p-4 print:block">
        <main id="content" className="flex-1">
          {topicOf(path) && <p className="mb-2 text-right text-sm"><Link to="/help/$topic" params={{ topic: topicOf(path)! }} className="underline">{t('help.how')}</Link></p>}
          <Outlet />
        </main>
        <footer className="print:hidden mt-8 border-t border-slate-200 pt-3 text-center text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">{t('nav.footer', { year: new Date().getFullYear(), company: me.organization.name, version: branding?.version ?? '' })}</footer>
      </div>
    </div>
  );
}
