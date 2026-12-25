import { ACTION_PRIMARY, ACTION_SECONDARY, api, Button, ChoiceTile, EmptyState, type IconName, Notice, Page, Select } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Field, Today, TodayCloset } from '../model.js';
import { Badge, dayName, Problem, Tabs, type Unit, useWaiting } from './common.js';
import { Runner } from './run.js';

type Standing = 'late' | 'started' | 'todo' | 'sent' | 'free';
type Config = { unit: Unit; maxPhotos: number };
const ICONS: Record<Standing, IconName> = { late: 'bell', started: 'inspections', todo: 'inspections', sent: 'check', free: 'calendar' };
const ORDER: Standing[] = ['late', 'started', 'todo', 'sent', 'free'];

function standingOf(closet: TodayCloset, late: boolean): Standing {
  if (closet.due && late) return 'late';
  if (closet.sent) return 'sent';
  if (closet.draft) return 'started';
  return closet.due ? 'todo' : 'free';
}

/** One closet: who inspected it today, if someone had when it was opened, or the points to answer. */
function Chosen({ closet, standing, fields, config, canManage }: { closet: TodayCloset; standing: Standing; fields: Field[]; config: Config; canManage: boolean }) {
  const { t, i18n } = useTranslation();
  const [free] = useState(!closet.sent);
  // Only who asked for another one skips the question; if someone else inspects it meanwhile, the server still asks.
  const [again, setAgain] = useState(false);
  const sent = closet.sent && { who: closet.sent.inspector, time: new Date(closet.sent.at).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }) };
  if (!fields.some((field) => field.active)) {
    return <EmptyState text={t('inspections.noFieldsYet')} action={canManage ? <Link to="/inspections/fields" className={ACTION_SECONDARY}>{t('inspections.addPoints')}</Link> : undefined} />;
  }
  if (closet.sent && !free && !again) {
    return (
      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold">{closet.code}</h2>
        <Notice tone="success">{t('inspections.sentToday', { ...sent })}</Notice>
        <div className="flex flex-wrap gap-3">
          <Link to="/inspections/history/$id" params={{ id: closet.sent.id }} className={ACTION_PRIMARY}>{t('inspections.seeSent')}</Link>
          <Button variant="secondary" onClick={() => setAgain(true)}>{t(closet.draft ? 'inspections.continueDraft' : 'inspections.inspectAgain')}</Button>
        </div>
      </section>
    );
  }
  return (
    <>
      {sent && <Notice tone="info">{t('inspections.alreadySent', { ...sent })}</Notice>}
      <Runner closet={closet} fields={fields} unit={config.unit} maxPhotos={config.maxPhotos} again={again} badge={<Badge state={standing} label={t(`inspections.standing.${standing}`)} />} />
    </>
  );
}

