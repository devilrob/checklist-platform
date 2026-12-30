import { ACTION_PRIMARY, api, Button, Confirm, EmptyState, Field, FilterFold, Icon, Notice, Page, Pill, Select, SidePanel, Table, Split } from '@platform/ui';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type IncidentList, TYPES } from '../model.js';
import { Badge, KIND_ICON, Problem, Standing, Tabs, useConfig, when } from './common.js';
import { Attentions, Emails, Facts, Timeline, useNotice } from './notice.js';

type Filters = Partial<Record<'q' | 'state' | 'type' | 'from' | 'to' | 'page' | 'open', string>>;

/** A notice beside the list, to read it; working on it has its own screen. */
function NoticePanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const notice = useNotice(id);
  const item = notice.data;
  const title = item?.title ?? t('notifications.notice');
  return (
    <SidePanel label={`${t('notifications.notice')}: ${title}`} icon={item ? KIND_ICON[item.type] : 'bell'} title={title} {...(item && { subtitle: `${t(`notifications.types.${item.type}`)} · ${item.number}` })} close={t('notifications.close')} onClose={onClose}>
      <Problem error={notice.error} />
      {item && (
        <>
          <p><Standing item={item} /></p>
          {item.archived && <Notice tone="info">{t('notifications.archivedWhy', { reason: item.archiveReason })}</Notice>}
          <Attentions item={item} />
          <Link to="/notifications/$id" params={{ id }} className={ACTION_PRIMARY}>{t('notifications.openIt')}</Link>
          <h3 className="font-semibold">{t('notifications.timeline')}</h3>
          <Timeline item={item} />
          <h3 className="font-semibold">{t('notifications.content')}</h3>
          <Facts item={item} />
          <h3 className="font-semibold">{t('notifications.emails')}</h3>
          <Emails item={item} />
        </>
      )}
    </SidePanel>
  );
}

