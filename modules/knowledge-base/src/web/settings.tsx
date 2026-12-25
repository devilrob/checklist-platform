import { ACTION_PRIMARY, api, Badge, Button, Card, Confirm, EmptyState, Field, Notice, Page, SectionNav, Select, useSettled } from '@platform/ui';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type ArticleList, fileUrl, type Library, LIBRARY_PAGE_SIZE, type Quota, type Term, type TrashRow } from '../article.js';
import { Pager, Problem, type Rights, Tabs, useDates, usesOf, useTerms } from './common.js';

const LIST = 'divide-y divide-slate-200 text-sm dark:divide-slate-800';
const LINK = 'break-words text-blue-700 underline dark:text-blue-300';

function useChange() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, body }: { method: 'POST' | 'PUT' | 'DELETE'; path: string; body?: object }) => api(method, `/api/knowledge/${path}`, body),
    onSettled: () => queries.invalidateQueries({ queryKey: ['kb'] }),
  });
}

function TermRow({ term, terms }: { term: Term; terms: Term[] }) {
  const { t } = useTranslation();
  const change = useChange();
  const [name, setName] = useState<string | null>(null);
  const uses = usesOf(terms, term.id);
  const inside = terms.filter((other) => other.parentId === term.id).length;
  const rename = (event: FormEvent) => {
    event.preventDefault();
    change.mutate({ method: 'PUT', path: `terms/${term.id}`, body: { name } }, { onSuccess: () => setName(null) });
  };
  return (
    <li className={`space-y-2 py-2 ${term.parentId ? 'pl-8' : ''}`}>
      {name === null
        ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 flex-1 break-words"><strong>{term.name}</strong> · {t('kb.results', { count: uses })}</span>
            <Button variant="secondary" aria-label={`${t('kb.rename')}: ${term.name}`} onClick={() => setName(term.name)}>{t('kb.rename')}</Button>
            <Confirm trigger={t('kb.delete')} title={[t('kb.confirmTerm', { name: term.name }), t('kb.confirmTermUses', { count: uses }), inside > 0 && t('kb.confirmTermInside', { count: inside })].filter(Boolean).join(' ')}
              confirm={t('kb.delete')} cancel={t('kb.cancel')} busy={change.isPending} onConfirm={() => change.mutate({ method: 'DELETE', path: `terms/${term.id}` })} />
          </div>
        )
        : (
          <form onSubmit={rename} className="flex flex-wrap items-end gap-2">
            <div className="grow"><Field label={t('kb.newName')} autoFocus required value={name} maxLength={120} onChange={(event) => setName(event.target.value)} /></div>
            <Button type="submit" busy={change.isPending}>{t('kb.save')}</Button>
            <Button variant="secondary" onClick={() => setName(null)}>{t('kb.cancel')}</Button>
          </form>
        )}
      <Problem error={change.error} />
    </li>
  );
}

function Terms({ kind }: { kind: Term['kind'] }) {
  const { t } = useTranslation();
  const query = useTerms();
  const terms = query.data ?? [];
  const change = useChange();
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const top = terms.filter((term) => term.kind === kind && !term.parentId);
  const add = (event: FormEvent) => {
    event.preventDefault();
    change.mutate({ method: 'POST', path: 'terms', body: { kind, name, parentId: parentId || null } }, { onSuccess: () => setName('') });
  };
  return (
    <Card title={t(`kb.sections.${kind}`)}>
      <p className="text-sm opacity-80">{t(`kb.sectionHelp.${kind}`)}</p>
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <div className="grow"><Field label={t(`kb.add.${kind}`)} value={name} required maxLength={120} onChange={(event) => setName(event.target.value)} /></div>
        {kind === 'category' && (
          <Select label={t('kb.subcategoryOf')} value={parentId} onChange={(event) => setParentId(event.target.value)}>
            <option value="">{t('kb.topLevel')}</option>
            {top.map((term) => <option key={term.id} value={term.id}>{term.name}</option>)}
          </Select>
        )}
        <Button type="submit" busy={change.isPending}>{t('kb.addNow')}</Button>
      </form>
      <Problem error={change.error ?? query.error} />
      {query.data && top.length === 0 && <p className="text-sm">{t('kb.nothingHere')}</p>}
      <ul className={LIST}>{top.flatMap((term) => [term, ...terms.filter((other) => other.parentId === term.id)]).map((term) => <TermRow key={term.id} term={term} terms={terms} />)}</ul>
    </Card>
  );
}

