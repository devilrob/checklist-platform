import { ACTION_PRIMARY, api, Button, Confirm, EmptyState, Field, FilterFold, Page, Pill, Select, SidePanel, Table, useSettled, Split } from '@platform/ui';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Filters, PAGE_SIZE, type Selection, type UserList } from '../pin.js';
import { Left, nameOf, Pager, Problem, Tabs, useConfig, useDepartments } from './common.js';
import { Emails, FileButton, Outcome, SendButton, useWork } from './do.js';
import { PersonWork, usePerson } from './person.js';

/** The quick views: what each one asks the server for. */
const VIEWS = { all: {}, printers: { pending: 'printers' }, person: { pending: 'person' }, inactive: { status: 'inactive' } } as const satisfies Record<string, Filters>;
type View = keyof typeof VIEWS;
type Search = Partial<Record<'q' | 'view' | 'domain' | 'departmentId' | 'page' | 'open', string>>;

function Panel({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const person = usePerson(id);
  const user = person.data;
  return (
    <SidePanel label={t('printers.person')} icon="users" title={user ? nameOf(user) : t('printers.person')} {...(user && { subtitle: `${user.email} · ${user.department}` })} close={t('printers.close')} onClose={onClose}>
      <Problem error={person.error} />
      {user && <PersonWork user={user} onDeleted={onClose} />}
    </SidePanel>
  );
}

/** What can be done to the people who are ticked. */
function Several({ selection, count, onDone }: { selection: Selection; count: number; onDone: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const departments = useDepartments().data ?? [];
  const mail = useConfig().data?.mail ?? true;
  const work = useWork();
  const [department, setDepartment] = useState('');
  const change = useMutation({
    mutationFn: ({ path, body }: { path: string; body: object }) => api('POST', `/api/printers/bulk/${path}`, body),
    onSuccess: () => { onDone(); void queries.invalidateQueries({ queryKey: ['printers'] }); },
  });
  return (
    <>
      {count > 0 && (
        <section aria-label={t('printers.selected', { count })} className="space-y-3 rounded-lg border border-blue-700 bg-blue-50 p-4 dark:bg-blue-950/50">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{t('printers.selected', { count })}</h2><Button variant="secondary" onClick={onDone}>{t('printers.unselect')}</Button></div>
          <div className="flex flex-wrap items-end gap-2">
            <FileButton work={work} selection={selection} count={count} />
            <SendButton work={work} selection={selection} count={count} disabled={!mail} />
            <Emails selection={selection} disabled={false} />
            <Confirm trigger={t('printers.delete')} title={t('printers.confirmDelete', { count })} confirm={t('printers.delete')} cancel={t('printers.cancel')} busy={change.isPending} onConfirm={() => change.mutate({ path: 'delete', body: selection })} />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <Select label={t('printers.assign')} value={department} onChange={(event) => setDepartment(event.target.value)}>
              <option value="">{t('printers.none')}</option>
              {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
            <Button variant="secondary" disabled={!department} busy={change.isPending} onClick={() => change.mutate({ path: 'department', body: { selection, departmentId: department } })}>{t('printers.assignNow')}</Button>
          </div>
          <Problem error={change.error} />
        </section>
      )}
      <Outcome work={work} />
    </>
  );
}

export function PeoplePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const departments = useDepartments().data ?? [];
  const search = Object.fromEntries(Object.entries(useSearch({ strict: false }) as Record<string, unknown>).map(([key, value]) => [key, String(value)])) as Search;
  const view = (Object.keys(VIEWS) as View[]).find((entry) => entry === search.view) ?? 'all';
  const page = Math.max(1, Number(search.page) || 1);
  const open = search.open ?? '';
  const [picked, setPicked] = useState<string[]>([]);
  const [everyone, setEveryone] = useState(false);
  const clear = () => { setPicked([]); setEveryone(false); };
  const go = (changes: Search) => void navigate({ to: '/printers/people', search: Object.fromEntries(Object.entries({ ...search, ...changes }).filter(([, value]) => value)) as never, replace: true });
  // A changed filter changes what "selected" means, so the selection starts over.
  const filter = (changes: Search) => { clear(); go({ page: '', ...changes }); };

  const typed: Filters = { ...(search.q?.trim() && { q: search.q.trim() }), ...(search.domain && { domain: search.domain }), ...(search.departmentId && { departmentId: search.departmentId }), ...VIEWS[view] };
  const filters = useSettled(typed, 250);
  const query = new URLSearchParams({ ...(filters as Record<string, string>), page: String(page - 1) }).toString();
  const list = useQuery({ queryKey: ['printers', 'list', query], queryFn: () => api<UserList>('GET', `/api/printers/users?${query}`), placeholderData: keepPreviousData, refetchInterval: (query) => (query.state.data?.items.some((user) => user.mail === 'sending') ? 5_000 : false) });
  const { data } = list;
  const items = data?.items ?? [];
  const pageIds = items.map((item) => item.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => picked.includes(id));
  // While the list is still being read again, "everybody" would not be who is on the screen.
  const settled = JSON.stringify(filters) === JSON.stringify(typed) && !list.isPlaceholderData;
  const count = everyone ? (settled ? (data?.total ?? 0) : 0) : picked.length;

  const opener = useRef<HTMLElement | null>(null);
  const show = (id: string) => {
    if (id) opener.current = document.activeElement as HTMLElement | null;
    go({ open: id });
    if (!id) opener.current?.focus();
  };
  const filtered = Object.keys(typed).length > 0;
  return (
    <Page wide title={t('printers.title')}>
      <Tabs current="/printers/people" />
      {data?.total === 0 && !filtered && settled
        ? <EmptyState text={t('printers.empty')} action={<Link to="/printers/new" className={ACTION_PRIMARY}>{t('printers.new')}</Link>} />
        : (
          <Split name="printer-pins.people" open={Boolean(open)}>
            <div className="min-w-0 space-y-4">
              <Several selection={everyone ? { all: true, filters } : { ids: picked }} count={count} onDone={clear} />
              <section aria-label={t('printers.tabs.people')} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <Field label={t('printers.search')} type="search" maxLength={100} value={search.q ?? ''} onChange={(event) => filter({ q: event.target.value })} />
                <div role="group" aria-label={t('printers.showOnly')} className="flex flex-wrap gap-2">
                  {(Object.keys(VIEWS) as View[]).map((entry) => <Pill key={entry} pressed={entry === view} onClick={() => filter({ view: entry === 'all' ? '' : entry })}>{t(`printers.views.${entry}`)}</Pill>)}
                </div>
                <FilterFold label={t('printers.filters')} active={Number(Boolean(search.departmentId)) + Number(Boolean(search.domain))}>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Select label={t('printers.department')} value={search.departmentId ?? ''} onChange={(event) => filter({ departmentId: event.target.value })}>
                      <option value="">{t('printers.any')}</option>
                      {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </Select>
                    <Select label={t('printers.domain')} value={search.domain ?? ''} onChange={(event) => filter({ domain: event.target.value })}>
                      <option value="">{t('printers.any')}</option>
                      {data?.domains.map((item) => <option key={item} value={item}>{item}</option>)}
                    </Select>
                  </div>
                </FilterFold>
                <Problem error={list.error} />
                <p role="status" className="text-sm opacity-80">{data && (data.total === 0 ? t('printers.noMatch') : t('printers.people', { count: data.total }))}</p>
                {items.length > 0 && (
                  <>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={everyone || allOnPage} onChange={(event) => (event.target.checked ? setPicked([...new Set([...picked, ...pageIds])]) : clear())} />{t('printers.selectPage')}</label>
                      {data!.total > pageIds.length && !everyone && allOnPage && <Button variant="secondary" onClick={() => setEveryone(true)}>{t('printers.selectAll', { count: data!.total })}</Button>}
                    </div>
                    <Table headings={['', t('printers.name'), t('printers.department'), t('printers.username'), t('printers.status')]}>
                      {items.map((item) => (
                        <tr key={item.id} className={item.id === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                          <td><input type="checkbox" aria-label={t('printers.select', { name: nameOf(item) })} checked={everyone || picked.includes(item.id)} onChange={(event) => { setEveryone(false); setPicked(event.target.checked ? [...picked, item.id] : (everyone ? pageIds : picked).filter((id) => id !== item.id)); }} /></td>
                          <td><span className="min-w-0"><button type="button" className="text-left font-semibold break-words text-blue-700 underline dark:text-blue-300" aria-expanded={item.id === open} onClick={() => show(item.id)}>{nameOf(item)}</button><span className="block text-xs break-words opacity-80">{item.email}</span></span></td>
                          <td className="break-words">{item.department}</td>
                          <td className="break-words">{item.domain}\{item.username}</td>
                          <td><Left user={item} /></td>
                        </tr>
                      ))}
                    </Table>
                  </>
                )}
                {data && <Pager page={page} total={data.total} pageSize={PAGE_SIZE} onPage={(next) => go({ page: String(next) })} />}
              </section>
            </div>
            {open && <Panel key={open} id={open} onClose={() => show('')} />}
          </Split>
        )}
    </Page>
  );
}
