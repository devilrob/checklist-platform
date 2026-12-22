import { ApiError, Notice, TabBar } from '@platform/ui';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  const fields = error instanceof ApiError ? error.fields.join(', ') : '';
  return <Notice tone="error">{t(`inspections.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'inspections.errors.failed') })}{fields && ` (${fields})`}</Notice>;
}

const TONES = {
  good: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200',
  bad: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  warn: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  none: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
};

const TONE_OF: Record<string, keyof typeof TONES> = {
  ready: 'good', sent: 'good', complete: 'good',
  failed: 'bad', missed: 'bad',
  pending: 'warn', sending: 'warn', not_configured: 'warn', partial: 'warn',
};

/** The state is always written; the colour only helps to find it. */
export function Badge({ state, label }: { state: string; label: string }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-medium whitespace-nowrap ${TONES[TONE_OF[state] ?? 'none']}`}>{label}</span>;
}

/** A value of a field: its colour is a hint next to the words, never the only sign. */
export function Chip({ label, color }: { label: string; color: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      {color && <span aria-hidden="true" className="inline-block size-3 rounded-full border border-slate-400" style={{ backgroundColor: color }} />}
      {label}
    </span>
  );
}

export const when = (value: string | null, language: string) => (value ? new Date(value).toLocaleString(language) : '—');

export const temperature = (fahrenheit: number, unit: 'F' | 'C') => (unit === 'F' ? `${fahrenheit} °F` : `${Math.round((fahrenheit - 32) * 5 / 9 * 10) / 10} °C`);

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    permissions.includes('inspections.run') && { to: '/inspections', label: t('inspections.run') },
    { to: '/inspections/history', label: t('inspections.history') },
    { to: '/inspections/compliance', label: t('inspections.compliance') },
    permissions.includes('inspections.manage') && { to: '/inspections/closets', label: t('inspections.closets') },
    permissions.includes('inspections.manage') && { to: '/inspections/fields', label: t('inspections.fields') },
    permissions.includes('inspections.manage') && { to: '/inspections/settings', label: t('inspections.settings') },
  ].filter(Boolean) as { to: string; label: string }[];
  return (
    <TabBar
      label={t('inspections.title')} current={current} tabs={tabs.map((tab) => ({ key: tab.to, label: tab.label }))}
      link={(tab, className, active) => <Link key={tab.key} to={tab.key} className={className} aria-current={active ? 'page' : undefined}>{tab.label}</Link>}
    />
  );
}
