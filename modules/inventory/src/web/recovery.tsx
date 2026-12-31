import { api, Button, Card, Field, Icon, Notice, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CRITICAL, type Hours, hoursOf, isHours, isLate, type Real, type Support, type Targets, type Time, TIMES, withSupport } from '../recovery.js';
import type { DeviceDetail, DevicePage, Near } from '../register.js';
import { Check } from './common.js';
import { Refused, useLists } from './register-common.js';

const K = 'inventory.register.recovery';

/** Whether the times a device promises hold, with what it depends on counted. */
function Verdict({ own, real }: { own: Hours; real: Real }) {
  const { t } = useTranslation();
  const said = (hours: Hours) => TIMES.filter((time) => hours[time] !== null).map((time) => t(`${K}.time`, { name: time.toUpperCase(), hours: hours[time] })).join(', ');
  if (!said(own)) return null;
  return real.by.length
    ? <Notice tone="error">{t(`${K}.late`, { times: said(real), names: real.by.join(', ') })}</Notice>
    : <p className="text-sm">{t(`${K}.kept`, { times: said(own) })}</p>;
}

/** What a device needs to work: some others, none, or nobody has said. */
export function DependsField({ self, value, onChange, own }: { self?: string; value: Support[] | null; onChange: (value: Support[] | null) => void; own: Hours }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const q = useDeferredValue(name.trim());
  const found = useQuery({ queryKey: ['inventory', 'devices', 'connect', q], enabled: q.length > 1, queryFn: () => api<DevicePage>('GET', `/api/inventory/devices?${new URLSearchParams({ q, view: 'in' })}`), placeholderData: (previous) => previous });
  const list = value ?? [];
  const options = (found.data?.items ?? []).filter((entry) => entry.id !== self && !list.some((other) => other.id === entry.id));
  const chosen = options.find((entry) => [entry.name, entry.tag].some((text) => text !== '' && text.toLowerCase() === name.trim().toLowerCase()));
  const id = `depends-${self ?? 'new'}`;
  const add = () => { if (chosen) { onChange([...list, { id: chosen.id, name: chosen.name, template: chosen.template, rto: chosen.recovery.rto, rpo: chosen.recovery.rpo }]); setName(''); } };
  return (
    <div role="group" aria-label={t(`${K}.depends`)} className="space-y-2">
      <p className="text-sm font-medium">{t(`${K}.depends`)}</p>
      {list.length > 0 && (
        <ul className="space-y-1">
          {list.map((other) => (
            <li key={other.id} className="flex items-center gap-3 text-sm">
              <span className="min-w-0 flex-1 break-words">{other.gone ? t(`${K}.gone`, { name: other.name }) : other.name}{TIMES.map((time) => other[time] !== null && <span key={time} className="opacity-80"> · {t(`${K}.time`, { name: time.toUpperCase(), hours: other[time] })}</span>)}</span>
              <button type="button" aria-label={t(`${K}.takeOff`, { name: other.name })} onClick={() => onChange(list.length > 1 ? list.filter((entry) => entry !== other) : null)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"><Icon name="cross" /></button>
            </li>
          ))}
        </ul>
      )}
      {!(value && !value.length) && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-60 flex-1">
            <Field label={t(`${K}.find`)} hint={t(`${K}.findHint`)} list={id} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); add(); } }} />
            <datalist id={id}>{options.slice(0, 20).map((entry) => <option key={entry.id} value={entry.name}>{entry.place}</option>)}</datalist>
          </div>
          <Button variant="secondary" className="mb-5" disabled={!chosen} onClick={add}>{t(`${K}.add`)}</Button>
        </div>
      )}
      {!list.length && <Check label={t(`${K}.none`)} checked={value !== null} onChange={(on) => { setName(''); onChange(on ? [] : null); }} />}
      {list.length > 0 && <Verdict own={own} real={withSupport(own, list)} />}
    </div>
  );
}

