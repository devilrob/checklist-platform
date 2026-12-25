import { api, ApiError, Button, ChoiceTile, Field, FileButton, type IconName, Notice, Page, Select, Step, TextArea, upload, useSettled } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBlocker, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { type FormEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type Article, type ArticleFile, type ArticleInput, type ArticleList, fileUrl, isImage, type Library, SEVERITIES, type Status,
} from '../article.js';
import { Problem, Rendered, type Rights, Tabs, termOptions, useTerms } from './common.js';

/** What the article becomes when it is saved. */
type Destination = 'published' | 'ready' | 'draft' | 'template';
type Draft = Omit<ArticleInput, 'status' | 'ready' | 'tags' | 'reviewMonths'> & { tags: string; reviewMonths: string };
/** Uploads some files, one after another, and gives each to `done`; it says while it works. */
type Uploader = (files: File[], done: (stored: Uploaded, name: string) => void) => Promise<void>;
type Uploaded = Omit<ArticleFile, 'attached'>;

const TEXTS = ['problem', 'solution', 'notes'] as const;

const empty: Draft = {
  title: '', problem: '', solution: '', notes: '', tags: '', categoryId: null, systemId: null, severity: '',
  reviewMonths: '', files: [],
};

const toDraft = (article: Article): Draft => ({
  title: article.title, problem: article.problem, solution: article.solution, notes: article.notes, tags: article.tags.join(', '),
  categoryId: article.categoryId, systemId: article.systemId, severity: article.severity,
  reviewMonths: article.reviewMonths ? String(article.reviewMonths) : '',
  files: article.files.filter((file) => file.attached).map(({ fileId, name }) => ({ fileId, name })),
});

const link = (file: Uploaded) => `${isImage(file.mime) ? '!' : ''}[${file.name.replace(/[[\]]/g, '')}](${fileUrl(file.fileId)})`;

function MarkdownField({ label, value, rows, onChange, add }: { label: string; value: string; rows: number; onChange: (value: string) => void; add: Uploader }) {
  const { t } = useTranslation();
  const area = useRef<HTMLTextAreaElement>(null);
  // Kept apart from `value`: an upload finishes after more typing.
  const latest = useRef(value);
  latest.current = value;

  const insert = (before: string, after = '') => {
    const element = area.current;
    const start = element?.selectionStart ?? latest.current.length;
    const end = element?.selectionEnd ?? start;
    const text = latest.current;
    onChange(`${text.slice(0, start)}${before}${text.slice(start, end)}${after}${text.slice(end)}`);
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + before.length, end + before.length);
    });
  };
  const place = (files: FileList | File[]) => void add(Array.from(files), (stored) => insert(`${link(stored)}\n`));
  const tools: [string, string, string][] = [
    ['bold', '**', '**'], ['italic', '_', '_'], ['heading', '\n## ', ''], ['list', '\n- ', ''], ['code', '`', '`'], ['link', '[', '](https://)'],
  ];

  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">{label}</legend>
      <TextArea
        ref={area}
        label={label}
        rows={rows}
        maxLength={200_000}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onPaste={(event) => { if (event.clipboardData.files.length) { event.preventDefault(); place(event.clipboardData.files); } }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { if (event.dataTransfer.files.length) { event.preventDefault(); place(event.dataTransfer.files); } }}
      />
      <div className="flex flex-wrap items-center gap-1 text-sm">
        {tools.map(([name, before, after]) => (
          <Button key={name} variant="secondary" aria-label={`${t(`kb.${name}`)} (${label})`} onClick={() => insert(before, after)}>{t(`kb.${name}`)}</Button>
        ))}
        <FileButton label={t('kb.image')} multiple onFiles={place} />
      </div>
    </fieldset>
  );
}

