import { api, Button, Field, Page, Select, Table } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { type IncidentList, TYPES } from '../model.js';
import { Badge, Problem, Tabs, when } from './common.js';

type Filters = Partial<Record<'q' | 'state' | 'type' | 'from' | 'to' | 'page', string>>;

export function ListPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const raw = useSearch({ strict: false }) as Record<string, unknown>;
  const filters = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value)])) as Filters;
  const set = (changes: Filters) => {
    const next = Object.fromEntries(Object.entries({ ...filters, page: '', ...changes }).filter(([, value]) => value));
    void navigate({ to: '/notifications', search: next as never, replace: true });
  };
  const query = new URLSearchParams(filters as Record<string, string>).toString();
  const list = useQuery({
    queryKey: ['notifications', 'list', query],
    queryFn: () => api<IncidentList>('GET', `/api/notifications/incidents?${query}`),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  });
  const page = Number(filters.page ?? 1) || 1;
  const last = Math.max(1, Math.ceil((list.data?.total ?? 0) / (list.data?.pageSize ?? 1)));
  const filtered = Object.keys(filters).some((key) => key !== 'page');
  return (
    <Page title={t('notifications.title')}>
      <Tabs permissions={permissions} current="/notifications" />
      <div className="grid gap-2 sm:grid-cols-4">
        <div className="sm:col-span-2"><Field label={t('notifications.search')} type="search" value={filters.q ?? ''} onChange={(event) => set({ q: event.target.value })} /></div>
        <Select label={t('notifications.show')} value={filters.state ?? ''} onChange={(event) => set({ state: event.target.value })}>
          {['', 'open', 'finished', 'archived', 'all'].map((state) => <option key={state} value={state}>{t(`notifications.states.${state || 'default'}`)}</option>)}
        </Select>
        <Select label={t('notifications.kind')} value={filters.type ?? ''} onChange={(event) => set({ type: event.target.value })}>
          <option value="">{t('notifications.any')}</option>
          {TYPES.map((type) => <option key={type} value={type}>{t(`notifications.types.${type}`)}</option>)}
        </Select>
        <Field label={t('notifications.from')} type="date" value={filters.from ?? ''} onChange={(event) => set({ from: event.target.value })} />
        <Field label={t('notifications.to')} type="date" value={filters.to ?? ''} onChange={(event) => set({ to: event.target.value })} />
        {filtered && <div className="self-end"><Button variant="secondary" onClick={() => void navigate({ to: '/notifications', search: {} as never, replace: true })}>{t('notifications.clear')}</Button></div>}
      </div>
      <Problem error={list.error} />
      {list.data && list.data.items.length === 0 && <p>{filtered ? t('notifications.noMatch') : t('notifications.empty')}</p>}
      {list.data && list.data.items.length > 0 && (
        <>
          <p className="text-sm opacity-80">{t('notifications.results', { count: list.data.total })}</p>
          <Table headings={[t('notifications.number'), t('notifications.kind'), t('notifications.about'), t('notifications.status'), t('notifications.date'), t('notifications.email')]}>
            {list.data.items.map((item) => (
              <tr key={item.id}>
                <td><Link to="/notifications/$id" params={{ id: item.id }} className="underline">{item.number}</Link></td>
                <td>{t(`notifications.types.${item.type}`)}</td>
                <td>{item.title}{item.archived && <span className="opacity-70"> · {t('notifications.archived')}</span>}</td>
                <td><Badge state={item.status} label={t(`notifications.status_.${item.status}`, { defaultValue: item.status })} /></td>
                <td>{when(item.at, i18n.language)}</td>
                <td>{item.scheduledFor ? t('notifications.scheduledFor', { when: when(item.scheduledFor, i18n.language) }) : item.email ? <Badge state={item.email} label={t(`notifications.emailState.${item.email}`)} /> : '—'}</td>
              </tr>
            ))}
          </Table>
          <div className="flex items-center gap-3">
            <Button variant="secondary" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>{t('notifications.previous')}</Button>
            <span className="text-sm">{page} / {last}</span>
            <Button variant="secondary" disabled={page >= last} onClick={() => set({ page: String(page + 1) })}>{t('notifications.next')}</Button>
          </div>
        </>
      )}
    </Page>
  );
}
