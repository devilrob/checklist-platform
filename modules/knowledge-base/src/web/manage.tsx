import { api, Button, Card, Confirm, Field, Page, Select } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fileUrl, type LibraryFile, type Term, type TrashRow } from '../article.js';
import { Problem, type Rights, termOptions, useTerms } from './common.js';

function useChange() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, body }: { method: 'POST' | 'PUT' | 'DELETE'; path: string; body?: object }) => api(method, `/api/knowledge/${path}`, body),
    onSettled: () => queries.invalidateQueries({ queryKey: ['kb'] }),
  });
}

function TermRow({ term, label }: { term: Term; label: string }) {
  const { t } = useTranslation();
  const change = useChange();
  const [name, setName] = useState(term.name);
  return (
    <li className="space-y-1">
      <div className="flex flex-wrap items-end gap-2">
        <div className="grow"><Field label={label} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></div>
        {name.trim() && name !== term.name && (
          <Button variant="secondary" onClick={() => change.mutate({ method: 'PUT', path: `terms/${term.id}`, body: { name } })}>{t('kb.rename')}</Button>
        )}
        <Confirm trigger={t('kb.delete')} title={t('kb.confirmTerm')} confirm={t('kb.delete')} cancel={t('kb.cancel')}
          onConfirm={() => change.mutate({ method: 'DELETE', path: `terms/${term.id}` })} />
      </div>
      <Problem error={change.error} />
    </li>
  );
}

function Terms({ kind, title }: { kind: Term['kind']; title: string }) {
  const { t } = useTranslation();
  const terms = useTerms().data ?? [];
  const change = useChange();
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const add = (event: FormEvent) => {
    event.preventDefault();
    change.mutate({ method: 'POST', path: 'terms', body: { kind, name, parentId: parentId || null } }, { onSuccess: () => setName('') });
  };
  return (
    <Card title={title}>
      <ul className="space-y-2">
        {termOptions(terms, kind).map((option) => (
          <TermRow key={option.id} label={option.label} term={terms.find((term) => term.id === option.id)!} />
        ))}
      </ul>
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <div className="grow"><Field label={`${t('kb.add')}: ${title}`} value={name} required maxLength={120} onChange={(e) => setName(e.target.value)} /></div>
        {kind === 'category' && (
          <Select label={t('kb.subcategoryOf')} value={parentId} onChange={(e) => setParentId(e.target.value)}>
            <option value="">{t('kb.topLevel')}</option>
            {terms.filter((term) => term.kind === 'category' && !term.parentId).map((term) => <option key={term.id} value={term.id}>{term.name}</option>)}
          </Select>
        )}
        <Button type="submit">{t('kb.add')}</Button>
      </form>
      <Problem error={change.error} />
    </Card>
  );
}

function Trash() {
  const { t, i18n } = useTranslation();
  const change = useChange();
  const trash = useQuery({ queryKey: ['kb', 'trash'], queryFn: () => api<TrashRow[]>('GET', '/api/knowledge/trash') });
  return (
    <Card title={t('kb.trash')}>
      <Problem error={change.error} />
      <ul className="space-y-2 text-sm">
        {trash.data?.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>{row.title} · {t('kb.deletedBy', { date: new Date(row.deletedAt).toLocaleDateString(i18n.language), who: row.deletedBy })}</span>
            <span className="flex gap-2">
              <Button variant="secondary" onClick={() => change.mutate({ method: 'POST', path: `trash/${row.id}/restore` })}>{t('kb.recover')}</Button>
              <Confirm trigger={t('kb.purge')} title={t('kb.confirmPurge')} confirm={t('kb.purge')} cancel={t('kb.cancel')}
                onConfirm={() => change.mutate({ method: 'DELETE', path: `trash/${row.id}` })} />
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Library({ mayDelete }: { mayDelete: boolean }) {
  const { t } = useTranslation();
  const change = useChange();
  const [search, setSearch] = useState('');
  const files = useQuery({ queryKey: ['kb', 'library', search], queryFn: () => api<LibraryFile[]>('GET', `/api/knowledge/files?q=${encodeURIComponent(search)}`) });
  return (
    <Card title={t('kb.library')}>
      <Field label={t('kb.search')} type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Problem error={change.error} />
      <ul className="space-y-2 text-sm">
        {files.data?.map((file) => (
          <li key={file.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <a href={fileUrl(file.id)} target="_blank" rel="noreferrer" className="underline">{file.name}</a> ({Math.ceil(file.size / 1024)} KB) ·{' '}
              {file.usedBy.length ? `${t('kb.usedBy')}: ` : t(file.inHistory ? 'kb.inHistory' : 'kb.unused')}
              {file.usedBy.map((use, index) => (
                <span key={use.id}>{index > 0 && ', '}<Link to={`/knowledge/${use.id}`} className="underline">{use.title}</Link></span>
              ))}
            </span>
            {mayDelete && !file.usedBy.length && !file.inHistory && (
              <Confirm trigger={t('kb.delete')} title={t('kb.confirmFile')} confirm={t('kb.delete')} cancel={t('kb.cancel')}
                onConfirm={() => change.mutate({ method: 'DELETE', path: `files/${file.id}` })} />
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ManagePage({ rights }: { rights: Rights }) {
  const { t } = useTranslation();
  return (
    <Page title={t('kb.manage')}>
      <Link to="/knowledge" className="text-sm underline">{t('kb.back')}</Link>
      {rights.admin && <Terms kind="category" title={t('kb.categories')} />}
      {rights.admin && <Terms kind="system" title={t('kb.systems')} />}
      <Library mayDelete={rights.admin} />
      {rights.admin && <Trash />}
    </Page>
  );
}