function Attachments({ files, onChange, add }: { files: Draft['files']; onChange: (files: Draft['files']) => void; add: Uploader }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState<string | null>(null);
  const asked = useSettled(search);
  const library = useQuery({
    queryKey: ['kb', 'library', asked],
    enabled: asked !== null,
    queryFn: () => api<Library>('GET', `/api/knowledge/files?q=${encodeURIComponent(asked ?? '')}`),
  });
  const current = useRef(files);
  current.current = files;
  const attach = (fileId: string, name: string) => {
    if (!current.current.some((file) => file.fileId === fileId)) {
      current.current = [...current.current, { fileId, name }];
      onChange(current.current);
    }
  };
  return (
    <div role="group" aria-label={t('kb.files')} className="space-y-3">
      <h3 className="text-sm font-semibold">{t('kb.files')}</h3>
      {files.map((file) => (
        <div key={file.fileId} className="flex flex-wrap items-end gap-2">
          <div className="grow">
            <Field label={t('kb.shownName')} value={file.name} required maxLength={255}
              onChange={(event) => onChange(files.map((item) => (item.fileId === file.fileId ? { ...item, name: event.target.value } : item)))} />
          </div>
          <a href={fileUrl(file.fileId)} target="_blank" rel="noreferrer" className="py-2 text-sm underline">{t('kb.openFile')}</a>
          <Button variant="secondary" onClick={() => onChange(files.filter((item) => item.fileId !== file.fileId))}>{t('kb.remove')}</Button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <FileButton label={t('kb.addFile')} multiple onFiles={(chosen) => void add(chosen, (stored, name) => attach(stored.fileId, name))} />
        {search === null && <Button variant="secondary" onClick={() => setSearch('')}>{t('kb.existing')}</Button>}
      </div>
      {search !== null && (
        <div className="space-y-2">
          <Field label={t('kb.existing')} type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
          <ul className="text-sm">
            {library.data?.items.filter((file) => !files.some((item) => item.fileId === file.id)).slice(0, 10).map((file) => (
              <li key={file.id} className="flex items-center justify-between gap-2 py-1">
                <span>{file.name}</span>
                <Button variant="secondary" onClick={() => attach(file.id, file.name)}>{t('kb.attach')}</Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const TILES: Record<Destination, IconName> = { published: 'users', ready: 'check', draft: 'reports', template: 'modules' };

/** The article as it will be read, a moment after the person stops typing. */
function Preview({ value }: { value: Draft }) {
  const { t } = useTranslation();
  const shown = useSettled({ title: value.title, problem: value.problem, solution: value.solution, notes: value.notes }, 300);
  return (
    <aside aria-label={t('kb.preview')} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-sm font-semibold opacity-80">{t('kb.preview')}</h2>
      {shown.title && <p className="text-lg font-semibold break-words">{shown.title}</p>}
      {TEXTS.every((field) => !shown[field]) && <p className="text-sm">{t('kb.previewEmpty')}</p>}
      {TEXTS.map((field) => shown[field] && <div key={field}><h3 className="font-semibold">{t(`kb.${field}`)}</h3><Rendered>{shown[field]}</Rendered></div>)}
    </aside>
  );
}
function Form({ id, initial, status, start, version, rights, templateId }: { id: string | null; initial: Draft; status: Status | null; start: Destination; version: number; rights: Rights; templateId?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const terms = useTerms().data ?? [];
  const [value, setValue] = useState(initial);
  const [becomes, setBecomes] = useState(start);
  const [template, setTemplate] = useState(templateId ?? '');
  const [fileError, setFileError] = useState<unknown>(null);
  const [uploading, setUploading] = useState(0);
  const [dirty, setDirty] = useState(false);
  const saved = useRef(false);
  const change = (changes: Partial<Draft>) => {
    setValue((current) => ({ ...current, ...changes }));
    setDirty(true);
  };
  useBlocker({
    shouldBlockFn: () => dirty && !saved.current && !window.confirm(t('kb.leave')),
    enableBeforeUnload: () => dirty && !saved.current,
  });
  const add: Uploader = async (files, done) => {
    setFileError(null);
    setUploading((count) => count + 1);
    for (const file of files) {
      try {
        done(await upload<Uploaded>('/api/knowledge/files', file), file.name);
      } catch (error) {
        setFileError(error);
      }
    }
    setUploading((count) => count - 1);
  };
  const templates = useQuery({
    queryKey: ['kb', 'templates'],
    enabled: !id && start !== 'template',
    queryFn: () => api<ArticleList>('GET', '/api/knowledge/articles?status=template&all=1'),
  });
  const save = useMutation({
    mutationFn: ({ overwrite }: { overwrite?: boolean }) => {
      const body: ArticleInput = {
        ...value,
        status: becomes === 'ready' ? 'draft' : becomes,
        ready: becomes === 'ready',
        tags: [...new Set(value.tags.split(',').map((tag) => tag.trim()).filter(Boolean))],
        reviewMonths: value.reviewMonths ? Number(value.reviewMonths) : null,
      };
      return api<{ id: string }>(id ? 'PUT' : 'POST', id ? `/api/knowledge/articles/${id}` : '/api/knowledge/articles',
        id ? { ...body, version, overwrite } : body);
    },
    onSuccess: async (result) => {
      saved.current = true;
      await queries.invalidateQueries({ queryKey: ['kb'] });
      await navigate({ to: `/knowledge/${result.id}` });
    },
  });
  const applyTemplate = useMutation({
    mutationFn: (chosen: string) => api<Article>('GET', `/api/knowledge/articles/${chosen}`),
    onSuccess: (found, chosen) => { setTemplate(chosen); change({ ...toDraft(found), title: value.title }); },
  });
  const chooseTemplate = (chosen: string) => {
    if (!chosen) { setTemplate(''); return; }
    if (TEXTS.some((field) => value[field].trim()) && !window.confirm(t('kb.replaceText'))) return;
    applyTemplate.mutate(chosen);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!uploading) save.mutate({});
  };
  const conflict = save.error instanceof ApiError && save.error.code === 'edit_conflict';
  const choose = (label: string, key: 'categoryId' | 'systemId', kind: 'category' | 'system') => (
    <Select label={label} value={value[key] ?? ''} onChange={(event) => change({ [key]: event.target.value || null })}>
      <option value="">{t('kb.none')}</option>
      {termOptions(terms, kind).map((term) => <option key={term.id} value={term.id}>{term.label}</option>)}
    </Select>
  );
  const field = (name: (typeof TEXTS)[number], rows: number) => <MarkdownField label={t(`kb.${name}`)} rows={rows} value={value[name]} onChange={(text) => change({ [name]: text })} add={add} />;
  // What readers already see stays with them: taking it away is a button of the article, never a way of saving.
  const fixed = status === 'published' || status === 'template' || (!id && start === 'template');
  const destinations: Destination[] = fixed ? [] : [...(rights.publish ? ['published' as const] : []), 'ready', 'draft', 'template'];

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]">
      <form onSubmit={submit} className="min-w-0 space-y-4">
        <Step number={1} title={t('kb.steps.about')}>
          {!!templates.data?.items.length && (
            <Select label={t('kb.template')} value={template} onChange={(event) => chooseTemplate(event.target.value)}>
              <option value="">{t('kb.none')}</option>
              {templates.data.items.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </Select>
          )}
          <Problem error={applyTemplate.error} />
          <Field label={t('kb.name')} hint={t('kb.nameHint')} value={value.title} required maxLength={500} onChange={(event) => change({ title: event.target.value })} />
          {field('problem', 5)}
          <div className="grid gap-3 sm:grid-cols-2">
            {choose(t('kb.category'), 'categoryId', 'category')}
            {choose(t('kb.system'), 'systemId', 'system')}
          </div>
          <details open={!!(initial.tags || initial.severity || initial.reviewMonths)}>
            <summary className="cursor-pointer text-sm font-medium">{t('kb.more')}</summary>
            <div className="grid gap-3 pt-3 sm:grid-cols-3">
              <Select label={t('kb.severity')} value={value.severity} onChange={(event) => change({ severity: event.target.value as Draft['severity'] })}>
                {SEVERITIES.map((item) => <option key={item} value={item}>{item ? t(`kb.severities.${item}`) : t('kb.none')}</option>)}
              </Select>
              <Field label={t('kb.tags')} value={value.tags} onChange={(event) => change({ tags: event.target.value })} />
              <Field label={t('kb.every')} hint={t('kb.everyHint')} type="number" min={1} max={60} value={value.reviewMonths}
                onChange={(event) => change({ reviewMonths: event.target.value })} />
            </div>
          </details>
        </Step>
        <Step number={2} title={t('kb.steps.solve')}>
          <p className="text-sm opacity-80">{t('kb.pasteHint')}</p>
          {field('solution', 10)}
          {field('notes', 4)}
          <Attachments files={value.files} onChange={(files) => change({ files })} add={add} />
          {uploading > 0 && <Notice tone="info">{t('kb.uploading')}</Notice>}
          <Problem error={fileError} />
        </Step>
        <Step number={3} title={t(fixed ? 'kb.steps.save' : 'kb.steps.who')}>
          {fixed && <p className="text-sm">{t(`kb.saves.${start === 'template' ? 'template' : 'published'}`)}</p>}
          {!fixed && (
            <div role="group" aria-label={t('kb.steps.who')} className="grid gap-3 sm:grid-cols-2">
              {destinations.map((entry) => (
                <ChoiceTile key={entry} icon={TILES[entry]} pressed={becomes === entry} onClick={() => { setBecomes(entry); setDirty(true); }}>
                  <strong className="block">{t(`kb.becomes.${entry}`)}</strong>
                  <span className="text-sm">{t(`kb.becomesHelp.${entry}`)}</span>
                </ChoiceTile>
              ))}
            </div>
          )}
          {becomes !== 'draft' && becomes !== 'template' && !value.solution.trim() && <Notice tone="info">{t('kb.noSolution')}</Notice>}
          <Problem error={save.error} />
          {conflict && (
            <div className="flex flex-wrap items-center gap-3">
              <a href={`/knowledge/${id}`} target="_blank" rel="noreferrer" className="text-sm underline">{t('kb.seeTheirs')}</a>
              <Button variant="danger" busy={save.isPending} onClick={() => save.mutate({ overwrite: true })}>{t('kb.overwrite')}</Button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" busy={save.isPending || uploading > 0}>{t(fixed ? 'kb.save' : `kb.saveAs.${becomes}`)}</Button>
            <Button variant="secondary" onClick={() => void navigate({ to: id ? `/knowledge/${id}` : '/knowledge' })}>{t('kb.cancel')}</Button>
          </div>
        </Step>
      </form>
      <Preview value={value} />
    </div>
  );
}

const startOf = (article: Article): Destination => (article.status === 'draft' && article.ready ? 'ready' : article.status);

export function EditorPage({ rights }: { rights: Rights }) {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id?: string };
  const { as, template } = useSearch({ strict: false }) as { as?: string; template?: string };
  const source = id ?? template;
  // Fetched once: a refresh while typing must not replace what is on screen.
  const article = useQuery({
    queryKey: ['kb-editing', source],
    enabled: !!source,
    gcTime: 0,
    staleTime: Infinity,
    queryFn: () => api<Article>('GET', `/api/knowledge/articles/${source}`),
  });
  const making = as === 'template';
  // Said before anything is typed, not when it is saved.
  const refused = !!id && article.data?.status === 'published' && !rights.publish;
  return (
    <Page wide title={t(id ? 'kb.edit' : making ? 'kb.newTemplate' : 'kb.new')}>
      <Tabs rights={rights} current={id ? '' : '/knowledge/new'} />
      <Problem error={article.error} />
      {!source && <Form key={as} id={null} initial={empty} status={null} start={making ? 'template' : rights.publish ? 'published' : 'ready'} version={1} rights={rights} />}
      {refused && <Notice tone="error">{t('kb.errors.forbidden')}</Notice>}
      {id && article.data && !refused && <Form key={id} id={id} initial={toDraft(article.data)} status={article.data.status} start={startOf(article.data)} version={article.data.version} rights={rights} />}
      {!id && template && article.data && <Form key={template} id={null} initial={{ ...toDraft(article.data), title: '' }} status={null} start={rights.publish ? 'published' : 'ready'} version={1} rights={rights} templateId={template} />}
    </Page>
  );
}
