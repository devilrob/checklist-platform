import { ApiError, api, Badge as Mark, type IconName, Notice, TabBar } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import type { Attention, Device, Issue, Overview, PowerDevice, Reading, Unavailable } from '../model.js';

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  // The server names a setting as the code does, with its position in the list.
  const fields = error instanceof ApiError ? [...new Set(error.fields.map((field) => field.split('.')[0]!))].map((field) => t(`network.fields.${field}`, { defaultValue: field })).join(', ') : '';
  return <Notice tone="error">{t(`network.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'network.errors.failed') })}{fields && ` (${fields})`}</Notice>;
}

const TONE_OF: Record<string, ComponentProps<typeof Mark>['tone']> = {
  ok: 'ok', bad: 'bad', critical: 'bad', down: 'bad',
  warn: 'warn', warning: 'warn', stale: 'warn', unread: 'warn', unverified: 'warn', availability: 'warn',
};

/** The state is always written; the colour only helps to find it. */
export const Badge = ({ state, label }: { state: string; label: string }) => <Mark tone={TONE_OF[state] ?? 'neutral'}>{label}</Mark>;

export const when = (value: string | null, language: string) => {
  if (!value) return '—';
  const date = new Date(value.includes('T') ? value : value.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' });
};

/** A calendar day in words; noon keeps it the same day in every time zone. */
export const dayName = (day: string, language: string) => new Date(`${day}T12:00:00`).toLocaleDateString(language, { weekday: 'long', day: 'numeric', month: 'long' });

export const fahrenheit = (celsius: number) => Math.round((celsius * 9 / 5 + 32) * 10) / 10;
export const measure = (what: string, value: number) => (what === 'temperature' ? `${fahrenheit(value)} °F` : `${what === 'availability' ? value.toFixed(2) : value} %`);

export const deviceUrl = (base: string, id: string) => `${base}/device/device=${encodeURIComponent(id)}/`;

export const KIND_ICON: Record<Attention['kind'], IconName> = { switch: 'switch', firewall: 'shield', pdu: 'power', ups: 'battery' };

/** What is wrong, in words: "Temperature too high: 113 °F (limit 104 °F)". */
export function useIssueText() {
  const { t } = useTranslation();
  return ({ what, state, value, direction, limit }: Issue): string => {
    if (what === 'down' || what === 'stale' || what === 'battery') return t(`network.issue.${what}`);
    if (what === 'availability') return t('network.issue.availability', { value: value === null ? '—' : measure(what, value) });
    const name = t(`network.${what}`);
    if (value === null || state === 'stale' || state === 'unread') return t(`network.issue.${state === 'stale' ? 'old' : 'unread'}`, { name });
    return t(`network.issue.${direction ?? 'out'}`, { name, value: measure(what, value) }) + (limit === undefined ? '' : ` (${t('network.issue.limit', { value: measure(what, limit) })})`);
  };
}

/** A value that is not current is never shown as if it were. */
export function ReadingText({ what, reading }: { what: 'temperature' | 'humidity' | 'charge'; reading?: Reading }) {
  const { t } = useTranslation();
  if (!reading) return <>—</>;
  const fresh = reading.state === 'ok' || reading.state === 'warning' || reading.state === 'critical';
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {reading.value !== null && <span className={fresh ? '' : 'opacity-70'}>{measure(what, reading.value)}</span>}
      {reading.state !== 'ok' && <Badge state={reading.state} label={`${t(`network.reading.${reading.state}`)}${fresh && reading.direction ? ` (${t(`network.${reading.direction}`)})` : ''}`} />}
    </span>
  );
}

const aged = (reading?: Reading) => reading && (reading.state !== 'unsupported' && reading.state !== 'unread' ? { ...reading, state: 'stale' as const } : reading);

/** The readings of a check too old to believe are old too: no screen may show them as how things are now. */
function believable(overview: Overview): Overview {
  if (!overview.old || !overview.latest) return overview;
  const { latest } = overview;
  const devices = latest.power.devices.map((device): PowerDevice => ({
    ...device, status: device.status === 'unsupported' ? device.status : 'unverified', batteryDead: false,
    ...(device.temperature && { temperature: aged(device.temperature)! }), ...(device.humidity && { humidity: aged(device.humidity)! }), ...(device.charge && { charge: aged(device.charge)! }),
  }));
  return { ...overview, latest: { ...latest, power: { ...latest.power, devices } } };
}

export const useOverview = () => useQuery({ queryKey: ['network', 'overview'], queryFn: () => api<Overview>('GET', '/api/network/overview'), refetchInterval: 60_000, select: believable });
export const useDevices = () => useQuery({ queryKey: ['network', 'devices'], queryFn: () => api<{ at: string | null; devices: Device[] }>('GET', '/api/network/devices') });

/** A device with everything known about it: the list of LibreNMS, its power readings and what is wrong. */
export interface Item {
  key: string;
  id: string | null;
  kind: Attention['kind'] | 'excluded';
  name: string;
  hostname: string;
  ip: string | null;
  location: string;
  device?: Device;
  power?: PowerDevice;
  attention: Overview['attention'];
}

export const itemKey = (item: { deviceId: string | null; name: string }) => item.deviceId ?? item.name;

export function itemsOf(devices: Device[], overview?: Overview): Item[] {
  const attention = overview?.attention ?? [];
  const power = overview?.latest?.power.devices ?? [];
  const items = devices.map((device): Item => {
    const read = power.find((entry) => entry.deviceId === device.id);
    const key = itemKey({ deviceId: device.id, name: device.name || device.hostname });
    return {
      key, id: device.id, kind: device.role === 'excluded' ? (read?.kind ?? 'excluded') : device.role, name: device.name || device.hostname, hostname: device.hostname, ip: device.ip,
      location: read?.location || device.location, device, ...(read && { power: read }), attention: attention.filter((entry) => itemKey(entry) === key),
    };
  });
  const missing = power.filter((entry) => !devices.some((device) => device.id === entry.deviceId)).map((entry): Item => ({
    key: entry.deviceId, id: entry.deviceId, kind: entry.kind, name: entry.name, hostname: entry.hostname, ip: entry.ip, location: entry.location, power: entry,
    attention: attention.filter((item) => itemKey(item) === entry.deviceId),
  }));
  return [...items, ...missing];
}

export type Standing = 'bad' | 'warn' | 'ok' | 'unverified' | 'unsupported' | 'excluded';
/** `verified` is false for an area whose last reading failed: then nothing about it can be called fine. */
export function standingOf(item: Item, overview?: Overview): Standing {
  if (item.attention.length) return item.attention.some((entry) => entry.severity === 'bad') ? 'bad' : 'warn';
  if (item.kind === 'excluded') return 'excluded';
  const latest = overview?.latest;
  const isPower = item.kind === 'pdu' || item.kind === 'ups';
  if (!latest || overview.old || (isPower ? latest.power : latest.network).status === 'unavailable') return 'unverified';
  return item.power?.status === 'unsupported' && isPower ? 'unsupported' : 'ok';
}

/** Why an area could not be read, and that a check is too old to believe. */
export function CheckNotices({ overview, permissions }: { overview: Overview; permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const { latest, old } = overview;
  if (!latest) return null;
  const settings = permissions.includes('network.settings') && <> <Link to="/network/settings" className="font-medium underline">{t('network.goSettings')}</Link></>;
  const reasons = [...new Set([latest.network, latest.power].flatMap((area): Unavailable[] => (area.status === 'unavailable' && area.reason ? [area.reason] : [])))];
  return (
    <>
      {old && <Notice tone="error">{t('network.oldCheck', { at: when(latest.at, i18n.language) })}</Notice>}
      {reasons.map((reason) => <Notice key={reason} tone="error">{t(`network.errors.${reason}`)} {t('network.notVerifiedNow', { what: t(latest.network.status === 'unavailable' && latest.power.status === 'unavailable' ? 'network.areas.both' : latest.network.status === 'unavailable' ? 'network.areas.network' : 'network.areas.power') })}{settings}</Notice>)}
    </>
  );
}

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    { to: '/network', label: t('network.now') },
    { to: '/network/closets', label: t('network.closets') },
    { to: '/network/devices', label: t('network.devices') },
    { to: '/network/history', label: t('network.history') },
    ...(permissions.includes('network.settings') ? [{ to: '/network/settings', label: t('network.settings') }] : []),
  ];
  return (
    <TabBar
      label={t('network.title')} current={current} tabs={tabs.map((tab) => ({ key: tab.to, label: tab.label }))}
      link={(tab, className, active) => <Link key={tab.key} to={tab.key} className={className} aria-current={active ? 'page' : undefined}>{tab.label}</Link>}
    />
  );
}
