import { ACTION_PRIMARY, ACTION_SECONDARY, api, Button, ChoiceTile, EmptyState, type IconName, Notice, Page } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Template, Today, TodayItem } from '../model.js';
import { Badge, dayName, Problem, scheduleText, Tabs } from './common.js';
import { Runner } from './run.js';

type Standing = 'late' | 'started' | 'todo' | 'sent' | 'free';
const ICONS: Record<Standing, IconName> = { late: 'bell', started: 'operations', todo: 'operations', sent: 'check', free: 'calendar' };

function standingOf(item: TodayItem): Standing {
  if (item.sent) return 'sent';
  if (item.state === 'missed') return 'late';
  if (item.draft) return 'started';
  return item.state === 'pending' ? 'todo' : 'free';
}

/** The one to open first: late, then half done, then due today. With a single checklist, that one. */
function firstOf(items: TodayItem[]): string {
  for (const standing of ['late', 'started', 'todo'] as const) {
    const found = items.find((item) => standingOf(item) === standing);
    if (found) return found.id;
  }
  return items.length === 1 ? items[0]!.id : '';
}

/** One checklist: who sent it today, if someone did when it was opened, or the points to answer. */
function Chosen({ item, template }: { item: TodayItem; template: Template }) {
  const { t, i18n } = useTranslation();
  const [filling, setFilling] = useState(!item.sent);
  const sent = item.sent && { who: item.sent.responsible, time: new Date(item.sent.at).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }) };
  if (item.sent && !filling) {
    return (
      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold">{item.name}</h2>
        <Notice tone="success">{t('checklist.sentToday', { ...sent })}</Notice>
        <div className="flex flex-wrap gap-3">
          <Link to="/checklist/history/$id" params={{ id: item.sent.id }} className={ACTION_PRIMARY}>{t('checklist.seeSent')}</Link>
          <Button variant="secondary" onClick={() => setFilling(true)}>{t(item.draft ? 'checklist.continueDraft' : 'checklist.fillAgain')}</Button>
        </div>
      </section>
    );
  }
  return (
    <>
      {sent && <Notice tone="info">{t('checklist.alreadySent', { ...sent })}</Notice>}
      {/* A new key when the version changes, so the screen starts again from the draft. */}
      <Runner key={template.version} template={template} badge={<Badge state={standingOf(item)} label={t(`checklist.standing.${standingOf(item)}`)} />} />
    </>
  );
}

function Board({ data, templates }: { data: Today; templates: Template[] }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const asked = (useSearch({ strict: false }) as { c?: string }).c;
  // Picked once: another checklist becoming late must not take away the one being filled in.
  const [first] = useState(() => firstOf(data.items));
  const id = data.items.some((item) => item.id === asked) ? asked! : first;
  const item = data.items.find((entry) => entry.id === id);
  const template = templates.find((entry) => entry.id === id);
  const due = data.items.filter((entry) => entry.state !== 'none');
  const allSent = due.length > 0 && due.every((entry) => entry.sent);
  const next = data.items.map((entry) => entry.next).filter((day): day is string => Boolean(day)).sort()[0];
  const note = (entry: TodayItem) => {
    const standing = standingOf(entry);
    if (standing === 'sent') return t('checklist.by', { who: entry.sent!.responsible });
    if (standing === 'started') return t('checklist.answered', { done: entry.draft!.answered, total: entry.draft!.total });
    return standing === 'free' && entry.next ? t('checklist.nextDay', { day: dayName(entry.next, i18n.language) }) : scheduleText(t, entry);
  };
  return (
    <>
      {allSent && <Notice tone="success">{t('checklist.allSent')}{next && ` ${t('checklist.nextDay', { day: dayName(next, i18n.language) })}`}</Notice>}
      {!due.length && <Notice tone="info">{t('checklist.nothingDue')}{next && ` ${t('checklist.nextDay', { day: dayName(next, i18n.language) })}`}</Notice>}
      {data.items.length > 1 && (
        <div role="group" aria-label={t('checklist.choose')} className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
          {data.items.map((entry) => (
            <ChoiceTile key={entry.id} icon={ICONS[standingOf(entry)]} pressed={entry.id === id} onClick={() => void navigate({ to: '/checklist', search: { c: entry.id } as never, replace: true })}>
              <strong className="block break-words">{entry.name}</strong>
              <span className="mt-1 flex flex-wrap items-center gap-2 text-sm"><Badge state={standingOf(entry)} label={t(`checklist.standing.${standingOf(entry)}`)} /> <span>{note(entry)}</span></span>
            </ChoiceTile>
          ))}
        </div>
      )}
      {item && template ? <Chosen key={id} item={item} template={template} /> : <p className="text-sm">{t('checklist.chooseHint')}</p>}
    </>
  );
}

export function TodayPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const today = useQuery({ queryKey: ['checklist', 'today'], queryFn: () => api<Today>('GET', '/api/checklist/today'), refetchInterval: 60_000 });
  const templates = useQuery({ queryKey: ['checklist', 'templates'], queryFn: () => api<Template[]>('GET', '/api/checklist/templates') });
  const canManage = permissions.includes('checklist.manage');
  return (
    <Page wide title={t('checklist.title')}>
      <Tabs permissions={permissions} current="/checklist" />
      <Problem error={today.error ?? templates.error} />
      {today.data?.items.length === 0 && (
        <EmptyState
          text={t('checklist.noTemplates')}
          action={canManage ? <Link to="/checklist/templates" className={ACTION_SECONDARY}>{t('checklist.step.cta')}</Link> : undefined}
          note={canManage ? undefined : t('checklist.askAdmin')}
        />
      )}
      {/* Fresh answers only: what was sent a moment ago must not open again as something to do. */}
      {today.data && today.data.items.length > 0 && today.isFetchedAfterMount && templates.data && <Board data={today.data} templates={templates.data} />}
    </Page>
  );
}
