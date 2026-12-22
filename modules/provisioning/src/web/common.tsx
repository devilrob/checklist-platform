import { api, ApiError, Notice, TabBar } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export interface Config { mode: 'simulated' | 'live'; reading: boolean; upnSuffix: string; defaultOu: string; company: string; cloud: boolean; ready: boolean }
export const useConfig = () => useQuery({ queryKey: ['provisioning', 'config'], queryFn: () => api<Config>('GET', '/api/provisioning/config'), staleTime: 30_000 });

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  const fields = error instanceof ApiError ? error.fields.join(', ') : '';
  return <Notice tone="error">{t(`provisioning.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'provisioning.errors.failed') })}{fields && ` (${fields})`}</Notice>;
}

/** Whether changes are real is always said at the top, never left to be guessed. */
export function ModeBanner({ mode }: { mode: Config['mode'] }) {
  const { t } = useTranslation();
  return <Notice tone={mode === 'live' ? 'info' : 'success'}>{t(mode === 'live' ? 'provisioning.liveBanner' : 'provisioning.simulatedBanner')}</Notice>;
}

const TONES = {
  good: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200',
  bad: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  warn: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  none: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
};
const TONE_OF: Record<string, keyof typeof TONES> = { created: 'good', applied: 'good', failed: 'bad', cancelled: 'bad', partial: 'warn', creating: 'warn', waiting: 'warn', applying: 'warn' };

/** The state is always written; the colour only helps to find it. */
export function Badge({ state, label }: { state: string; label: string }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-medium whitespace-nowrap ${TONES[TONE_OF[state] ?? 'none']}`}>{label}</span>;
}

export const when = (value: string | null, language: string) => (value ? new Date(value).toLocaleString(language) : '—');

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    { to: '/provisioning', label: t('provisioning.list') },
    permissions.includes('provisioning.create') && { to: '/provisioning/new', label: t('provisioning.new') },
    permissions.includes('provisioning.review') && { to: '/provisioning/membership', label: t('provisioning.membership') },
    permissions.includes('provisioning.manage') && { to: '/provisioning/activity', label: t('provisioning.activity') },
    permissions.includes('provisioning.manage') && { to: '/provisioning/health', label: t('provisioning.health') },
    permissions.includes('provisioning.manage') && { to: '/provisioning/settings', label: t('provisioning.settings') },
  ].filter(Boolean) as { to: string; label: string }[];
  return (
    <TabBar
      label={t('provisioning.title')} current={current} tabs={tabs.map((tab) => ({ key: tab.to, label: tab.label }))}
      link={(tab, className, active) => <Link key={tab.key} to={tab.key} className={className} aria-current={active ? 'page' : undefined}>{tab.label}</Link>}
    />
  );
}
