import { ApiError, Badge as Mark, Notice, TabBar } from '@platform/ui';
import { Link } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  const fields = error instanceof ApiError ? error.fields.join(', ') : '';
  return <Notice tone="error">{t(`checklist.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'checklist.errors.failed') })}{fields && ` (${fields})`}</Notice>;
}

const TONE_OF: Record<string, ComponentProps<typeof Mark>['tone']> = {
  ok: 'ok', ready: 'ok', sent: 'ok', submitted: 'ok',
  fail: 'bad', attention: 'bad', failed: 'bad', missed: 'bad', late: 'bad',
  unverified: 'warn', pending: 'warn', sending: 'warn', not_configured: 'warn', todo: 'warn', started: 'warn',
};

/** The state is always written; the colour only helps to find it. */
export const Badge = ({ state, label }: { state: string; label: string }) => <Mark tone={TONE_OF[state] ?? 'neutral'}>{label}</Mark>;

export const when = (value: string | null, language: string) => (value ? new Date(value).toLocaleString(language) : '—');

/** A calendar day in words; noon keeps it the same day in every time zone. */
export const dayName = (day: string, language: string) => new Date(`${day}T12:00:00`).toLocaleDateString(language, { weekday: 'long', day: 'numeric', month: 'long' });

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
export const WORKING_DAYS = [1, 2, 3, 4, 5];
export const sameDays = (one: number[], other: number[]) => one.length === other.length && other.every((day) => one.includes(day));

/** When a checklist is due, as someone would say it. */
export function scheduleText(t: ReturnType<typeof useTranslation>['t'], { days, dueTime }: { days: number[]; dueTime: string | null }): string {
  if (!days.length) return t('checklist.when.needed');
  const names = t('checklist.weekdays', { returnObjects: true }) as string[];
  const text = sameDays(days, EVERY_DAY) ? t('checklist.when.every') : sameDays(days, WORKING_DAYS) ? t('checklist.when.working') : days.map((day) => names[day]).join(', ');
  return dueTime ? `${text} · ${t('checklist.when.before', { time: dueTime })}` : text;
}

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    permissions.includes('checklist.run') && { to: '/checklist', label: t('checklist.today') },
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