/** In the panel of a device: what it needs, whether its times hold, and what stops without it. */
export function RecoveryView({ detail, onOpen }: { detail: DeviceDetail; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const { dependsOn, affected, recovery, device } = detail;
  if (!dependsOn && !affected.length) return null;
  const links = (list: (Near & { gone?: true })[]) => <ul className="space-y-1">{list.map((other) => <li key={other.id}>{other.gone ? t(`${K}.gone`, { name: other.name }) : <button type="button" className="text-left break-words text-blue-700 underline dark:text-blue-300" onClick={() => onOpen(other.id)}>{other.name}</button>}</li>)}</ul>;
  return (
    <section aria-label={t(`${K}.title`)} className="space-y-2">
      <h3 className="font-semibold">{t(`${K}.title`)}</h3>
      {dependsOn && <><p className="text-sm opacity-80">{t(dependsOn.length ? `${K}.depends` : `${K}.none`)}</p>{links(dependsOn)}</>}
      {dependsOn && dependsOn.length > 0 && !device.out && (
        <>
          <Verdict own={{ rto: hoursOf(device.values.rto), rpo: hoursOf(device.values.rpo) }} real={recovery} />
          {recovery.stopped.length > 0 && <Notice tone="error">{t(`${K}.stopped`, { names: recovery.stopped.join(', ') })}</Notice>}
          {recovery.unknown.length > 0 && <p className="text-sm">{t(`${K}.unknown`, { names: recovery.unknown.join(', ') })}</p>}
        </>
      )}
      {affected.length > 0 && <><p className="text-sm opacity-80">{t(`${K}.affected`)}</p>{links(affected)}</>}
    </section>
  );
}

/** The same in one line, for the list. */
export function useLate() {
  const { t } = useTranslation();
  return (recovery: DeviceDetail['recovery']): string[] => (!isLate(recovery) ? [] : [
    ...(recovery.by.length ? [t(`${K}.lateShort`, { names: recovery.by.join(', ') })] : []), ...(recovery.stopped.length ? [t(`${K}.stopped`, { names: recovery.stopped.join(', ') })] : []),
  ]);
}

/** How soon each category is usually asked to be back. */
export function TargetsCard() {
  const { targets, loaded } = useLists();
  return loaded ? <TargetsForm key={JSON.stringify(targets)} targets={targets} /> : null;
}

function TargetsForm({ targets }: { targets: Targets }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const first = Object.fromEntries(CRITICAL.flatMap((category) => TIMES.map((time) => [`${category}.${time}`, String(targets[category][time] ?? '')])));
  const [form, setForm] = useState<Record<string, string>>(first);
  const at = (category: (typeof CRITICAL)[number], time: Time) => form[`${category}.${time}`] ?? '';
  const right = Object.values(form).every((value) => !value.trim() || isHours(value.trim()));
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/inventory/recovery', Object.fromEntries(CRITICAL.map((category) => [category, { rto: hoursOf(at(category, 'rto').trim()), rpo: hoursOf(at(category, 'rpo').trim()) }]))),
    onSuccess: async () => { toast('success', t('inventory.saved')); await queries.invalidateQueries({ queryKey: ['inventory', 'lists'] }); },
  });
  return (
    <Card title={t(`${K}.targets`)}>
      <p className="text-sm">{t(`${K}.targetsHelp`)}</p>
      {CRITICAL.map((category) => (
        <fieldset key={category} disabled={save.isPending}>
          <legend className="pb-2 text-sm font-medium">{t(`inventory.register.categories.${category}`)}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {TIMES.map((time) => { const value = at(category, time); return <Field key={time} label={t(`inventory.templates.data.${time}`)} aria-label={`${t(`inventory.register.categories.${category}`)}: ${t(`inventory.templates.data.${time}`)}`} inputMode="decimal" autoComplete="off" aria-invalid={value.trim() !== '' && !isHours(value.trim())} value={value} onChange={(event) => { save.reset(); setForm({ ...form, [`${category}.${time}`]: event.target.value }); }} />; })}
          </div>
        </fieldset>
      ))}
      <Refused error={save.error} />
      <Button busy={save.isPending} disabled={!right || JSON.stringify(form) === JSON.stringify(first)} onClick={() => save.mutate()}>{t('inventory.save')}</Button>
    </Card>
  );
}
