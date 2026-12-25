import { ApiError, api, Badge as Mark, Button, Field, Notice, TabBar, useSettled } from '@platform/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ComponentProps, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { pathOf } from '../choose.js';
import type { CloudGroupView, CloudView } from '../model.js';

export interface Me { id: string; permissions: string[] }
export interface Config { mode: 'simulated' | 'live'; zone: string; reading: boolean; upnSuffix: string; defaultOu: string; company: string; cloud: boolean; ready: boolean }
export const useConfig = () => useQuery({ queryKey: ['provisioning', 'config'], queryFn: () => api<Config>('GET', '/api/provisioning/config'), staleTime: 30_000 });

/** The label each value has on the screens, for when the server refuses one by its own name. */
const LABEL_OF: Record<string, string> = {
  firstName: 'firstName', lastName: 'lastName', sam: 'username', targetOu: 'ou', department: 'department', office: 'office', title: 'jobTitle', company: 'company', description: 'description', password: 'password',
  adGroups: 'adGroups', cloudItems: 'cloudGroups', reason: 'reason', confirmation: 'reason', operator: 'operatorUser', server: 'server', baseDn: 'baseDn', defaultOu: 'defaultOu', upnSuffix: 'upnSuffix', credentialUsername: 'serviceAccount',
  protectedGroups: 'protectedGroups', powershellPath: 'powershell', retentionMonths: 'retention', graphTenantId: 'tenantId', graphClientId: 'clientId', exchangeAppId: 'exchangeAppId', exchangeOrganization: 'exchangeOrganization',
  exchangeThumbprint: 'exchangeThumbprint', operatorPattern: 'operatorPattern',
};

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const { code, fields } = error instanceof ApiError ? error : { code: 'failed', fields: [] };
  const names = [...new Set(fields.map((field) => LABEL_OF[field.split('.')[0]!]).filter(Boolean))].map((label) => t(`provisioning.${label}`)).join(', ');
  return <Notice tone="error">{t(`provisioning.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'provisioning.errors.failed') })}{names && ` (${names})`}</Notice>;
}

/** Whether changes are real is always said at the top, never left to be guessed. */
export function ModeBanner({ mode }: { mode: Config['mode'] }) {
  const { t } = useTranslation();
  return <Notice tone={mode === 'live' ? 'info' : 'success'}>{t(mode === 'live' ? 'provisioning.liveBanner' : 'provisioning.simulatedBanner')}</Notice>;
}

const TONE_OF: Record<string, ComponentProps<typeof Mark>['tone']> = { created: 'ok', applied: 'ok', failed: 'bad', partial: 'warn', creating: 'warn', waiting: 'warn', applying: 'warn', uncertain: 'warn', attention: 'warn' };
/** The state is always written; the colour only helps to find it. */
export const Badge = ({ state, label }: { state: string; label: string }) => <Mark tone={TONE_OF[state] ?? 'neutral'}>{label}</Mark>;

/** A moment in the company's clock, whatever the browser's is. */
export function useWhen(): (value: string | null) => string {
  const { i18n } = useTranslation();
  const zone = useConfig().data?.zone;
  return (value) => (value ? new Date(value).toLocaleString(i18n.language, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone }) : '—');
}

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    permissions.includes('provisioning.read') && { to: '/provisioning', label: t('provisioning.now') },
    permissions.includes('provisioning.create') && { to: '/provisioning/new', label: t('provisioning.new') },
    permissions.includes('provisioning.review') && { to: '/provisioning/membership', label: t('provisioning.membership') },
    { to: '/provisioning/history', label: t('provisioning.history') },
    permissions.includes('provisioning.manage') && { to: '/provisioning/settings', label: t('provisioning.settings') },
  ].filter(Boolean) as { to: string; label: string }[];
  return (
    <TabBar
      label={t('provisioning.title')} current={current} tabs={tabs.map((tab) => ({ key: tab.to, label: tab.label }))}
      link={(tab, className, active) => <Link key={tab.key} to={tab.key} className={className} aria-current={active ? 'page' : undefined}>{tab.label}</Link>}
    />
  );
}

export function Pager({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (page: number) => void }) {
  const { t } = useTranslation();
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last === 1 && page <= 1) return null;
  return (
    <div className="flex items-center gap-3">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(Math.min(page - 1, last))}>{t('provisioning.previous')}</Button>
      <span className="text-sm">{page} / {last}</span>
      <Button variant="secondary" disabled={page >= last} onClick={() => onPage(page + 1)}>{t('provisioning.next')}</Button>
    </div>
  );
}

export interface Person { sam: string; upn: string; displayName: string; department: string; title: string; enabled: boolean }

/** One box to find somebody by name, username or address. A single match opens by itself. */
export function PersonSearch({ path, label, onPick }: { path: string; label: string; onPick: (person: Person) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const find = useMutation({ mutationFn: () => api<{ items: Person[]; truncated: boolean }>('GET', `${path}?q=${encodeURIComponent(text.trim())}`) });
  // Given to this one search: an answer that arrives after the text changed picks nobody.
  const search = () => find.mutate(undefined, { onSuccess: ({ items }) => { if (items.length === 1) onPick(items[0]!); } });
  return (
    <div className="space-y-3">
      <form role="search" className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); if (text.trim().length >= 2) search(); }}>
        <div className="min-w-0 flex-1 sm:max-w-md"><Field label={label} type="search" placeholder={t('provisioning.personHint')} maxLength={100} value={text} onChange={(event) => { setText(event.target.value); find.reset(); }} /></div>
        <Button type="submit" variant="secondary" busy={find.isPending} disabled={text.trim().length < 2}>{t('provisioning.search')}</Button>
      </form>
      <Problem error={find.error} />
      {find.data?.items.length === 0 && <p role="status" className="text-sm">{t('provisioning.nobodyFound')}</p>}
      {find.data && find.data.items.length > 1 && (
        <ul aria-label={t('provisioning.peopleFound')} className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {find.data.items.map((person) => (
            <li key={person.sam}>
              <button type="button" className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800" onClick={() => onPick(person)}>
                <strong className="block">{person.displayName || person.sam}</strong>
                <span className="block text-sm break-words opacity-80">{[person.sam, person.department, person.title, person.enabled ? '' : t('provisioning.disabledState')].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {find.data?.truncated && <p className="text-sm opacity-80">{t('provisioning.moreMatches')}</p>}
    </div>
  );
}

export interface FoundGroup { dn: string; cn: string; copy: boolean; allowed: boolean }
/** What can be done with a group that was found: added, or why not. */
export interface Offer { why?: string; label?: string; onAdd: () => void }

export function GroupLine({ name, note, offer }: { name: string; note?: string; offer: Offer }) {
  const { t } = useTranslation();
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <span className="min-w-0"><span className="block break-words">{name}</span>{note && <span className="block text-sm opacity-80">{note}</span>}</span>
      {offer.why ? <span className="text-sm opacity-80">{offer.why}</span> : <Button variant="secondary" aria-label={`${offer.label ?? t('provisioning.add')}: ${name}`} onClick={offer.onAdd}>{offer.label ?? t('provisioning.add')}</Button>}
    </li>
  );
}

const LINES = 'divide-y divide-slate-200 dark:divide-slate-800';

/** One box that looks for a group in every place it may be. A place without a function is not asked. */
export function GroupSearch({ label, ad, cloud }: { label: string; ad?: (group: FoundGroup) => Offer; cloud?: (group: CloudGroupView) => Offer }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const query = encodeURIComponent(text.trim());
  // Asked apart: one place that does not answer never hides what the other one found.
  const inAd = useMutation({ mutationFn: () => api<FoundGroup[]>('GET', `/api/provisioning/lookup/groups?q=${query}`) });
  const inCloud = useMutation({ mutationFn: () => api<CloudView>('GET', `/api/provisioning/lookup/cloud-groups?q=${query}`) });
  const change = (value: string) => { setText(value); inAd.reset(); inCloud.reset(); };
  return (
    <div className="space-y-3">
      <form role="search" className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); if (text.trim().length < 2) return; if (ad) inAd.mutate(); if (cloud) inCloud.mutate(); }}>
        <div className="min-w-0 flex-1 sm:max-w-md"><Field label={label} type="search" maxLength={100} value={text} onChange={(event) => change(event.target.value)} /></div>
        <Button type="submit" variant="secondary" busy={inAd.isPending || inCloud.isPending} disabled={text.trim().length < 2}>{t('provisioning.search')}</Button>
      </form>
      {ad && (inAd.error || inAd.data) && (
        <section aria-label="Active Directory">
          <h3 className="text-sm font-semibold">Active Directory</h3>
          <Problem error={inAd.error} />
          {inAd.data?.length === 0 && <p className="text-sm">{t('provisioning.noGroups')}</p>}
          <ul className={LINES}>{inAd.data?.map((group) => <GroupLine key={group.dn} name={group.cn} offer={ad(group)} />)}</ul>
        </section>
      )}
      {cloud && (inCloud.error || inCloud.data) && (
        <section aria-label="Microsoft 365">
          <h3 className="text-sm font-semibold">Microsoft 365</h3>
          <Problem error={inCloud.error} />
          {inCloud.data && inCloud.data.status !== 'ok' && <p className="text-sm">{t(`provisioning.cloudStatus.${inCloud.data.status}`)}</p>}
          {inCloud.data?.status === 'ok' && inCloud.data.groups.length === 0 && <p className="text-sm">{t('provisioning.noGroups')}</p>}
          <ul className={LINES}>{inCloud.data?.groups.map((group) => <GroupLine key={group.id} name={group.name} note={t(`provisioning.cloudTypes.${group.type}`)} offer={cloud(group)} />)}</ul>
        </section>
      )}
    </div>
  );
}

/** A container of the directory: typing part of its name offers the ones there are. Its readable path is shown under the full name. */
export function OuField({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (value: string) => void }) {
  const list = useId();
  const typed = useSettled(value.trim());
  const whole = typed.includes('=');
  const found = useQuery({ queryKey: ['provisioning', 'ous', typed], queryFn: () => api<{ dn: string; name: string }[]>('GET', `/api/provisioning/lookup/ous?q=${encodeURIComponent(typed)}`), enabled: typed.length >= 2 && !whole, staleTime: 60_000, retry: false });
  return (
    <>
      <Field label={label} hint={value.includes('=') ? pathOf(value) : hint} list={list} value={value} onChange={(event) => onChange(event.target.value)} />
      <datalist id={list}>{found.data?.slice(0, 50).map((ou) => <option key={ou.dn} value={ou.dn}>{pathOf(ou.dn)}</option>)}</datalist>
    </>
  );
}

export interface Account { username: string; password: string }
/** The person's own Active Directory administrator account: used once and never kept. */
export function OperatorFields({ help, value, onChange }: { help: string; value: Account; onChange: (value: Account) => void }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <p className="text-sm opacity-80">{help}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('provisioning.operatorUser')} autoComplete="off" value={value.username} onChange={(event) => onChange({ ...value, username: event.target.value })} />
        <Field label={t('provisioning.operatorPassword')} type="password" autoComplete="off" value={value.password} onChange={(event) => onChange({ ...value, password: event.target.value })} />
      </div>
    </div>
  );
}

export interface Reasoned { reason: string; password: string }
/** What a delicate change asks for: why, and the person's password for this application again. */
export function ReasonFields({ value, onChange }: { value: Reasoned; onChange: (value: Reasoned) => void }) {
  const { t } = useTranslation();
  return (
    <>
      <Field label={t('provisioning.reason')} hint={t('provisioning.reasonHint')} maxLength={300} value={value.reason} onChange={(event) => onChange({ ...value, reason: event.target.value })} />
      <Field label={t('provisioning.yourPassword')} hint={t('provisioning.yourPasswordHint')} type="password" autoComplete="current-password" value={value.password} onChange={(event) => onChange({ ...value, password: event.target.value })} />
    </>
  );
}
export const isReasoned = (value: Reasoned) => value.reason.trim().length >= 10 && value.password !== '';
export const isAccount = (value: Account) => value.username.trim() !== '' && value.password !== '';