function Board({ data, fields, config, canManage }: { data: Today; fields: Field[]; config: Config; canManage: boolean }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const waiting = useWaiting();
  const asked = (useSearch({ strict: false }) as { c?: string }).c;
  const standing = (closet: TodayCloset) => standingOf(closet, data.late);
  // The rotation's closets, those with a draft and those already done; any other is in the list below.
  const work = data.closets.filter((closet) => closet.due || closet.sent || closet.draft)
    .sort((a, b) => ORDER.indexOf(standing(a)) - ORDER.indexOf(standing(b)) || (a.turn ?? Infinity) - (b.turn ?? Infinity) || 0);
  // Picked once: what changes behind must not take away the closet being inspected.
  const [first] = useState(() => (work.find((closet) => standing(closet) !== 'sent') ?? (data.closets.length === 1 ? data.closets[0] : undefined))?.id ?? '');
  const id = data.closets.some((closet) => closet.id === asked) ? asked! : first;
  const closet = data.closets.find((entry) => entry.id === id);
  const tiles = closet && !work.includes(closet) ? [...work, closet] : work;
  const others = data.closets.filter((entry) => !tiles.includes(entry));
  const floors = [...new Set(others.map((entry) => entry.floor))].sort();
  const choose = (to: string) => void navigate({ to: '/inspections', search: { c: to } as never, replace: true });
  const place = (entry: TodayCloset) => [entry.location, entry.floor && t('inspections.floorOf', { floor: entry.floor })].filter(Boolean).join(' · ');
  const note = (entry: TodayCloset) => (entry.sent ? t('inspections.by', { who: entry.sent.inspector }) : entry.draft ? t('inspections.answered', { done: entry.draft.answered, total: entry.draft.total }) : waiting(entry.daysSince));
  const next = data.next && ` ${t('inspections.nextDay', { day: dayName(data.next.date, i18n.language), codes: data.next.codes.join(', ') })}`;
  return (
    <>
      {!data.closets.some((entry) => entry.due) && (
        data.closets.some((entry) => entry.sent)
          ? <Notice tone="success">{t('inspections.allDone')}{next}</Notice>
          : <Notice tone="info">{t('inspections.nothingDue')}{next}</Notice>
      )}
      {tiles.length > 0 && (
        <div role="group" aria-label={t('inspections.choose')} className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
          {tiles.map((entry) => (
            <ChoiceTile key={entry.id} icon={ICONS[standing(entry)]} pressed={entry.id === id} onClick={() => choose(entry.id)}>
              <strong className="block break-words">{entry.code}</strong>
              {place(entry) && <span className="block text-sm break-words">{place(entry)}</span>}
              <span className="mt-1 flex flex-wrap items-center gap-2 text-sm"><Badge state={standing(entry)} label={t(`inspections.standing.${standing(entry)}`)} /> <span>{note(entry)}</span></span>
            </ChoiceTile>
          ))}
        </div>
      )}
      {others.length > 0 && (
        <div className="max-w-md">
          <Select label={t('inspections.another')} value="" onChange={(event) => { if (event.target.value) choose(event.target.value); }}>
            <option value="">{t('inspections.pick')}</option>
            {floors.map((floor) => (
              <optgroup key={floor} label={floor ? t('inspections.floorOf', { floor }) : t('inspections.noFloor')}>
                {others.filter((entry) => entry.floor === floor).map((entry) => <option key={entry.id} value={entry.id}>{[entry.code, entry.location, waiting(entry.daysSince)].filter(Boolean).join(' · ')}</option>)}
              </optgroup>
            ))}
          </Select>
        </div>
      )}
      {/* A new key per closet, so that each starts from its own draft. */}
      {closet && <Chosen key={id} closet={closet} standing={standing(closet)} fields={fields} config={config} canManage={canManage} />}
    </>
  );
}

export function TodayPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const today = useQuery({ queryKey: ['inspections', 'today'], queryFn: () => api<Today>('GET', '/api/inspections/today'), refetchInterval: 60_000 });
  const fields = useQuery({ queryKey: ['inspections', 'fields'], queryFn: () => api<Field[]>('GET', '/api/inspections/fields') });
  const config = useQuery({ queryKey: ['inspections', 'config'], queryFn: () => api<Config>('GET', '/api/inspections/config') });
  const canManage = permissions.includes('inspections.manage');
  return (
    <Page wide title={t('inspections.title')}>
      <Tabs permissions={permissions} current="/inspections" />
      <Problem error={today.error ?? fields.error ?? config.error} />
      {today.data?.closets.length === 0 && (
        <EmptyState
          text={t('inspections.noClosets')}
          action={canManage ? <Link to="/inspections/closets" className={ACTION_SECONDARY}>{t('inspections.step.cta')}</Link> : undefined}
          note={canManage ? undefined : t('inspections.askAdmin')}
        />
      )}
      {/* Fresh answers only: what was sent a moment ago must not open again as something to do. */}
      {today.data && today.data.closets.length > 0 && today.isFetchedAfterMount && fields.data && config.data && <Board data={today.data} fields={fields.data} config={config.data} canManage={canManage} />}
    </Page>
  );
}
