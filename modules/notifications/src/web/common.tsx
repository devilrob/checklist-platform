import { ApiError, api, Badge as Mark, type IconName, Notice, TabBar } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { type FieldSpec, type IncidentType, isLive, type NowRow } from '../model.js';

export interface Config {
  zone: string;
  defaults: { to: string[]; cc: string[]; bcc: string[] };
  publicUrlSet: boolean;
  mailReady: boolean;
  specs: Record<IncidentType, FieldSpec[]>;
}
export const useConfig = () => useQuery({ queryKey: ['notifications', 'config'], queryFn: () => api<Config>('GET', '/api/notifications/config') });

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const { code, fields, at } = error instanceof ApiError ? error : { code: 'failed', fields: [], at: null };
  // The server names a value as the code does, with its position in the list.
  const names = [...new Set([...fields, at ?? ''].map((field) => field.split('.')[0]!))].map((field) => t(`notifications.fields.${field}`, { defaultValue: '' })).filter(Boolean).join(', ');
  return <Notice tone="error">{t(`notifications.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'notifications.errors.failed') })}{names && ` (${names})`}</Notice>;
}

const TONE_OF: Record<string, ComponentProps<typeof Mark>['tone']> = {
  sent: 'ok', resolved: 'ok', closed: 'ok', completed: 'ok', failed: 'bad', not_configured: 'bad',
  pending: 'warn', sending: 'warn', investigating: 'warn', identified: 'warn', monitoring: 'warn', in_progress: 'warn', delayed: 'warn',
};

/** The state is always written; the colour only helps to find it. */
export const Badge = ({ state, label }: { state: string; label: string }) => <Mark tone={TONE_OF[state] ?? 'neutral'}>{label}</Mark>;

/** How a notice is: what is happening for an outage or a maintenance; for a single message, whether it went out. */
export function Standing({ item }: { item: Pick<NowRow, 'type' | 'status' | 'email' | 'scheduledFor'> }) {
  const { t } = useTranslation();
  if (item.scheduledFor) return <Badge state="scheduled" label={t('notifications.notYetOut')} />;
  if (!isLive(item.type)) return item.email ? <Badge state={item.email} label={t(`notifications.emailState.${item.email}`)} /> : null;
  return <Badge state={item.status} label={t(`notifications.status_.${item.status}`, { defaultValue: item.status })} />;
}

export const KIND_ICON: Record<IncidentType, IconName> = { outage: 'power', maintenance: 'calendar', general: 'communications', dlp: 'shield' };

/** A moment in the company's clock, whatever the browser's is; `named` adds which clock. Text that is not a moment stays as it was typed. */
export function when(value: string | null, language: string, zone: string | undefined, named = false): string {
  if (!value) return '—';
  if (!/^\d{4}-\d\d-\d\dT.*Z$/.test(value)) return value;
  return new Date(value).toLocaleString(language, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone, ...(named && { timeZoneName: 'short' }) });
}

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    { to: '/notifications', label: t('notifications.now') },
    permissions.includes('notifications.send') && { to: '/notifications/new', label: t('notifications.new') },
    { to: '/notifications/history', label: t('notifications.history') },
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
export const badAddresses = (...values: string[]) => values.flatMap(addresses).filter((entry) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry));

/** Names the addresses that are not one, before the server refuses them all. */
export function BadAddresses({ values }: { values: string[] }) {
  const { t } = useTranslation();
  const bad = badAddresses(...values);
  return bad.length ? <Notice tone="error">{t('notifications.badAddress', { list: bad.join(', ') })}</Notice> : null;
}

/** Without a mail server or a public address, a notice cannot do its work: said before it is written, with the way to set it. */
export function Missing({ config, live, permissions }: { config: Config; live: boolean; permissions: string[] }) {
  const { t } = useTranslation();
  const link = (to: string, allowed: string) => (permissions.includes(allowed) ? <Link to={to} className="font-semibold underline">{t('notifications.setIt')}</Link> : t('notifications.askAdmin'));
  return (
    <>
      {!config.mailReady && <Notice tone="error">{t('notifications.noMail')} {link('/configuration/mail', 'settings.manage')}</Notice>}
      {live && !config.publicUrlSet && <Notice tone="error">{t('notifications.errors.public_url_required')} {link('/notifications/settings', 'notifications.manage')}</Notice>}
    </>
  );
}

/** The notice as the recipients will see it, in a frame that runs nothing. */
export function Frame({ html, title }: { html: string; title: string }) {
  return <iframe title={title} sandbox="" srcDoc={html} className="h-[34rem] w-full rounded border border-slate-300 bg-white dark:border-slate-700" />;
}
