import { api, Button, Card, Confirm, Notice, Page } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Article, fileUrl, isImage, type VersionRow } from '../article.js';
import { Badge, Problem, Rendered, type Rights, termLabel, useTerms } from './common.js';

/** An image shown large in the browser's own dialog: Escape and the Close button shut it, and focus returns to the picture. */
function Zoomable({ file }: { file: { fileId: string; name: string } }) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" aria-label={`${t('kb.enlarge')}: ${file.name}`} className="block w-full" onClick={() => dialog.current?.showModal()}>
        <img src={fileUrl(file.fileId)} alt={file.name} className="h-32 w-full rounded-md object-cover" />
      </button>
      <dialog ref={dialog} aria-label={file.name} className="m-auto max-h-[90vh] max-w-[90vw] rounded-md p-2" onClick={(event) => { if (event.target === dialog.current) dialog.current.close(); }}>
        <img src={fileUrl(file.fileId)} alt={file.name} className="max-h-[80vh] max-w-full object-contain" />
        <div className="mt-2 text-right"><Button variant="secondary" onClick={() => dialog.current?.close()}>{t('kb.closeImage')}</Button></div>
      </dialog>
    </>
  );
}

function History({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const versions = useQuery({ queryKey: ['kb', 'versions', id], queryFn: () => api<VersionRow[]>('GET', `/api/knowledge/articles/${id}/versions`) });
  const restore = useMutation({
    mutationFn: (version: number) => api('POST', `/api/knowledge/articles/${id}/versions/${version}/restore`),
    onSettled: () => queries.invalidateQueries({ queryKey: ['kb'] }),
  });
  if (!versions.data?.length) return null;
  return (
    <Card title={t('kb.history')}>
      <Problem error={restore.error} />
      <ul className="space-y-2 text-sm">
        {versions.data.map((row) => (
          <li key={row.version} className="flex flex-wrap items-center justify-between gap-2">
            <span>{t('kb.version', { version: row.version })} · {row.title} · {row.savedBy} · {new Date(row.savedAt).toLocaleString(i18n.language)}</span>
            <Confirm trigger={t('kb.restore')} title={t('kb.confirmRestore')} confirm={t('kb.restore')} cancel={t('kb.cancel')} onConfirm={() => restore.mutate(row.version)} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ViewPage({ rights }: { rights: Rights }) {
  const { t, i18n } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const queries = useQueryClient();
  const navigate = useNavigate();
  const terms = useTerms().data ?? [];
  const [copied, setCopied] = useState(false);
  const article = useQuery({ queryKey: ['kb', 'article', id], queryFn: () => api<Article>('GET', `/api/knowledge/articles/${id}`) });
  const refresh = () => queries.invalidateQueries({ queryKey: ['kb'] });
  const act = useMutation({
    mutationFn: ({ method, path, body }: { method: 'POST' | 'PUT'; path: string; body?: object }) => api(method, `/api/knowledge/articles/${id}/${path}`, body),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: () => api('DELETE', `/api/knowledge/articles/${id}`),
    onSuccess: async () => {
      await refresh();
      await navigate({ to: '/knowledge' });
    },
  });
  // Reading is counted apart: opening the address changes nothing by itself.
  useEffect(() => {
    void api('POST', `/api/knowledge/articles/${id}/view`).catch(() => {});
  }, [id]);

  if (article.isError) return <Page title={t('kb.title')}><Notice tone="error">{t('kb.notFound')}</Notice><Link to="/knowledge">{t('kb.back')}</Link></Page>;
  const value = article.data;
  if (!value) return null;
  const mayChange = value.status === 'published' ? rights.publish : rights.write;
  const date = (iso: string) => new Date(iso).toLocaleDateString(i18n.language);
  const attached = value.files.filter((file) => file.attached);
  const images = attached.filter((file) => isImage(file.mime));

  return (
    <Page title={value.title}>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link to="/knowledge" className="text-sm underline">{t('kb.back')}</Link>
        {mayChange && <Link to={`/knowledge/${id}/edit`} className="rounded-md bg-brand px-3 py-2 text-sm font-medium text-white">{t('kb.edit')}</Link>}
        <Button variant="secondary" onClick={() => window.print()}>{t('kb.print')}</Button>
        <Button variant="secondary" onClick={() => void navigator.clipboard.writeText(window.location.href).then(() => setCopied(true))}>{t('kb.copyLink')}</Button>
        {mayChange && <Confirm trigger={t('kb.delete')} title={t('kb.confirmDelete')} confirm={t('kb.delete')} cancel={t('kb.cancel')} onConfirm={() => remove.mutate()} />}
      </div>
      {copied && <Notice tone="success">{t('kb.copied')}</Notice>}
      <Problem error={remove.error ?? act.error} />

      <div className="flex flex-wrap gap-2">
        {value.status !== 'published' && <Badge>{t(`kb.statuses.${value.status}`)}</Badge>}
        {value.severity && <Badge alert={value.severity === 'Critical' || value.severity === 'High'}>{t(`kb.severities.${value.severity}`)}</Badge>}
        {value.categoryId && <Badge>{termLabel(terms, value.categoryId)}</Badge>}
        {value.systemId && <Badge>{termLabel(terms, value.systemId)}</Badge>}
        {value.needsReview && <Badge>{t('kb.needsReview')}</Badge>}
        {value.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        {t('kb.meta', { date: date(value.updatedAt), who: value.updatedBy, author: value.author })} {t('kb.viewCount', { count: value.views })}
        {value.reviewedOn && <> · {t('kb.reviewedOn', { date: value.reviewedOn })}</>}
        {value.reviewDue && <> · {t('kb.reviewNext', { date: value.reviewDue })}</>}
      </p>

      {(['problem', 'solution', 'notes'] as const).map((field) => value[field] && (
        <Card key={field} title={t(`kb.${field}`)}><Rendered>{value[field]}</Rendered></Card>
      ))}

      {images.length > 0 && (
        <Card title={t('kb.images')}>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {images.map((file) => (
              <li key={file.fileId}>
                <Zoomable file={file} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      {attached.length > 0 && (
        <Card title={t('kb.files')}>
          <ul className="text-sm">
            {attached.map((file) => (
              <li key={file.fileId}>
                <a href={fileUrl(file.fileId)} target="_blank" rel="noreferrer" className="underline">{file.name}</a> ({Math.ceil(file.size / 1024)} KB)
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm print:hidden">
        <span>{t('kb.useful')}</span>
        {[true, false].map((useful) => (
          <Button key={String(useful)} variant={value.useful.mine === useful ? 'primary' : 'secondary'} aria-pressed={value.useful.mine === useful}
            onClick={() => act.mutate({ method: 'PUT', path: 'feedback', body: { useful } })}>
            {t(useful ? 'kb.yes' : 'kb.no')} ({useful ? value.useful.yes : value.useful.no})
          </Button>
        ))}
        {rights.publish && value.status === 'published' && (value.reviewMonths || value.needsReview) && (
          <Button variant="secondary" onClick={() => act.mutate({ method: 'POST', path: 'reviewed' })}>{t('kb.markReviewed')}</Button>
        )}
      </div>
      {mayChange && <div className="print:hidden"><History id={id} /></div>}
    </Page>
  );
}
