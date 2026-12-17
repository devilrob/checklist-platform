import { api, Button, Field, Page, Select, Table } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { Closet, Field as FieldRow, InspectionList, Summary } from '../model.js';
import { Badge, Problem, Tabs, when } from './common.js';

type Filters = Partial<Record<'q' | 'from' | 'to' | 'closet' | 'page' | 'field' | 'value' | 'weekdays', string>>;

/** Local calendar day, as the date inputs write it. */
const dayText = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const daysAgo = (count: number) => dayText(new Date(Date.now() - count * 86_400_000));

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
  const fieldRows = useQuery({ queryKey: ['inspections', 'fields'], queryFn: () => api<FieldRow[]>('GET', '/api/inspections/fields') });
  const chosenField = fieldRows.data?.find((entry) => entry.id === filters.field);
  const days = (filters.weekdays ?? '').split(',').filter(Boolean);
  const toggleDay = (day: string) => set({ weekdays: (days.includes(day) ? days.filter((entry) => entry !== day) : [...days, day]).sort().join(',') });
  const query = new URLSearchParams(filters as Record<string, string>).toString();
  const list = useQuery({
    queryKey: ['inspections', 'history', query],
    queryFn: () => api<InspectionList>('GET', `/api/inspections/inspections?${query}`),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  });
  const summaryBy = filters.field || 'closet';
  const summary = useQuery({
    queryKey: ['inspections', 'summary', query, summaryBy],
    queryFn: () => api<Summary>('GET', `/api/inspections/inspections/summary?${new URLSearchParams({ ...(filters as Record<string, string>), by: summaryBy }).toString()}`),
    placeholderData: keepPreviousData,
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
        <div className="flex flex-wrap items-end gap-2 sm:col-span-4" role="group" aria-label={t('inspections.shortcuts')}>
          <Button variant="secondary" onClick={() => set({ from: daysAgo(0), to: daysAgo(0) })}>{t('inspections.today')}</Button>
          <Button variant="secondary" onClick={() => set({ from: daysAgo(6), to: daysAgo(0) })}>{t('inspections.last7')}</Button>
          <Button variant="secondary" onClick={() => set({ from: daysAgo(29), to: daysAgo(0) })}>{t('inspections.last30days')}</Button>
          <Button variant="secondary" onClick={() => set({ from: '', to: '' })}>{t('inspections.allTime')}</Button>
        </div>
        <Select label={t('inspections.byField')} value={filters.field ?? ''} onChange={(event) => set({ field: event.target.value, value: '' })}>
          <option value="">{t('inspections.any')}</option>
          {fieldRows.data?.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </Select>
        {chosenField && (
          <Select label={t('inspections.valueLabel')} value={filters.value ?? ''} onChange={(event) => set({ value: event.target.value })}>
            <option value="">{t('inspections.any')}</option>
            {chosenField.values.map((entry) => <option key={entry.id} value={entry.label}>{entry.label}</option>)}
          </Select>
        )}
        <fieldset className="flex flex-wrap items-center gap-2 text-sm sm:col-span-2">
          <legend className="sr-only">{t('inspections.weekdaysFilter')}</legend>
          {(t('inspections.weekdays', { returnObjects: true }) as string[]).map((name, day) => (
            <label key={name} className="flex items-center gap-1"><input type="checkbox" checked={days.includes(String(day))} onChange={() => toggleDay(String(day))} />{name}</label>
          ))}
        </fieldset>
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
            <a className="underline" href={`/api/inspections/inspections/export?${new URLSearchParams({ ...(forExport as Record<string, string>), format: 'xlsx' }).toString()}`}>{t('inspections.exportExcel')}</a>
          </p>
          {summary.data && summary.data.groups.length > 0 && (
            <section aria-label={t('inspections.summary')} className="space-y-1">
              <h2 className="text-sm font-semibold">{t('inspections.summaryBy', { by: chosenField?.name ?? t('inspections.closet') })}</h2>
              {summary.data.groups.slice(0, 12).map((group) => (
                <div key={group.label} className="flex items-center gap-2 text-sm">
                  <span className="w-32 truncate" title={group.label}>{group.label}</span>
                  <span className="h-3 rounded" style={{ width: `${Math.max(2, Math.round((group.count / summary.data.total) * 100))}%`, background: group.color || '#64748b' }} role="img" aria-label={`${group.count}`} />
                  <span>{group.count}</span>
                </div>
              ))}
            </section>
          )}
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