function Templates() {
  const { t } = useTranslation();
  const templates = useQuery({ queryKey: ['kb', 'templates'], queryFn: () => api<ArticleList>('GET', '/api/knowledge/articles?status=template&all=1') });
  const add = <Link to="/knowledge/new" search={{ as: 'template' } as never} className={ACTION_PRIMARY}>{t('kb.newTemplate')}</Link>;
  return (
    <Card title={t('kb.sections.templates')}>
      <p className="text-sm opacity-80">{t('kb.sectionHelp.templates')}</p>
      <Problem error={templates.error} />
      {templates.data?.items.length === 0 && <EmptyState text={t('kb.noTemplates')} action={add} />}
      {!!templates.data?.items.length && (
        <>
          <div>{add}</div>
          <ul className={LIST}>
            {templates.data.items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <Link to={`/knowledge/${item.id}`} className={LINK}>{item.title}</Link>
                <Link to="/knowledge/new" search={{ template: item.id } as never} className={LINK}>{t('kb.useTemplate')}</Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

const MB = 1024 * 1024;

function Space({ quota, mayChange }: { quota: Quota; mayChange: boolean }) {
  const { t, i18n } = useTranslation();
  const change = useChange();
  const [limit, setLimit] = useState(String(quota.quotaMb));
  const used = quota.used / MB;
  const share = Math.min(100, (used / quota.quotaMb) * 100);
  const save = (event: FormEvent) => { event.preventDefault(); change.mutate({ method: 'PUT', path: 'files/quota', body: { quotaMb: Number(limit) } }); };
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">{t('kb.space', { used: used.toLocaleString(i18n.language, { maximumFractionDigits: 1 }), limit: quota.quotaMb.toLocaleString(i18n.language) })}</p>
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div className={`h-full ${share >= 90 ? 'bg-red-700' : 'bg-blue-700'}`} style={{ width: `${share}%` }} /></div>
      {share >= 90 && <Notice tone="error">{t('kb.spaceShort')}</Notice>}
      {mayChange && (
        <form onSubmit={save} className="flex flex-wrap items-end gap-2">
          <Field label={t('kb.spaceLimit')} type="number" required min={1} max={1_000_000} value={limit} onChange={(event) => setLimit(event.target.value)} />
          <Button type="submit" variant="secondary" disabled={Number(limit) === quota.quotaMb} busy={change.isPending}>{t('kb.save')}</Button>
        </form>
      )}
      <Problem error={change.error} />
    </div>
  );
}

function Files({ mayDelete }: { mayDelete: boolean }) {
  const { t } = useTranslation();
  const change = useChange();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const asked = useSettled(search);
  const quota = useQuery({ queryKey: ['kb', 'quota'], queryFn: () => api<Quota>('GET', '/api/knowledge/files/quota') });
  const files = useQuery({
    queryKey: ['kb', 'library', asked, page],
    queryFn: () => api<Library>('GET', `/api/knowledge/files?q=${encodeURIComponent(asked)}&page=${page}`),
    placeholderData: keepPreviousData,
  });
  return (
    <Card title={t('kb.sections.files')}>
      <p className="text-sm opacity-80">{t('kb.sectionHelp.files')}</p>
      {quota.data && <Space key={quota.data.quotaMb} quota={quota.data} mayChange={mayDelete} />}
      <Field label={t('kb.searchFile')} type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} />
      <Problem error={change.error ?? files.error} />
      <p role="status" className="text-sm">{files.data && t('kb.fileCount', { count: files.data.total })}</p>
      <ul className={LIST}>
        {files.data?.items.map((file) => (
          <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="min-w-0 break-words">
              <a href={fileUrl(file.id)} target="_blank" rel="noreferrer" className={LINK}>{file.name}</a> ({Math.ceil(file.size / 1024)} KB)
              <span className="block">
                {file.usedBy.length > 0 && `${t('kb.usedBy')}: `}
                {file.usedBy.map((use, index) => <span key={use.id}>{index > 0 && ', '}<Link to={`/knowledge/${use.id}`} className={LINK}>{use.title}</Link></span>)}
                {file.usedBy.length === 0 && <Badge tone={file.inHistory ? 'neutral' : 'warn'}>{t(file.inHistory ? 'kb.inHistory' : 'kb.unused')}</Badge>}
              </span>
            </span>
            {mayDelete && !file.usedBy.length && !file.inHistory && (
              <Confirm trigger={t('kb.delete')} title={t('kb.confirmFile')} confirm={t('kb.delete')} cancel={t('kb.cancel')} onConfirm={() => change.mutate({ method: 'DELETE', path: `files/${file.id}` })} />
            )}
          </li>
        ))}
      </ul>
      {files.data && <Pager page={page} total={files.data.total} pageSize={LIBRARY_PAGE_SIZE} onPage={setPage} />}
    </Card>
  );
}

function Trash() {
  const { t } = useTranslation();
  const { day } = useDates();
  const change = useChange();
  const trash = useQuery({ queryKey: ['kb', 'trash'], queryFn: () => api<TrashRow[]>('GET', '/api/knowledge/trash') });
  return (
    <Card title={t('kb.sections.trash')}>
      <p className="text-sm opacity-80">{t('kb.sectionHelp.trash')}</p>
      <Problem error={change.error ?? trash.error} />
      {trash.data?.length === 0 && <p className="text-sm">{t('kb.nothingHere')}</p>}
      <ul className={LIST}>
        {trash.data?.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="min-w-0 break-words"><strong>{row.title}</strong> · {t('kb.deletedBy', { date: day(row.deletedAt), who: row.deletedBy })}</span>
            <span className="flex gap-2">
              <Button variant="secondary" onClick={() => change.mutate({ method: 'POST', path: `trash/${row.id}/restore` })}>{t('kb.recover')}</Button>
              <Confirm trigger={t('kb.purge')} title={t('kb.confirmPurge')} confirm={t('kb.purge')} cancel={t('kb.cancel')} onConfirm={() => change.mutate({ method: 'DELETE', path: `trash/${row.id}` })} />
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function SettingsPage({ rights }: { rights: Rights }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const asked = (useSearch({ strict: false }) as { section?: string }).section;
  const sections = rights.admin ? ['category', 'system', 'templates', 'files', 'trash'] : ['templates', 'files'];
  const section = sections.find((entry) => entry === asked) ?? sections[0]!;
  return (
    <Page wide title={t('kb.title')}>
      <Tabs rights={rights} current="/knowledge/settings" />
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <SectionNav label={t('kb.tabs.settings')} current={section} sections={sections.map((key) => ({ key, label: t(`kb.sections.${key}`) }))} onChange={(next) => void navigate({ to: '/knowledge/settings', search: { section: next } as never, replace: true })} />
        <div className="min-w-0 max-w-5xl flex-1">
          {(section === 'category' || section === 'system') && <Terms key={section} kind={section} />}
          {section === 'templates' && <Templates />}
          {section === 'files' && <Files mayDelete={rights.admin} />}
          {section === 'trash' && <Trash />}
        </div>
      </div>
    </Page>
  );
}
