import { api, Button, Confirm, Field, Page, Pill, Table, useSettled } from '@platform/ui';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { ACTIVITY, type ActivityList, type ActivityRow, PAGE_SIZE, type TrashRow } from '../pin.js';
import { Pager, Problem, Tabs, useWhen } from './common.js';

type Search = Partial<Record<'view' | 'q' | 'kind' | 'page', string>>;

/** What was done, in words. */
export function useEvent(): (action: string) => string {
  const { t } = useTranslation();
  return (action) => t(`printers.events.${action.replace('printer.', '').replaceAll('.', '_')}`, { defaultValue: action });
}

/** Which data changed, or in what way it was done. */
export function Changed({ detail }: { detail: Record<string, unknown> | null }) {
  const { t } = useTranslation();
  const changed = detail?.changed && typeof detail.changed === 'object' ? Object.keys(detail.changed) : [];
  const parts = [
    ...changed.map((key) => t(`printers.${key === 'departmentId' ? 'department' : key}`, { defaultValue: key })),
    ...(typeof detail?.what === 'string' ? [t(`printers.step.${detail.what}`, { defaultValue: detail.what })] : []),
    ...(typeof detail?.purpose === 'string' ? [t(`printers.purposes.${detail.purpose}`, { defaultValue: detail.purpose })] : []),
    ...(typeof detail?.name === 'string' ? [detail.name] : []),
    ...(typeof detail?.created === 'number' ? [t('printers.people', { count: detail.created })] : []),
  ];
  return parts.length ? <span className="block break-words">{parts.join(', ')}</span> : null;
}

function About({ row }: { row: ActivityRow }) {
  const { t } = useTranslation();
  const more = row.count - row.people.length;
  if (row.count === 0) return <>—</>;
  return <>{row.people.length === 0 ? (row.count === 1 ? t('printers.gone') : t('printers.people', { count: row.count })) : `${row.people.join(', ')}${more > 0 ? ` +${more}` : ''}`}</>;
}

function Activity({ search, go }: { search: Search; go: (changes: Search) => void }) {
  const { t } = useTranslation();
  const when = useWhen();
  const event = useEvent();
  const { kind = '', page = '1' } = search;
  const q = useSettled(search.q ?? '', 250);
  const list = useQuery({ queryKey: ['printers', 'activity', q, kind, page], queryFn: () => api<ActivityList>('GET', `/api/printers/activity?${new URLSearchParams({ q, kind, page })}`), placeholderData: keepPreviousData });
  const { data } = list;
  return (
    <>
      <Field label={t('printers.searchActivity')} type="search" maxLength={100} value={search.q ?? ''} onChange={(input) => go({ q: input.target.value })} />
      <div role="group" aria-label={t('printers.showOnly')} className="flex flex-wrap gap-2">
        {['', ...Object.keys(ACTIVITY)].map((entry) => <Pill key={entry} pressed={entry === kind} onClick={() => go({ kind: entry })}>{t(`printers.kinds.${entry || 'all'}`)}</Pill>)}
      </div>
      <Problem error={list.error} />
      {data?.total === 0 && <p>{t(q || kind ? 'printers.noMatchActivity' : 'printers.activityEmpty')}</p>}
      {data && data.items.length > 0 && (
        <Table headings={[t('printers.whatHappened'), t('printers.whoAbout'), t('printers.by'), t('printers.when')]}>
          {data.items.map((row) => (
            <tr key={row.id}>
              <td><span className="min-w-0"><strong>{event(row.action)}</strong><Changed detail={row.detail} /></span></td>
              <td className="break-words"><About row={row} /></td><td className="break-words">{row.actor}</td><td>{when(row.at)}</td>
            </tr>
          ))}
        </Table>
      )}
      {data && <Pager page={Number(page)} total={data.total} pageSize={PAGE_SIZE} onPage={(next) => go({ page: String(next) })} />}
    </>
  );
}

function Trash() {
  const { t } = useTranslation();
  const when = useWhen();
  const queries = useQueryClient();
  const trash = useQuery({ queryKey: ['printers', 'trash'], queryFn: () => api<TrashRow[]>('GET', '/api/printers/trash') });
  const change = useMutation({ mutationFn: ({ method, path }: { method: 'POST' | 'DELETE'; path: string }) => api(method, `/api/printers/trash/${path}`), onSettled: () => queries.invalidateQueries({ queryKey: ['printers'] }) });
  return (
    <>
      <p className="text-sm opacity-80">{t('printers.trashHelp')}</p>
      <Problem error={trash.error ?? change.error} />
      {trash.data?.length === 0 && <p>{t('printers.trashEmpty')}</p>}
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {trash.data?.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="min-w-0"><strong className="block break-words">{row.name}</strong><span className="block text-sm break-words opacity-80">{row.email} · {t('printers.deletedBy', { date: when(row.deletedAt), who: row.deletedBy })}</span></span>
            <span className="flex gap-2">
              <Button variant="secondary" disabled={change.isPending} aria-label={`${t('printers.recover')}: ${row.name}`} onClick={() => change.mutate({ method: 'POST', path: `${row.id}/restore` })}>{t('printers.recover')}</Button>
              <Confirm trigger={t('printers.purge')} title={t('printers.confirmPurge', { name: row.name })} confirm={t('printers.purge')} cancel={t('printers.cancel')} disabled={change.isPending} onConfirm={() => change.mutate({ method: 'DELETE', path: row.id })} />
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function HistoryPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const search = Object.fromEntries(Object.entries(useSearch({ strict: false }) as Record<string, unknown>).map(([key, value]) => [key, String(value)])) as Search;
  const go = (next: Search) => void navigate({ to: '/printers/history', search: Object.fromEntries(Object.entries(next).filter(([, value]) => value)) as never, replace: true });
  const trash = search.view === 'trash';
  return (
    <Page wide title={t('printers.title')}>
      <Tabs current="/printers/history" />
      <div role="group" aria-label={t('printers.history')} className="flex flex-wrap gap-2">
        <Button variant={trash ? 'secondary' : 'primary'} aria-pressed={!trash} onClick={() => go({})}>{t('printers.allActivity')}</Button>
        <Button variant={trash ? 'primary' : 'secondary'} aria-pressed={trash} onClick={() => go({ view: 'trash' })}>{t('printers.trash')}</Button>
      </div>
      <section aria-label={t(trash ? 'printers.trash' : 'printers.allActivity')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        {trash ? <Trash /> : <Activity search={search} go={(changes) => go({ ...search, page: '', ...changes })} />}
      </section>
    </Page>
  );
}
