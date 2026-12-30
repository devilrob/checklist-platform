import { ACTION_PRIMARY, api, Button, EmptyState, Field, Page, Pill, Select, SidePanel, Table, Split } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { type ReactNode, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { type ActivityList, type ActivityView, type ChangeRow, REQUEST_STATES, type RequestList } from '../model.js';
import { Badge, type Me, Pager, Problem, Tabs, useWhen } from './common.js';
import { RequestWork, useRequest } from './request.js';

type Filters = Partial<Record<'view' | 'q' | 'state' | 'who' | 'result' | 'page' | 'open', string>>;
interface Part { me: Me; filters: Filters; set: (changes: Filters) => void }

const Box = ({ label, children }: { label: string; children: ReactNode }) => <section aria-label={label} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">{children}</section>;
const queryOf = (values: Record<string, string | undefined>) => new URLSearchParams(Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1]))).toString();

function RequestPanel({ id, me, onClose }: { id: string; me: Me; onClose: () => void }) {
  const { t } = useTranslation();
  const row = useRequest(id).data;
  const title = row?.displayName ?? t('provisioning.request');
  return (
    <SidePanel label={`${t('provisioning.request')}: ${title}`} icon="userPlus" title={title} {...(row && { subtitle: row.upn })} close={t('provisioning.close')} onClose={onClose}>
      <RequestWork id={id} me={me} stacked />
    </SidePanel>
  );
}

