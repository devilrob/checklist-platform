import { ACTION_PRIMARY, api, ApiError, Boxes, Button, Card, Confirm, Field, Notice, Page, Split } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Article, type ArticleFile, fileUrl, isImage, type OldVersion, type StateChange, type VersionRow } from '../article.js';
import { Problem, Rendered, type Rights, State, Tabs, termLabel, useDates, useTerms } from './common.js';

const TEXTS = ['problem', 'solution', 'notes'] as const;
const LINK = 'break-words text-blue-700 underline dark:text-blue-300';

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
        <div className="mt-2 text-right"><Button variant="secondary" onClick={() => dialog.current?.close()}>{t('kb.close')}</Button></div>
      </dialog>
    </>
  );
}

function Files({ files }: { files: ArticleFile[] }) {
  const { t } = useTranslation();
  const images = files.filter((file) => isImage(file.mime));
  const others = files.filter((file) => !isImage(file.mime));
  if (files.length === 0) return null;
  return (
    <Card title={t('kb.files')}>
      {images.length > 0 && <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{images.map((file) => <li key={file.fileId}><Zoomable file={file} /></li>)}</ul>}
      {others.length > 0 && (
        <ul className="space-y-1 text-sm">
          {others.map((file) => <li key={file.fileId}><a href={fileUrl(file.fileId)} target="_blank" rel="noreferrer" className={LINK}>{file.name}</a> ({Math.ceil(file.size / 1024)} KB)</li>)}
        </ul>
      )}
    </Card>
  );
}

