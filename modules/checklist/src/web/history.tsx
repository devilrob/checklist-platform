import { api, Button, EmptyState, Field, FilterFold, Page, Pill, Select, Table, Split } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { SubmissionList, Template } from '../model.js';
import { Badge, Problem, Tabs, when } from './common.js';
import { DetailPanel } from './detail.js';

type Filters = Partial<Record<'q' | 'from' | 'to' | 'template' | 'problems' | 'page' | 'open', string>>;

export function HistoryPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  // The filters live in the address, so a search can be shared and the back button works.
  const raw = useSearch({ strict: false }) as Record<string, unknown>;
  const { open = '', ...filters } = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value)])) as Filters;
  const opener = useRef<HTMLElement | null>(null);
  const set = (changes: Filters) => {
    const next = Object.fromEntries(Object.entries({ ...filters, page: '', ...changes }).filter(([, value]) => value));
    void navigate({ to: '/checklist/history', search: next as never, replace: true });
  };
  const show = (id: string) => {
    if (id) opener.current = document.activeElement as HTMLElement | null;
    void navigate({ to: '/checklist/history', search: { ...filters, ...(id && { open: id }) } as never, replace: true });
    if (!id) opener.current?.focus();
  };
  const templates = useQuery({ queryKey: ['checklist', 'templates'], queryFn: () => api<Template[]>('GET', '/api/checklist/templates') });
  const query = new URLSearchParams(filters as Record<string, string>).toString();
  const list = useQuery({
    queryKey: ['checklist', 'history', query],
    queryFn: () => api<SubmissionList>('GET', `/api/checklist/submissions?${query}`),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  });
  const page = Number(filters.page ?? 1) || 1;
  const filtered = Object.keys(filters).some((key) => key !== 'page');
  const last = Math.max(1, Math.ceil((list.data?.total ?? 0) / (list.data?.pageSize ?? 1)));

  const empty = list.data?.total === 0;
  return (
    <Page wide title={t('checklist.title')}>
      <Tabs permissions={permissions} current="/checklist/history" />
      <Problem error={list.error} />
      {empty && !filtered && <EmptyState text={t('checklist.historyEmpty')} />}
      {(filtered || (list.data && !empty)) && (
        <Split name="checklist.history" open={Boolean(open)}>
          <section aria-label={t('checklist.history')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <Field label={t('checklist.search')} placeholder={t('checklist.searchHint')} type="search" value={filters.q ?? ''} onChange={(event) => set({ q: event.target.value })} />
            <div role="group" aria-label={t('checklist.result')} className="flex flex-wrap gap-2">
              <Pill pressed={filters.problems !== '1'} onClick={() => set({ problems: '' })}>{t('checklist.any')}</Pill>
              <Pill pressed={filters.problems === '1'} onClick={() => set({ problems: '1' })}>{t('checklist.onlyProblems')}</Pill>
            </div>
            <FilterFold label={t('checklist.moreFilters')} active={[filters.from, filters.to, filters.template].filter(Boolean).length}>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label={t('checklist.from')} type="date" value={filters.from ?? ''} onChange={(event) => set({ from: event.target.value })} />
                <Field label={t('checklist.to')} type="date" value={filters.to ?? ''} onChange={(event) => set({ to: event.target.value })} />
                <Select label={t('checklist.template')} value={filters.template ?? ''} onChange={(event) => set({ template: event.target.value })}>
                  <option value="">{t('checklist.any')}</option>
                  {templates.data?.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                </Select>
              </div>
            </FilterFold>
            {empty && <EmptyState text={t('checklist.noMatch')} action={<Button variant="secondary" onClick={() => void navigate({ to: '/checklist/history', search: {} as never, replace: true })}>{t('checklist.clear')}</Button>} />}
            {list.data && list.data.items.length > 0 && (
              <>
                <p className="text-sm opacity-80">{t('checklist.results', { count: list.data.total })}</p>
                <Table headings={[t('checklist.date'), t('checklist.template'), t('checklist.responsible'), t('checklist.result'), t('checklist.report')]}>
                  {list.data.items.map((item) => (
                    <tr key={item.id} className={item.id === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                      <td><button type="button" className="text-left font-semibold text-blue-700 underline dark:text-blue-300" aria-expanded={item.id === open} onClick={() => show(item.id)}>{when(item.at, i18n.language)}</button></td>
                      <td>{item.templateName}</td>
                      <td>{item.responsible}</td>
                      <td>
                        <span className="flex flex-wrap items-center gap-2">
                          {item.counts.fail > 0 && <Badge state="fail" label={t('checklist.failures', { count: item.counts.fail })} />}
                          {item.attention > 0 && <Badge state="attention" label={t('checklist.attention', { count: item.attention })} />}
                          {item.counts.fail + item.attention + item.counts.unanswered === 0 && <Badge state="ok" label={t('checklist.allOk')} />}
                          <span className="text-xs opacity-80">{t('checklist.counts', { ...item.counts })}</span>
                        </span>
                      </td>
                      <td>
                        <span className="flex flex-wrap gap-2">
                          <Badge state={item.reportStatus} label={t(`checklist.reportState.${item.reportStatus}`)} />
                          {!item.imported && <Badge state={item.emailStatus} label={t(`checklist.emailState.${item.emailStatus}`)} />}
                        </span>
                      </td>
                    </tr>
                  ))}
                </Table>
              </>
            )}
            {last > 1 && (
              <div className="flex items-center gap-3">
                <Button variant="secondary" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>{t('checklist.previous')}</Button>
                <span className="text-sm">{page} / {last}</span>
                <Button variant="secondary" disabled={page >= last} onClick={() => set({ page: String(page + 1) })}>{t('checklist.next')}</Button>
              </div>
            )}
          </section>
          {open && <DetailPanel key={open} id={open} permissions={permissions} onClose={() => show('')} />}
        </Split>
      )}
    </Page>
  );
}
