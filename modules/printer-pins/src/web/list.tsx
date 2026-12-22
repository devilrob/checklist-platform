import { ACTION_PRIMARY, ACTION_SECONDARY, api, Button, Card, Confirm, download, EmptyState, Field, FilterFold, Notice, Page, Select, Table } from '@platform/ui';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Filters, PAGE_SIZE, type PreviewRow, type Selection, type SendResult, STATUSES, type UserList } from '../pin.js';
import { Problem, Sending, Tabs, useDepartments } from './common.js';

export function ListPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const departments = useDepartments().data ?? [];
  const [filters, setFilters] = useState<Filters>({});
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [everyone, setEveryone] = useState(false);
  const [department, setDepartment] = useState('');

  const query = new URLSearchParams({ ...(filters as Record<string, string>), page: String(page) }).toString();
  const list = useQuery({
    queryKey: ['printers', 'list', query],
    queryFn: () => api<UserList>('GET', `/api/printers/users?${query}`),
    placeholderData: keepPreviousData,
  });
  const clear = () => {
    setPicked([]);
    setEveryone(false);
  };
  // A changed filter changes what "selected" means, so the selection starts over.
  const filter = (changes: Filters) => {
    setFilters((current) => Object.fromEntries(Object.entries({ ...current, ...changes }).filter(([, value]) => value)) as Filters);
    setPage(0);
    clear();
  };
  const selection: Selection = everyone ? { all: true, filters } : { ids: picked };
  const count = everyone ? (list.data?.total ?? 0) : picked.length;
  const done = () => {
    clear();
    return queries.invalidateQueries({ queryKey: ['printers'] });
  };
  const send = useMutation({ mutationFn: () => api<SendResult>('POST', '/api/printers/bulk/send', selection), onSuccess: done });
  const exportFile = useMutation({ mutationFn: () => download('/api/printers/export', selection), onSuccess: done });
  const remove = useMutation({ mutationFn: () => api('POST', '/api/printers/bulk/delete', selection), onSuccess: done });
  const assign = useMutation({ mutationFn: () => api('POST', '/api/printers/bulk/department', { selection, departmentId: department }), onSuccess: done });
  const preview = useMutation({ mutationFn: () => api<PreviewRow[]>('POST', '/api/printers/bulk/preview', selection) });
  const [shown, setShown] = useState(0);
  const skipped = Number(exportFile.data?.get('x-skipped-inactive') ?? 0);

  const items = list.data?.items ?? [];
  const pageIds = items.map((item) => item.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => picked.includes(id));

  return (
    <Page
      title={t('printers.title')}
      actions={(
        <>
          <Link to="/printers/new" className={ACTION_PRIMARY}>{t('printers.new')}</Link>
          <Link to="/printers/import" className={ACTION_SECONDARY}>{t('printers.importTitle')}</Link>
        </>
      )}
    >
      <Tabs current="/printers" />
      <Field label={t('printers.search')} type="search" value={filters.q ?? ''} onChange={(e) => filter({ q: e.target.value })} />
      <FilterFold label={t('printers.filters')} active={Object.entries(filters).filter(([key, value]) => key !== 'q' && value).length}>
      <div className="grid gap-2 sm:grid-cols-3">
        <Select label={t('printers.department')} value={filters.departmentId ?? ''} onChange={(e) => filter({ departmentId: e.target.value })}>
          <option value="">{t('printers.any')}</option>
          {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </Select>
        <Select label={t('printers.domain')} value={filters.domain ?? ''} onChange={(e) => filter({ domain: e.target.value })}>
          <option value="">{t('printers.any')}</option>
          {list.data?.domains.map((item) => <option key={item} value={item}>{item}</option>)}
        </Select>
        <Select label={t('printers.status')} value={filters.status ?? ''} onChange={(e) => filter({ status: e.target.value as Filters['status'] })}>
          <option value="">{t('printers.any')}</option>
          {STATUSES.map((item) => <option key={item} value={item}>{t(`printers.statuses.${item}`)}</option>)}
        </Select>
      </div>
      </FilterFold>

      <p role="status" className="text-sm">{list.data && t('printers.results', { count: list.data.total })}</p>
      <Problem error={list.error ?? send.error ?? exportFile.error ?? preview.error ?? remove.error ?? assign.error} />
      {send.data && <Sending result={send.data} />}
      {exportFile.isSuccess && (
        <Notice tone="success">{t('printers.exported')}{skipped > 0 && ` ${t('printers.skippedInactive', { count: skipped })}`}</Notice>
      )}

      {count > 0 && (
        <Card title={t('printers.selected', { count })}>
          <div className="flex flex-wrap items-end gap-2">
            <Confirm trigger={t('printers.send')} title={t('printers.confirmSend', { count })} confirm={t('printers.send')} cancel={t('printers.cancel')} onConfirm={() => send.mutate()} />
            <Button variant="secondary" disabled={preview.isPending} onClick={() => { setShown(0); preview.mutate(); }}>{t('printers.previewEmails')}</Button>
            <Confirm trigger={t('printers.export')} title={t('printers.confirmExport', { count })} confirm={t('printers.export')} cancel={t('printers.cancel')} onConfirm={() => exportFile.mutate()} />
            <Confirm trigger={t('printers.delete')} title={t('printers.confirmDelete', { count })} confirm={t('printers.delete')} cancel={t('printers.cancel')} onConfirm={() => remove.mutate()} />
            <Select label={t('printers.assign')} value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">{t('printers.none')}</option>
              {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
            <Button variant="secondary" disabled={!department} onClick={() => assign.mutate()}>{t('printers.assign')}</Button>
          </div>
        </Card>
      )}
      {list.data && list.data.total > pageIds.length && !everyone && allOnPage && (
        <Button variant="secondary" onClick={() => setEveryone(true)}>{t('printers.selectAll', { count: list.data.total })}</Button>
      )}

      {preview.data && preview.data.length > 0 && (
        <Card title={t('printers.previewEmails')}>
          <p className="text-sm opacity-80">{t('printers.previewHint')}</p>
          <div className="grid gap-3 sm:grid-cols-[14rem_1fr]">
            <ul className="space-y-1" aria-label={t('printers.previewEmails')}>
              {preview.data.map((row, index) => (
                <li key={row.id}><button type="button" aria-current={index === shown} className={`w-full rounded px-2 py-1 text-left text-sm ${index === shown ? 'bg-slate-200 dark:bg-slate-800' : ''}`} onClick={() => setShown(index)}>{row.name}</button></li>
              ))}
            </ul>
            <div className="space-y-1 text-sm">
              <p className="opacity-80">{preview.data[shown]?.email}</p>
              <p className="font-semibold">{preview.data[shown]?.subject}</p>
              <pre className="whitespace-pre-wrap font-sans">{preview.data[shown]?.body}</pre>
            </div>
          </div>
          <Button variant="secondary" onClick={() => preview.reset()}>{t('printers.closePreview')}</Button>
        </Card>
      )}

      {list.data?.total === 0 && (Object.keys(filters).length
        ? <p>{t('printers.noMatch')}</p>
        : <EmptyState text={t('printers.empty')} action={<Link to="/printers/new" className={ACTION_PRIMARY}>{t('printers.new')}</Link>} />)}
      {items.length > 0 && (
        <Card>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={everyone || allOnPage} onChange={(e) => (e.target.checked ? setPicked(pageIds) : clear())} />
            {t('printers.selectPage')}
          </label>
          <Table headings={['', t('printers.name'), t('printers.email'), t('printers.department'), t('printers.username'), t('printers.status')]}>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={t('printers.select', { name: `${item.firstName} ${item.lastName}` })}
                    checked={everyone || picked.includes(item.id)}
                    onChange={(e) => {
                      setEveryone(false);
                      setPicked(e.target.checked ? [...picked, item.id] : picked.filter((id) => id !== item.id));
                    }}
                  />
                </td>
                <td><Link to={`/printers/${item.id}`} className="underline">{item.firstName} {item.lastName}</Link></td>
                <td>{item.email}</td>
                <td>{item.department}</td>
                <td>{item.domain}\{item.username}</td>
                <td>{t(`printers.statuses.${item.status}`)}</td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      {list.data && list.data.total > PAGE_SIZE && (
        <div className="flex gap-2">
          <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>{t('printers.previous')}</Button>
          <Button variant="secondary" disabled={(page + 1) * PAGE_SIZE >= list.data.total} onClick={() => setPage(page + 1)}>{t('printers.next')}</Button>
        </div>
      )}
    </Page>
  );
}