function Requests({ me, filters, set }: Part) {
  const { t } = useTranslation();
  const when = useWhen();
  const { q, state, page = '1', open = '' } = filters;
  const list = useQuery({ queryKey: ['provisioning', 'list', q, state, page], queryFn: () => api<RequestList>('GET', `/api/provisioning/requests?${queryOf({ q, state, page })}`), placeholderData: keepPreviousData, refetchInterval: 15_000 });
  const opener = useRef<HTMLElement | null>(null);
  const show = (id: string) => {
    if (id) opener.current = document.activeElement as HTMLElement | null;
    set({ page, open: id });
    if (!id) opener.current?.focus();
  };
  const { data } = list;
  if (data?.total === 0 && !q && !state) return <EmptyState text={t('provisioning.empty')} action={me.permissions.includes('provisioning.create') ? <Link to="/provisioning/new" className={ACTION_PRIMARY}>{t('provisioning.new')}</Link> : undefined} />;
  return (
    <Split name="provisioning.history" open={Boolean(open)}>
      <Box label={t('provisioning.views.requests')}>
        <Field label={t('provisioning.searchRequests')} type="search" maxLength={100} value={q ?? ''} onChange={(event) => set({ q: event.target.value })} />
        <div role="group" aria-label={t('provisioning.showOnly')} className="flex flex-wrap gap-2">
          {['', ...REQUEST_STATES].map((entry) => <Pill key={entry} pressed={(state ?? '') === entry} onClick={() => set({ state: entry })}>{t(`provisioning.requestStates.${entry || 'all'}`)}</Pill>)}
        </div>
        <Problem error={list.error} />
        {data && <p className="text-sm opacity-80">{t('provisioning.results', { count: data.total })}</p>}
        {data && data.items.length > 0 && (
          <Table headings={[t('provisioning.user'), t('provisioning.status'), t('provisioning.by'), t('provisioning.date')]}>
            {data.items.map((item) => (
              <tr key={item.id} className={item.id === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                <td><span className="min-w-0"><button type="button" className="text-left font-semibold break-words text-blue-700 underline dark:text-blue-300" aria-expanded={item.id === open} onClick={() => show(item.id)}>{item.displayName}</button><span className="block text-xs break-words opacity-80">{item.upn}{item.imported && ` · ${t('provisioning.imported')}`}</span></span></td>
                <td>
                  <span className="flex flex-wrap gap-1.5">
                    <Badge state={item.status} label={item.simulated && item.status !== 'simulated' ? `${t(`provisioning.statuses.${item.status}`)} (${t('provisioning.simulatedTag')})` : t(`provisioning.statuses.${item.status}`)} />
                    {/* Saying only "Created" would hide what is left. */}
                    {item.attention.filter((what) => what !== 'failed' && what !== 'groups_missing').map((what) => <Badge key={what} state={what === 'cloud_failed' ? 'failed' : 'attention'} label={t(`provisioning.attention.${what}`)} />)}
                    {item.open > 0 && !item.attention.includes('cloud_paused') && <Badge state="waiting" label={t('provisioning.groupsWaiting', { count: item.open })} />}
                  </span>
                </td>
                <td className="break-words">{item.actor}</td>
                <td>{when(item.at)}</td>
              </tr>
            ))}
          </Table>
        )}
        {data && <Pager page={Number(page)} total={data.total} pageSize={data.pageSize} onPage={(next) => set({ page: String(next) })} />}
      </Box>
      {open && <RequestPanel key={open} id={open} me={me} onClose={() => show('')} />}
    </Split>
  );
}

function Changes({ filters, set }: Part) {
  const { t } = useTranslation();
  const when = useWhen();
  const { q, page = '1' } = filters;
  const list = useQuery({ queryKey: ['provisioning', 'changes', q, page], queryFn: () => api<{ items: ChangeRow[]; total: number; pageSize: number }>('GET', `/api/provisioning/membership/changes?${queryOf({ q, page })}`), placeholderData: keepPreviousData });
  const { data } = list;
  return (
    <Box label={t('provisioning.views.changes')}>
      <Field label={t('provisioning.searchChanges')} type="search" maxLength={100} value={q ?? ''} onChange={(event) => set({ q: event.target.value })} />
      <Problem error={list.error} />
      {data?.total === 0 && <p>{t(q ? 'provisioning.noMatch' : 'provisioning.noChanges')}</p>}
      {data && data.items.length > 0 && (
        <Table headings={[t('provisioning.user'), t('provisioning.group'), t('provisioning.action'), t('provisioning.status'), t('provisioning.reason'), t('provisioning.by'), t('provisioning.date')]}>
          {data.items.map((row) => (
            <tr key={row.id}>
              <td>{row.identity}</td><td className="break-words">{row.resourceName}</td><td>{t(`provisioning.actions.${row.action}`)}</td>
              <td><Badge state={row.status} label={t(`provisioning.changeLabels.${row.status}`)} /></td>
              <td className="break-words">{row.reason}</td><td className="break-words">{row.actor}</td><td>{when(row.at)}</td>
            </tr>
          ))}
        </Table>
      )}
      {data && <Pager page={Number(page)} total={data.total} pageSize={data.pageSize} onPage={(next) => set({ page: String(next) })} />}
    </Box>
  );
}

/** The parts of an entry worth reading at a glance, in this order. */
const SHOWN = ['sam', 'identity', 'group', 'groups', 'action', 'outcome', 'reason', 'account'] as const;
const describe = (detail: Record<string, unknown>) => SHOWN.flatMap((key) => {
  const value = detail[key];
  return value === undefined || value === '' ? [] : [Array.isArray(value) ? value.join(', ') : String(value)];
}).join(' · ');

function Activity({ filters, set }: Part) {
  const { t } = useTranslation();
  const when = useWhen();
  const { q, result, page = '1' } = filters;
  const who = (['people', 'automatic', 'all'] as const).find((entry) => entry === filters.who) ?? 'people' satisfies ActivityView;
  const list = useQuery({ queryKey: ['provisioning', 'activity', who, q, result, page], queryFn: () => api<ActivityList>('GET', `/api/provisioning/activity?${queryOf({ view: who, q, result, page })}`), placeholderData: keepPreviousData });
  const { data } = list;
  const counts = (values: Record<string, number>, prefix: string) => Object.entries(values).map(([status, total]) => `${t(`provisioning.${prefix}.${status}`, { defaultValue: status })}: ${total}`).join(' · ') || t('provisioning.none');
  return (
    <Box label={t('provisioning.views.activity')}>
      {data && (
        <div className="space-y-1 text-sm">
          <h2 className="text-base font-semibold">{t('provisioning.lastDays', { count: data.summary.days })}</h2>
          <p>{t('provisioning.accountsSummary')}: {counts(data.summary.requests, 'statuses')}</p>
          <p>{t('provisioning.changesSummary')}: {counts(data.summary.changes, 'changeLabels')}</p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_16rem]">
        <Field label={t('provisioning.activitySearch')} type="search" maxLength={100} value={q ?? ''} onChange={(event) => set({ q: event.target.value })} />
        <Select label={t('provisioning.activityResult')} value={result ?? ''} onChange={(event) => set({ result: event.target.value })}>
          {['', 'ok', 'failed'].map((entry) => <option key={entry} value={entry}>{t(`provisioning.activityResults.${entry || 'any'}`)}</option>)}
        </Select>
      </div>
      <div role="group" aria-label={t('provisioning.showOnly')} className="flex flex-wrap gap-2">
        {(['people', 'automatic', 'all'] as const).map((entry) => <Pill key={entry} pressed={entry === who} onClick={() => set({ who: entry })}>{t(`provisioning.activityViews.${entry}`)}</Pill>)}
      </div>
      <Problem error={list.error} />
      {data?.items.length === 0 && <p>{t('provisioning.noMatch')}</p>}
      {data && data.items.length > 0 && (
        <Table headings={[t('provisioning.action'), t('provisioning.detailColumn'), t('provisioning.by'), t('provisioning.date')]}>
          {data.items.map((row) => (
            <tr key={row.id}>
              <td>{t(`provisioning.events.${row.action.replace('provisioning.', '').replaceAll('.', '_')}`, { defaultValue: row.action })}</td>
              <td className="break-all">{describe(row.detail)}{row.detail.simulated === true && ` (${t('provisioning.simulatedTag')})`}</td><td className="break-words">{row.actor}</td><td>{when(row.at)}</td>
            </tr>
          ))}
        </Table>
      )}
      {data && <Pager page={Number(page)} total={data.total} pageSize={data.pageSize} onPage={(next) => set({ page: String(next) })} />}
    </Box>
  );
}

const PARTS = { requests: Requests, changes: Changes, activity: Activity };

export function HistoryPage({ me }: { me: Me }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const raw = useSearch({ strict: false }) as Record<string, unknown>;
  const filters = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value)])) as Filters;
  const go = (search: Filters) => void navigate({ to: '/provisioning/history', search: Object.fromEntries(Object.entries(search).filter(([, value]) => value)) as never, replace: true });
  const views = ([me.permissions.includes('provisioning.read') && 'requests', me.permissions.includes('provisioning.review') && 'changes', me.permissions.includes('provisioning.manage') && 'activity'] as const).filter((entry) => entry !== false);
  const view = views.find((entry) => entry === filters.view) ?? views[0]!;
  const Part = PARTS[view];
  return (
    <Page wide title={t('provisioning.title')}>
      <Tabs permissions={me.permissions} current="/provisioning/history" />
      {views.length > 1 && (
        <div role="group" aria-label={t('provisioning.history')} className="flex flex-wrap gap-2">
          {views.map((entry) => <Button key={entry} variant={entry === view ? 'primary' : 'secondary'} aria-pressed={entry === view} onClick={() => go({ view: entry })}>{t(`provisioning.views.${entry}`)}</Button>)}
        </div>
      )}
      {/* A filter that changes starts again from the first page. */}
      <Part key={view} me={me} filters={filters} set={(changes) => go({ ...filters, page: '', ...changes })} />
    </Page>
  );
}
