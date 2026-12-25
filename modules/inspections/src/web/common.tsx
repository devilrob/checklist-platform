import { ApiError, Badge as Mark, Notice, TabBar } from '@platform/ui';
import { Link } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReadingKind } from '../model.js';

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  const fields = error instanceof ApiError ? error.fields.join(', ') : '';
  return <Notice tone="error">{t(`inspections.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'inspections.errors.failed') })}{fields && ` (${fields})`}</Notice>;
}

const TONE_OF: Record<string, ComponentProps<typeof Mark>['tone']> = {
  ready: 'ok', sent: 'ok',
  failed: 'bad', late: 'bad',
  pending: 'warn', sending: 'warn', not_configured: 'warn', todo: 'warn', started: 'warn',
};

/** The state is always written; the colour only helps to find it. */
export const Badge = ({ state, label }: { state: string; label: string }) => <Mark tone={TONE_OF[state] ?? 'neutral'}>{label}</Mark>;

/** An answer: its colour is a hint next to the words, never the only sign. */
export function Chip({ label, color }: { label: string; color: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      {color && <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-full border border-slate-400" style={{ backgroundColor: color }} />}
      {label}
    </span>
  );
}

export const when = (value: string | null, language: string) => (value ? new Date(value).toLocaleString(language) : '—');

/** A calendar day in words; noon keeps it the same day in every time zone. */
export const dayName = (day: string, language: string) => new Date(`${day}T12:00:00`).toLocaleDateString(language, { weekday: 'long', day: 'numeric', month: 'long' });

export type Unit = 'F' | 'C';
export const READING_KEY = { temperature: 'temperatureF', humidity: 'humidityPct', charge: 'chargePct' } as const;
/** What was measured, with its unit. Temperatures are kept in °F. */
export function readingText(kind: ReadingKind, value: number, unit: Unit): string {
  if (kind !== 'temperature') return `${value} %`;
  return unit === 'F' ? `${value} °F` : `${Math.round((value - 32) * 5 / 9 * 10) / 10} °C`;
}

/** How long a closet has gone without an inspection. */
export function useWaiting() {
  const { t } = useTranslation();
  return (daysSince: number | null) => (daysSince === null ? t('inspections.never') : daysSince === 0 ? t('inspections.sinceToday') : t('inspections.since', { count: daysSince }));
}

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    permissions.includes('inspections.run') && { to: '/inspections', label: t('inspections.today') },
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