/** Earlier versions, each of which can be read before going back to it. */
function History({ id }: { id: string }) {
  const { t } = useTranslation();
  const { moment } = useDates();
  const queries = useQueryClient();
  const [open, setOpen] = useState<number | null>(null);
  const versions = useQuery({ queryKey: ['kb', 'versions', id], queryFn: () => api<VersionRow[]>('GET', `/api/knowledge/articles/${id}/versions`) });
  const old = useQuery({ queryKey: ['kb', 'version', id, open], enabled: open !== null, queryFn: () => api<OldVersion>('GET', `/api/knowledge/articles/${id}/versions/${open}`) });
  const text = old.data;
  const restore = useMutation({
    mutationFn: (version: number) => api('POST', `/api/knowledge/articles/${id}/versions/${version}/restore`),
    onSuccess: () => setOpen(null),
    onSettled: () => queries.invalidateQueries({ queryKey: ['kb'] }),
  });
  if (!versions.data?.length) return null;
  return (
    <Card title={t('kb.history')}>
      <Problem error={restore.error ?? versions.error ?? old.error} />
      <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
        {versions.data.map((row) => (
          <li key={row.version} className="space-y-3 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 break-words">{t('kb.version', { version: row.version })} · {row.title} · {row.savedBy} · {moment(row.savedAt)}</span>
              <Button variant="secondary" aria-expanded={open === row.version} onClick={() => setOpen(open === row.version ? null : row.version)}>{t(open === row.version ? 'kb.close' : 'kb.read')}</Button>
            </div>
            {open === row.version && text?.version === row.version && (
              <div className="space-y-3 rounded-md border border-slate-300 p-3 dark:border-slate-700">
                {TEXTS.map((field) => text[field] && <div key={field}><h3 className="font-semibold">{t(`kb.${field}`)}</h3><Rendered>{text[field]}</Rendered></div>)}
                <Confirm trigger={t('kb.restore')} title={t('kb.confirmRestore')} confirm={t('kb.restore')} cancel={t('kb.cancel')} busy={restore.isPending} onConfirm={() => restore.mutate(row.version)} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt className="font-medium">{label}</dt><dd className="break-words opacity-90">{children}</dd></div>;
}

function CopyLink() {
  const { t } = useTranslation();
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  // The browser only gives the clipboard to a secure address, and it may refuse even then.
  const copy = () => void Promise.resolve().then(() => navigator.clipboard.writeText(window.location.href)).then(() => setCopied('yes'), () => setCopied('no'));
  return (
    <>
      <Button variant="secondary" onClick={copy}>{t('kb.copyLink')}</Button>
      {copied === 'yes' && <span role="status" className="text-sm">{t('kb.copied')}</span>}
      {copied === 'no' && <div className="w-full max-w-md"><Field label={t('kb.copyByHand')} readOnly value={window.location.href} onFocus={(event) => event.target.select()} /></div>}
    </>
  );
}

export function ViewPage({ rights }: { rights: Rights }) {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const queries = useQueryClient();
  const navigate = useNavigate();
  const { day, date } = useDates();
  const terms = useTerms().data ?? [];
  const article = useQuery({
    queryKey: ['kb', 'article', id],
    queryFn: () => api<Article>('GET', `/api/knowledge/articles/${id}`),
    retry: (count, error) => !(error instanceof ApiError) && count < 2,
  });
  const refresh = () => queries.invalidateQueries({ queryKey: ['kb'] });
  const act = useMutation({
    mutationFn: ({ method, path, body }: { method: 'POST' | 'PUT'; path: string; body?: object }) => api(method, `/api/knowledge/articles/${id}/${path}`, body),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: () => api('DELETE', `/api/knowledge/articles/${id}`),
    onSuccess: async () => {
      await navigate({ to: '/knowledge' });
      await refresh();
    },
  });
  // Reading is counted apart: opening the address changes nothing by itself.
  useEffect(() => {
    void api('POST', `/api/knowledge/articles/${id}/view`).catch(() => {});
  }, [id]);

  const back = <Link to="/knowledge" className={LINK}>{t('kb.back')}</Link>;
  // An address that is no article's is refused as a bad request, and one that cannot be seen as not found.
  const missing = article.error instanceof ApiError && (article.error.status === 404 || article.error.status === 400);
  if (article.isError && !article.data) {
    return <Page wide title={t('kb.title')}><Tabs rights={rights} current="" />{missing ? <Notice tone="error">{t('kb.notFound')}</Notice> : <Problem error={article.error} />}{back}</Page>;
  }
  const value = article.data;
  if (!value) return null;
  const published = value.status === 'published';
  const mayChange = published ? rights.publish : rights.write;
  const setState = (to: StateChange['to']) => act.mutate({ method: 'POST', path: 'state', body: { to, version: value.version } satisfies StateChange });
  const reviewed = <Button variant="secondary" busy={act.isPending} onClick={() => act.mutate({ method: 'POST', path: 'reviewed' })}>{t('kb.markReviewed')}</Button>;
  const checks = published && rights.publish && (value.needsReview || value.useful.complaints > 0);

  return (
    <Page
      wide title={value.title}
      actions={(
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {mayChange && <Link to={`/knowledge/${id}/edit`} className={ACTION_PRIMARY}>{t('kb.edit')}</Link>}
          <CopyLink />
          <Button variant="secondary" onClick={() => window.print()}>{t('kb.print')}</Button>
        </div>
      )}
    >
      <div className="print:hidden"><Tabs rights={rights} current="" /></div>
      <p className="text-sm print:hidden">{back}</p>
      <div className="flex flex-wrap items-center gap-2"><State article={value} /></div>
      <Problem error={remove.error ?? act.error} />

      {value.status === 'draft' && (
        <section aria-label={t('kb.whatIsLeft')} className="space-y-3 rounded-lg border border-amber-600 bg-amber-50 p-4 text-sm text-amber-950 print:hidden dark:bg-amber-950 dark:text-amber-50">
          <p>{t(rights.publish ? 'kb.left.publisher' : value.ready ? 'kb.left.asked' : 'kb.left.writer')}</p>
          <div className="flex flex-wrap gap-2 text-slate-900 dark:text-slate-100">
            {rights.publish && <Button busy={act.isPending} onClick={() => setState('published')}>{t('kb.publishNow')}</Button>}
            {!rights.publish && !value.ready && <Button busy={act.isPending} onClick={() => setState('ready')}>{t('kb.askToPublish')}</Button>}
            {value.ready && <Button variant="secondary" busy={act.isPending} onClick={() => setState('draft')}>{t(rights.publish ? 'kb.sendBack' : 'kb.keepWriting')}</Button>}
          </div>
        </section>
      )}
      {checks && (
        <section aria-label={t('kb.whatIsLeft')} className="space-y-3 rounded-lg border border-amber-600 bg-amber-50 p-4 text-sm text-amber-950 print:hidden dark:bg-amber-950 dark:text-amber-50">
          {value.needsReview && <p>{t('kb.left.review')}</p>}
          {value.useful.complaints > 0 && <p>{t('kb.left.unhelpful', { count: value.useful.complaints })}</p>}
          <div className="text-slate-900 dark:text-slate-100">{reviewed}</div>
        </section>
      )}

      <Split name="knowledge-base.view" rem={22}>
        <Boxes name="kb.article" className="min-w-0 space-y-4">
          {TEXTS.map((field) => value[field] && <Card key={field} title={t(`kb.${field}`)}><Rendered>{value[field]}</Rendered></Card>)}
          <Files files={value.files.filter((file) => file.attached)} />
          {published && (
            <div role="group" aria-label={t('kb.useful')} className="flex flex-wrap items-center gap-2 text-sm print:hidden">
              <span className="font-medium">{t('kb.useful')}</span>
              {[true, false].map((useful) => (
                <Button key={String(useful)} variant={value.useful.mine === useful ? 'primary' : 'secondary'} aria-pressed={value.useful.mine === useful}
                  onClick={() => act.mutate({ method: 'PUT', path: 'feedback', body: { useful } })}>
                  {t(useful ? 'kb.yes' : 'kb.no')} ({useful ? value.useful.yes : value.useful.no})
                </Button>
              ))}
              {value.useful.mine === false && <span role="status">{t('kb.thanks')}</span>}
            </div>
          )}
          {mayChange && <div className="print:hidden"><History id={id} /></div>}
        </Boxes>

        <aside aria-label={t('kb.details')} className="space-y-4">
          <Card title={t('kb.details')}>
            <dl className="space-y-3 text-sm">
              {rights.write && <Fact label={t('kb.whoSees')}>{t(`kb.sees.${value.status}`)}</Fact>}
              {value.categoryId && <Fact label={t('kb.category')}><Link to="/knowledge" search={{ category: value.categoryId } as never} className={LINK}>{termLabel(terms, value.categoryId)}</Link></Fact>}
              {value.systemId && <Fact label={t('kb.system')}><Link to="/knowledge" search={{ system: value.systemId } as never} className={LINK}>{termLabel(terms, value.systemId)}</Link></Fact>}
              {value.tags.length > 0 && (
                <Fact label={t('kb.tagList')}>
                  <span className="flex flex-wrap gap-x-3">{value.tags.map((tag) => <Link key={tag} to="/knowledge" search={{ tag } as never} className={LINK}>{tag}</Link>)}</span>
                </Fact>
              )}
              <Fact label={t('kb.lastChange')}>{t('kb.dateBy', { date: day(value.updatedAt), who: value.updatedBy })}</Fact>
              <Fact label={t('kb.written')}>{t('kb.dateBy', { date: day(value.createdAt), who: value.author })}</Fact>
              {value.reviewedOn && <Fact label={t('kb.reviewedOn')}>{date(value.reviewedOn)}</Fact>}
              {value.reviewDue && <Fact label={t('kb.reviewNext')}>{date(value.reviewDue)}</Fact>}
              <Fact label={t('kb.reads')}>{value.views}</Fact>
            </dl>
          </Card>
          {mayChange && (
            <div className="flex flex-wrap gap-2 print:hidden">
              {value.status === 'template' && <Link to="/knowledge/new" search={{ template: id } as never} className={ACTION_PRIMARY}>{t('kb.useTemplate')}</Link>}
              {published && !checks && value.reviewMonths && reviewed}
              {published && <Confirm trigger={t('kb.unpublish')} title={t('kb.confirmUnpublish')} confirm={t('kb.unpublish')} cancel={t('kb.cancel')} busy={act.isPending} onConfirm={() => setState('draft')} />}
              <Confirm trigger={t('kb.delete')} title={t('kb.confirmDelete')} confirm={t('kb.delete')} cancel={t('kb.cancel')} busy={remove.isPending} onConfirm={() => remove.mutate()} />
            </div>
          )}
        </aside>
      </Split>
    </Page>
  );
}
