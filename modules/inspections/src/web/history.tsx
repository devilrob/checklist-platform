import { api, Button, EmptyState, Field, FilterFold, Page, Pill, Select, Table, Split } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Closet, Field as FieldRow, InspectionList, Summary } from '../model.js';
import { Badge, Chip, Problem, Tabs, when } from './common.js';
import { DetailPanel } from './detail.js';

type Filters = Partial<Record<'q' | 'from' | 'to' | 'closet' | 'page' | 'field' | 'value' | 'weekdays' | 'open', string>>;

const daysBefore = (day: string, count: number) => new Date(Date.parse(`${day}T12:00:00Z`) - count * 86_400_000).toISOString().slice(0, 10);
const PERIODS = [['today', 0], ['last7', 6], ['last30days', 29]] as const;

export function HistoryPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  // The filters live in the address, so a search can be shared and the back button works.
  const raw = useSearch({ strict: false }) as Record<string, unknown>;
  const { open = '', ...filters } = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value)])) as Filters;
  const set = (changes: Filters) => {
    const next = Object.fromEntries(Object.entries({ ...filters, page: '', ...changes }).filter(([, value]) => value));
    void navigate({ to: '/inspections/history', search: next as never, replace: true });
  };
  const opener = useRef<HTMLElement | null>(null);
  const show = (id: string) => {
    if (id) opener.current = document.activeElement as HTMLElement | null;
    void navigate({ to: '/inspections/history', search: { ...filters, ...(id && { open: id }) } as never, replace: true });
    if (!id) opener.current?.focus();
  };
  // The day is the company's, given by the server, not the browser's.
  const config = useQuery({ queryKey: ['inspections', 'config'], queryFn: () => api<{ today: string }>('GET', '/api/inspections/config') });
  const today = config.data?.today;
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

  const empty = list.data?.total === 0;
  const exportTo = (format?: string) => `/api/inspections/inspections/export?${new URLSearchParams({ ...(forExport as Record<string, string>), ...(format && { format }) }).toString()}`;

  return (
    <Page wide title={t('inspections.title')}>
      <Tabs permissions={permissions} current="/inspections/history" />
      <Problem error={list.error ?? config.error} />
      {empty && !filtered && <EmptyState text={t('inspections.historyEmpty')} />}
      {(filtered || (list.data && !empty)) && (
        <Split name="inspections.history" open={Boolean(open)}>
          <section aria-label={t('inspections.history')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <Field label={t('inspections.search')} placeholder={t('inspections.searchHint')} type="search" value={filters.q ?? ''} onChange={(event) => set({ q: event.target.value })} />
            <div role="group" aria-label={t('inspections.shortcuts')} className="flex flex-wrap gap-2">
              <Pill pressed={!filters.from && !filters.to} onClick={() => set({ from: '', to: '' })}>{t('inspections.allTime')}</Pill>
              {today && PERIODS.map(([key, days]) => (
                <Pill key={key} pressed={filters.from === daysBefore(today, days) && filters.to === today} onClick={() => set({ from: daysBefore(today, days), to: today })}>{t(`inspections.${key}`)}</Pill>
              ))}
            </div>
            <FilterFold label={t('inspections.moreFilters')} active={[filters.from, filters.to, filters.closet, filters.field, filters.value, filters.weekdays].filter(Boolean).length}>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label={t('inspections.from')} type="date" value={filters.from ?? ''} onChange={(event) => set({ from: event.target.value })} />
                <Field label={t('inspections.to')} type="date" value={filters.to ?? ''} onChange={(event) => set({ to: event.target.value })} />
                <Select label={t('inspections.closet')} value={filters.closet ?? ''} onChange={(event) => set({ closet: event.target.value })}>
                  <option value="">{t('inspections.any')}</option>
                  {closets.data?.map((closet) => <option key={closet.id} value={closet.id}>{closet.code}</option>)}
                </Select>
                <Select label={t('inspections.fieldName')} value={filters.field ?? ''} onChange={(event) => set({ field: event.target.value, value: '' })}>
                  <option value="">{t('inspections.any')}</option>
                  {fieldRows.data?.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
                </Select>
                {chosenField && (
                  <Select label={t('inspections.valueLabel')} value={filters.value ?? ''} onChange={(event) => set({ value: event.target.value })}>
                    <option value="">{t('inspections.any')}</option>
                    {chosenField.values.map((entry) => <option key={entry.id} value={entry.label}>{entry.label}</option>)}
                  </Select>
                )}
              </div>
              <div role="group" aria-label={t('inspections.weekdaysFilter')} className="flex flex-wrap gap-2 pt-3">
                {(t('inspections.weekdays', { returnObjects: true }) as string[]).map((name, day) => <Pill key={name} pressed={days.includes(String(day))} onClick={() => toggleDay(String(day))}>{name}</Pill>)}
              </div>
            </FilterFold>
            {empty && <EmptyState text={t('inspections.noMatch')} action={<Button variant="secondary" onClick={() => void navigate({ to: '/inspections/history', search: {} as never, replace: true })}>{t('inspections.clear')}</Button>} />}
            {list.data && list.data.items.length > 0 && (
              <>
                <p className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="opacity-80">{t('inspections.results', { count: list.data.total })}</span>
                  <a className="underline" href={exportTo()}>{t('inspections.export')}</a>
                  <a className="underline" href={exportTo('xlsx')}>{t('inspections.exportExcel')}</a>
                </p>
                {summary.data && summary.data.groups.length > 0 && (
                  <details className="text-sm">
                    <summary className="cursor-pointer font-medium">{t('inspections.summaryBy', { by: chosenField?.name ?? t('inspections.closet') })}</summary>
                    <ul className="space-y-1 pt-2">
                      {summary.data.groups.slice(0, 12).map((group) => (
                        <li key={group.label} className="flex items-center gap-2">
                          <span className="w-32 shrink-0 truncate" title={group.label}>{group.label}</span>
                          <span className="min-w-0 flex-1"><span aria-hidden="true" className="block h-3 rounded" style={{ width: `${Math.max(2, Math.round((group.count / summary.data.total) * 100))}%`, background: group.color || '#64748b' }} /></span>
                          <span className="w-10 text-right">{group.count}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                <Table headings={[t('inspections.date'), t('inspections.closet'), t('inspections.inspector'), t('inspections.result'), t('inspections.report')]}>
                  {list.data.items.map((item) => (
                    <tr key={item.id} className={item.id === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                      <td><button type="button" className="text-left font-semibold text-blue-700 underline dark:text-blue-300" aria-expanded={item.id === open} onClick={() => show(item.id)}>{when(item.at, i18n.language)}</button></td>
                      <td>{item.closetCode}{item.closetLocation && <span className="block text-xs opacity-80">{item.closetLocation}</span>}</td>
                      <td>{item.inspector}</td>
                      <td>
                        <span className="flex flex-wrap gap-x-3 gap-y-1">{item.answers.map((answer) => <span key={answer.name}><span className="opacity-80">{answer.name}:</span> <Chip label={answer.label} color={answer.color} /></span>)}</span>
                        {item.photos > 0 && <span className="block text-xs opacity-80">{t('inspections.photoCount', { count: item.photos })}</span>}
                      </td>
                      <td>
                        <span className="flex flex-wrap gap-2">
                          <Badge state={item.reportStatus} label={t(`inspections.reportState.${item.reportStatus}`)} />
                          {!item.imported && <Badge state={item.emailStatus} label={t(`inspections.emailState.${item.emailStatus}`)} />}
                        </span>
                      </td>
                    </tr>
                  ))}
                </Table>
              </>
            )}
            {last > 1 && (
              <div className="flex items-center gap-3">
                <Button variant="secondary" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>{t('inspections.previous')}</Button>
                <span className="text-sm">{page} / {last}</span>
                <Button variant="secondary" disabled={page >= last} onClick={() => set({ page: String(page + 1) })}>{t('inspections.next')}</Button>
              </div>
            )}
          </section>
          {open && <DetailPanel key={open} id={open} permissions={permissions} onClose={() => show('')} />}
        </Split>
      )}
    </Page>
  );
}