export function HistoryPage({ me }: { me: { permissions: string[] } }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const zone = useConfig().data?.zone;
  const raw = useSearch({ strict: false }) as Record<string, unknown>;
  const { open = '', ...filters } = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value)])) as Filters;
  const go = (search: Filters) => void navigate({ to: '/notifications/history', search: Object.fromEntries(Object.entries(search).filter(([, value]) => value)) as never, replace: true });
  const [picked, setPicked] = useState<string[]>([]);
  // What is no longer in sight must not stay chosen.
  const set = (changes: Filters) => { setPicked([]); go({ ...filters, page: '', ...changes }); };
  const opener = useRef<HTMLElement | null>(null);
  const show = (id: string) => {
    if (id) opener.current = document.activeElement as HTMLElement | null;
    go({ ...filters, open: id });
    if (!id) opener.current?.focus();
  };
  const query = new URLSearchParams({ ...(filters as Record<string, string>), state: filters.state ?? 'all' }).toString();
  const list = useQuery({ queryKey: ['notifications', 'list', query], queryFn: () => api<IncidentList>('GET', `/api/notifications/incidents?${query}`), placeholderData: keepPreviousData, refetchInterval: 15_000 });
  const canSend = me.permissions.includes('notifications.send');
  const [reason, setReason] = useState('');
  const archive = useMutation({
    mutationFn: () => api<{ archived: number }>('POST', '/api/notifications/incidents/archive', { ids: picked, reason }),
    onSuccess: () => { setPicked([]); setReason(''); set({}); void queries.invalidateQueries({ queryKey: ['notifications'] }); },
  });
  const free = list.data?.items.filter((item) => !item.archived) ?? [];
  const toggle = (id: string) => setPicked((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));
  const page = Number(filters.page ?? 1) || 1;
  const last = Math.max(1, Math.ceil((list.data?.total ?? 0) / (list.data?.pageSize ?? 1)));
  const filtered = Object.keys(filters).some((key) => key !== 'page');
  const empty = list.data?.total === 0;
  return (
    <Page wide title={t('notifications.title')}>
      <Tabs permissions={me.permissions} current="/notifications/history" />
      <Problem error={list.error} />
      {empty && !filtered && <EmptyState text={t('notifications.empty')} action={canSend ? <Link to="/notifications/new" className={ACTION_PRIMARY}>{t('notifications.new')}</Link> : undefined} />}
      {(filtered || (list.data && !empty)) && (
        <Split name="notifications.history" open={Boolean(open)}>
          <section aria-label={t('notifications.history')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <Field label={t('notifications.search')} placeholder={t('notifications.searchHint')} type="search" value={filters.q ?? ''} onChange={(event) => set({ q: event.target.value })} />
            <div role="group" aria-label={t('notifications.show')} className="flex flex-wrap gap-2">
              {(['', 'open', 'finished', 'archived'] as const).map((state) => <Pill key={state} pressed={(filters.state ?? '') === state} onClick={() => set({ state })}>{t(`notifications.states.${state || 'all'}`)}</Pill>)}
            </div>
            <FilterFold label={t('notifications.filters')} active={[filters.type, filters.from, filters.to].filter(Boolean).length}>
              <div className="grid gap-3 sm:grid-cols-3">
                <Select label={t('notifications.kind')} value={filters.type ?? ''} onChange={(event) => set({ type: event.target.value })}>
                  <option value="">{t('notifications.any')}</option>
                  {TYPES.map((type) => <option key={type} value={type}>{t(`notifications.types.${type}`)}</option>)}
                </Select>
                <Field label={t('notifications.from')} type="date" value={filters.from ?? ''} onChange={(event) => set({ from: event.target.value })} />
                <Field label={t('notifications.until')} type="date" value={filters.to ?? ''} onChange={(event) => set({ to: event.target.value })} />
              </div>
            </FilterFold>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {list.data && <span className="opacity-80">{t('notifications.results', { count: list.data.total })}</span>}
              {filtered && <Button variant="secondary" onClick={() => { setPicked([]); go({}); }}>{t('notifications.clear')}</Button>}
              {canSend && free.length > 0 && <Button variant="secondary" onClick={() => setPicked(picked.length === free.length ? [] : free.map((item) => item.id))}>{picked.length === free.length ? t('notifications.selectNone') : t('notifications.selectAll', { count: free.length })}</Button>}
            </div>
            {picked.length > 0 && (
              <div className="flex flex-wrap items-end gap-3 rounded-lg bg-blue-50 p-3 dark:bg-blue-950/50">
                <Field label={t('notifications.reason')} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
                <Confirm trigger={t('notifications.archiveSelected', { count: picked.length })} title={t('notifications.confirmArchiveMany', { count: picked.length })} confirm={t('notifications.archiveIt')} cancel={t('notifications.cancel')} disabled={!reason.trim()} busy={archive.isPending} onConfirm={() => archive.mutate()} />
              </div>
            )}
            <Problem error={archive.error} />
            {archive.isSuccess && <Notice tone="success">{t('notifications.archivedMany', { count: archive.data.archived })}</Notice>}
            {empty && <p>{t('notifications.noMatch')}</p>}
            {list.data && list.data.items.length > 0 && (
              <Table headings={[...(canSend ? [''] : []), t('notifications.notice'), t('notifications.status'), t('notifications.date'), t('notifications.email')]}>
                {list.data.items.map((item) => (
                  <tr key={item.id} className={item.id === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                    {canSend && <td>{!item.archived && <input type="checkbox" aria-label={t('notifications.select', { number: item.number })} checked={picked.includes(item.id)} onChange={() => toggle(item.id)} />}</td>}
                    <td>
                      <span className="flex items-center gap-3">
                        <Icon name={KIND_ICON[item.type]} className="h-6 w-6 shrink-0" />
                        <span className="min-w-0"><button type="button" className="text-left font-semibold break-words text-blue-700 underline dark:text-blue-300" aria-expanded={item.id === open} onClick={() => show(item.id)}>{item.title || item.number}</button><span className="block text-xs opacity-80">{t(`notifications.types.${item.type}`)} · {item.number}</span></span>
                      </span>
                    </td>
                    <td><span className="flex flex-wrap gap-2">{item.archived ? <Badge state="archived" label={t('notifications.archived')} /> : <Standing item={item} />}</span></td>
                    <td>{when(item.at, i18n.language, zone)}</td>
                    <td>{item.scheduledFor ? t('notifications.goesOut', { when: when(item.scheduledFor, i18n.language, zone) }) : item.email ? <Badge state={item.email} label={t(`notifications.emailState.${item.email}`)} /> : '—'}</td>
                  </tr>
                ))}
              </Table>
            )}
            {(last > 1 || page > 1) && (
              <div className="flex items-center gap-3">
                <Button variant="secondary" disabled={page <= 1} onClick={() => set({ page: String(Math.min(page - 1, last)) })}>{t('notifications.previous')}</Button>
                <span className="text-sm">{page} / {last}</span>
                <Button variant="secondary" disabled={page >= last} onClick={() => set({ page: String(page + 1) })}>{t('notifications.next')}</Button>
              </div>
            )}
          </section>
          {open && <NoticePanel key={open} id={open} onClose={() => show('')} />}
        </Split>
      )}
    </Page>
  );
}
