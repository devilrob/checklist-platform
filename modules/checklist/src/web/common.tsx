import { ApiError, Notice, TabBar } from '@platform/ui';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  const fields = error instanceof ApiError ? error.fields.join(', ') : '';
  return <Notice tone="error">{t(`checklist.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'checklist.errors.failed') })}{fields && ` (${fields})`}</Notice>;
}

const TONES = {
  good: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200',
  bad: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  warn: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  none: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
};

const TONE_OF: Record<string, keyof typeof TONES> = {
  ok: 'good', ready: 'good', sent: 'good', submitted: 'good',
  fail: 'bad', attention: 'bad', failed: 'bad', missed: 'bad',
  unverified: 'warn', pending: 'warn', sending: 'warn', not_configured: 'warn',
};

/** The state is always written; the colour only helps to find it. */
export function Badge({ state, label }: { state: string; label: string }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-medium whitespace-nowrap ${TONES[TONE_OF[state] ?? 'none']}`}>{label}</span>;
}

export const when = (value: string | null, language: string) => (value ? new Date(value).toLocaleString(language) : '—');

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    permissions.includes('checklist.run') && { to: '/checklist', label: t('checklist.run') },
    { to: '/checklist/history', label: t('checklist.history') },
    { to: '/checklist/compliance', label: t('checklist.compliance') },
    permissions.includes('checklist.manage') && { to: '/checklist/templates', label: t('checklist.templates') },
    permissions.includes('checklist.manage') && { to: '/checklist/settings', label: t('checklist.settings') },
  ].filter(Boolean) as { to: string; label: string }[];
  return (
    <TabBar
      label={t('checklist.title')} current={current} tabs={tabs.map((tab) => ({ key: tab.to, label: tab.label }))}
      link={(tab, className, active) => <Link key={tab.key} to={tab.key} className={className} aria-current={active ? 'page' : undefined}>{tab.label}</Link>}
    />
  );
}
