import { api, Button, Field, Page, Select, Table } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { Closet, InspectionList } from '../model.js';
import { Badge, Problem, Tabs, when } from './common.js';

type Filters = Partial<Record<'q' | 'from' | 'to' | 'closet' | 'page', string>>;

export function HistoryPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  // The filters live in the address, so a search can be shared and the back button works.
  const raw = useSearch({ strict: false }) as Record<string, unknown>;
  const filters = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value)])) as Filters;
  const set = (changes: Filters) => {
    const next = Object.fromEntries(Object.entries({ ...filters, page: '', ...changes }).filter(([, value]) => value));
    void navigate({ to: '/inspections/history', search: next as never, replace: true });
  };
  const closets = useQuery({ queryKey: ['inspections', 'closets'], queryFn: () => api<Closet[]>('GET', '/api/inspections/closets') });
  const query = new URLSearchParams(filters as Record<string, string>).toString();
  const list = useQuery({
    queryKey: ['inspections', 'history', query],
    queryFn: () => api<InspectionList>('GET', `/api/inspections/inspections?${query}`),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  });
  const page = Number(filters.page ?? 1) || 1;
  const filtered = Object.keys(filters).some((key) => key !== 'page');
  const last = Math.max(1, Math.ceil((list.data?.total ?? 0) / (list.data?.pageSize ?? 1)));
  const forExport = Object.fromEntries(Object.entries(filters).filter(([key]) => key !== 'page'));

  return (
    <Page title={t('inspections.title')}>
      <Tabs permissions={permissions} current="/inspections/history" />
      <div className="grid gap-2 sm:grid-cols-4">
        <div className="sm:col-span-2"><Field label={t('inspections.search')} type="search" value={filters.q ?? ''} onChange={(event) => set({ q: event.target.value })} /></div>
        <Field label={t('inspections.from')} type="date" value={filters.from ?? ''} onChange={(event) => set({ from: event.target.value })} />
        <Field label={t('inspections.to')} type="date" value={filters.to ?? ''} onChange={(event) => set({ to: event.target.value })} />
        <Select label={t('inspections.closet')} value={filters.closet ?? ''} onChange={(event) => set({ closet: event.target.value })}>
          <option value="">{t('inspections.any')}</option>
          {closets.data?.map((closet) => <option key={closet.id} value={closet.id}>{closet.code}</option>)}
        </Select>
        {filtered && <div className="self-end"><Button variant="secondary" onClick={() => void navigate({ to: '/inspections/history', search: {} as never, replace: true })}>{t('inspections.clear')}</Button></div>}
      </div>
      <Problem error={list.error} />
      {list.data && list.data.items.length === 0 && <p>{filtered ? t('inspections.noMatch') : t('inspections.historyEmpty')}</p>}
      {list.data && list.data.items.length > 0 && (
        <>
          <p className="flex flex-wrap items-center gap-3 text-sm opacity-80">
            {t('inspections.results', { count: list.data.total })}
            <a className="underline" href={`/api/inspections/inspections/export?${new URLSearchParams(forExport as Record<string, string>).toString()}`}>{t('inspections.export')}</a>
          </p>
          <Table headings={[t('inspections.date'), t('inspections.closet'), t('inspections.inspector'), t('inspections.photos'), t('inspections.report'), t('inspections.email')]}>
            {list.data.items.map((item) => (
              <tr key={item.id}>
                <td><Link to="/inspections/history/$id" params={{ id: item.id }} className="underline">{when(item.at, i18n.language)}</Link></td>
                <td>{item.closetCode}{item.closetLocation && <span className="opacity-70"> · {item.closetLocation}</span>}</td>
                <td>{item.inspector}</td>
                <td>{item.photos}</td>
                <td><Badge state={item.reportStatus} label={t(`inspections.reportState.${item.reportStatus}`)} /></td>
                <td>{item.imported ? '—' : <Badge state={item.emailStatus} label={t(`inspections.emailState.${item.emailStatus}`)} />}</td>
              </tr>
            ))}
          </Table>
          <div className="flex items-center gap-3">
            <Button variant="secondary" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>{t('inspections.previous')}</Button>
            <span className="text-sm">{page} / {last}</span>
            <Button variant="secondary" disabled={page >= last} onClick={() => set({ page: String(page + 1) })}>{t('inspections.next')}</Button>
          </div>
        </>
      )}
    </Page>
  );
}
