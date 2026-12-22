import { ApiError, Notice, TabBar } from '@platform/ui';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  const fields = error instanceof ApiError ? error.fields.join(', ') : '';
  return <Notice tone="error">{t(`notifications.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'notifications.errors.failed') })}{fields && ` (${fields})`}</Notice>;
}

const TONES = {
  good: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200',
  bad: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  warn: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  none: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
};
const TONE_OF: Record<string, keyof typeof TONES> = {
  sent: 'good', resolved: 'good', closed: 'good', completed: 'good',
  failed: 'bad', cancelled: 'bad',
  pending: 'warn', sending: 'warn', not_configured: 'warn', investigating: 'warn', identified: 'warn', monitoring: 'warn', in_progress: 'warn',
};

/** The state is always written; the colour only helps to find it. */
export function Badge({ state, label }: { state: string; label: string }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-medium whitespace-nowrap ${TONES[TONE_OF[state] ?? 'none']}`}>{label}</span>;
}

export const when = (value: string | null, language: string) => (value ? new Date(value).toLocaleString(language) : '—');

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    { to: '/notifications', label: t('notifications.list') },
    permissions.includes('notifications.send') && { to: '/notifications/new', label: t('notifications.new') },
    permissions.includes('notifications.manage') && { to: '/notifications/templates', label: t('notifications.templates') },
    permissions.includes('notifications.manage') && { to: '/notifications/settings', label: t('notifications.settings') },
  ].filter(Boolean) as { to: string; label: string }[];
  return (
    <TabBar
      label={t('notifications.title')} current={current} tabs={tabs.map((tab) => ({ key: tab.to, label: tab.label }))}
      link={(tab, className, active) => <Link key={tab.key} to={tab.key} className={className} aria-current={active ? 'page' : undefined}>{tab.label}</Link>}
    />
  );
}

export const addresses = (value: string) => value.split(/[\s,;]+/).filter(Boolean);

/** The notice as the recipients will see it, in a frame that runs nothing. */
export function Frame({ html, title }: { html: string; title: string }) {
  return <iframe title={title} sandbox="" srcDoc={html} className="h-96 w-full rounded border border-slate-300 bg-white dark:border-slate-700" />;
}
