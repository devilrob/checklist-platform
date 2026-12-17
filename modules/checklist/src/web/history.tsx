import { api, Button, Card, Confirm, download, Field, Notice, Page, Select, Table } from '@platform/ui';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SubmissionList, Template } from '../model.js';
import { Badge, Problem, Tabs, when } from './common.js';

type Filters = Partial<Record<'q' | 'from' | 'to' | 'template' | 'problems' | 'page', string>>;

/** Only for those who manage the checklists: a ZIP of the history up to a day is handed over, then it is deleted. */
function Archive() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const templates = useQuery({ queryKey: ['checklist', 'templates'], queryFn: () => api<Template[]>('GET', '/api/checklist/templates') });
  const [before, setBefore] = useState('');
  const [templateId, setTemplateId] = useState('');
  const run = useMutation({
    mutationFn: () => download('/api/checklist/history/archive', { before, confirm: true, ...(templateId && { templateId }) }),
    onSettled: () => queries.invalidateQueries({ queryKey: ['checklist'] }),
  });
  return (
    <Card title={t('checklist.archive')}>
      <p className="text-sm opacity-80">{t('checklist.archiveHint')}</p>
      <div className="grid items-end gap-2 sm:grid-cols-3">
        <Field label={t('checklist.archiveBefore')} type="date" value={before} onChange={(event) => setBefore(event.target.value)} />
        <Select label={t('checklist.template')} value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
          <option value="">{t('checklist.any')}</option>
          {templates.data?.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
        </Select>
        {before ? (
          <Confirm trigger={t('checklist.archiveRun')} title={t('checklist.archiveConfirm', { date: before })} confirm={t('checklist.archiveRun')} cancel={t('checklist.cancel')} onConfirm={() => run.mutate()} />
        ) : <Button variant="secondary" disabled>{t('checklist.archiveRun')}</Button>}
      </div>
      <Problem error={run.error} />
      {run.isSuccess && <Notice tone="success">{t('checklist.archived', { count: Number(run.data.get('x-archived') ?? 0) })}</Notice>}
    </Card>
  );
}

export function HistoryPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  // The filters live in the address, so a search can be shared and the back button works.
  const raw = useSearch({ strict: false }) as Record<string, unknown>;
  const filters = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value)])) as Filters;
  const set = (changes: Filters) => {
    const next = Object.fromEntries(Object.entries({ ...filters, page: '', ...changes }).filter(([, value]) => value));
    void navigate({ to: '/checklist/history', search: next as never, replace: true });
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

  return (
    <Page title={t('checklist.title')}>
      <Tabs permissions={permissions} current="/checklist/history" />
      <div className="grid gap-2 sm:grid-cols-4">
        <div className="sm:col-span-2"><Field label={t('checklist.search')} type="search" value={filters.q ?? ''} onChange={(event) => set({ q: event.target.value })} /></div>
        <Field label={t('checklist.from')} type="date" value={filters.from ?? ''} onChange={(event) => set({ from: event.target.value })} />
        <Field label={t('checklist.to')} type="date" value={filters.to ?? ''} onChange={(event) => set({ to: event.target.value })} />
        {(templates.data?.length ?? 0) > 1 && (
          <Select label={t('checklist.template')} value={filters.template ?? ''} onChange={(event) => set({ template: event.target.value })}>
            <option value="">{t('checklist.any')}</option>
            {templates.data?.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
          </Select>
        )}
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" checked={filters.problems === '1'} onChange={(event) => set({ problems: event.target.checked ? '1' : '' })} />
          {t('checklist.onlyProblems')}
        </label>
        {filtered && <div className="self-end"><Button variant="secondary" onClick={() => void navigate({ to: '/checklist/history', search: {} as never, replace: true })}>{t('checklist.clear')}</Button></div>}
      </div>
      <Problem error={list.error} />
      {list.data && list.data.items.length === 0 && <p>{filtered ? t('checklist.noMatch') : t('checklist.historyEmpty')}</p>}
      {list.data && list.data.items.length > 0 && (
        <>
          <p className="text-sm opacity-70">{t('checklist.results', { count: list.data.total })}</p>
          <Table headings={[t('checklist.date'), t('checklist.template'), t('checklist.responsible'), t('checklist.result'), t('checklist.report'), t('checklist.email')]}>
            {list.data.items.map((item) => (
              <tr key={item.id}>
                <td><Link to="/checklist/history/$id" params={{ id: item.id }} className="underline">{when(item.at, i18n.language)}</Link></td>
                <td>{item.templateName}</td>
                <td>{item.responsible}</td>
                <td>
                  {t('checklist.counts', { ...item.counts })}
                  {item.attention > 0 && <> <Badge state="attention" label={t('checklist.attention', { count: item.attention })} /></>}
                </td>
                <td><Badge state={item.reportStatus} label={t(`checklist.reportState.${item.reportStatus}`)} /></td>
                <td>{item.imported ? '—' : <Badge state={item.emailStatus} label={t(`checklist.emailState.${item.emailStatus}`)} />}</td>
              </tr>
            ))}
          </Table>
          <div className="flex items-center gap-3">
            <Button variant="secondary" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>{t('checklist.previous')}</Button>
            <span className="text-sm">{page} / {last}</span>
            <Button variant="secondary" disabled={page >= last} onClick={() => set({ page: String(page + 1) })}>{t('checklist.next')}</Button>
          </div>
        </>
      )}
      {permissions.includes('checklist.manage') && <Archive />}
    </Page>
  );
}
