import { api, ApiError, Button, Card, Field, Page, Select, TextArea, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBlocker, useNavigate, useParams } from '@tanstack/react-router';
import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type Article, type ArticleFile, type ArticleInput, type ArticleList, fileUrl, isImage, type LibraryFile, SEVERITIES, type Status,
} from '../article.js';
import { Problem, Rendered, type Rights, termOptions, useTerms } from './common.js';

type Draft = Omit<ArticleInput, 'status' | 'tags' | 'reviewMonths'> & { tags: string; reviewMonths: string; status: Status };
type Uploaded = Omit<ArticleFile, 'attached'>;
type TextName = 'problem' | 'solution' | 'notes';

const empty: Draft = {
  title: '', problem: '', solution: '', notes: '', tags: '', categoryId: null, systemId: null, severity: '', status: 'draft',
  reviewMonths: '', files: [],
};

const toDraft = (article: Article): Draft => ({
  title: article.title, problem: article.problem, solution: article.solution, notes: article.notes, tags: article.tags.join(', '),
  categoryId: article.categoryId, systemId: article.systemId, severity: article.severity, status: article.status,
  reviewMonths: article.reviewMonths ? String(article.reviewMonths) : '',
  files: article.files.filter((file) => file.attached).map(({ fileId, name }) => ({ fileId, name })),
});

const link = (file: Uploaded) => `${isImage(file.mime) ? '!' : ''}[${file.name.replace(/[[\]]/g, '')}](${fileUrl(file.fileId)})`;

function MarkdownField({ label, value, onChange, onError }: { label: string; value: string; onChange: (value: string) => void; onError: (error: unknown) => void }) {
  const { t } = useTranslation();
  const area = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);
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
  const add = async (list: FileList | null) => {
    for (const file of Array.from(list ?? [])) {
      try {
        insert(`${link(await upload<Uploaded>('/api/knowledge/files', file))}\n`);
      } catch (error) {
        onError(error);
      }
    }
  };
  const tools: [string, string, string][] = [
    ['bold', '**', '**'], ['italic', '_', '_'], ['heading', '\n## ', ''], ['list', '\n- ', ''], ['code', '`', '`'], ['link', '[', '](https://)'],
  ];

  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-wrap items-center gap-1 text-sm">
        {tools.map(([name, before, after]) => (
          <Button key={name} variant="secondary" aria-label={`${t(`kb.${name}`)} (${label})`} onClick={() => insert(before, after)}>{t(`kb.${name}`)}</Button>
        ))}
        <label className="cursor-pointer rounded-md border border-slate-300 px-3 py-2 font-medium focus-within:outline-2 dark:border-slate-700">
          {t('kb.image')}
          <input type="file" className="sr-only" onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
        </label>
        <Button variant="secondary" aria-pressed={preview} onClick={() => setPreview(!preview)}>{t('kb.preview')}</Button>
      </div>
      <div className={preview ? 'grid gap-2 lg:grid-cols-2' : ''}>
        <TextArea
          ref={area}
          label={label}
          rows={8}
          maxLength={200_000}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); void add(e.clipboardData.files); } }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); void add(e.dataTransfer.files); } }}
        />
        {preview && <div className="rounded-md border border-slate-200 p-3 dark:border-slate-800"><Rendered>{value}</Rendered></div>}
      </div>
    </fieldset>
  );
}

function Attachments({ files, onChange, onError }: { files: Draft['files']; onChange: (files: Draft['files']) => void; onError: (error: unknown) => void }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState<string | null>(null);
  const library = useQuery({
    queryKey: ['kb', 'library', search],
    enabled: search !== null,
    queryFn: () => api<LibraryFile[]>('GET', `/api/knowledge/files?q=${encodeURIComponent(search ?? '')}`),
  });
  const current = useRef(files);
  current.current = files;
  const attach = (fileId: string, name: string) => {
    if (!current.current.some((file) => file.fileId === fileId)) {
      current.current = [...current.current, { fileId, name }];
      onChange(current.current);
    }
  };
  const add = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = '';
    for (const file of chosen) {
      try {
        const stored = await upload<Uploaded>('/api/knowledge/files', file);
        attach(stored.fileId, file.name);
      } catch (error) {
        onError(error);
      }
    }
  };
  return (
    <Card title={t('kb.files')}>
      {files.map((file) => (
        <div key={file.fileId} className="flex flex-wrap items-end gap-2">
          <div className="grow">
            <Field label={t('kb.shownName')} value={file.name} required maxLength={255}
              onChange={(e) => onChange(files.map((item) => (item.fileId === file.fileId ? { ...item, name: e.target.value } : item)))} />
          </div>
          <a href={fileUrl(file.fileId)} target="_blank" rel="noreferrer" className="py-2 text-sm underline">{file.name}</a>
          <Button variant="secondary" onClick={() => onChange(files.filter((item) => item.fileId !== file.fileId))}>{t('kb.remove')}</Button>
        </div>
      ))}
      <label className="block text-sm font-medium">
        {t('kb.addFile')}
        <input type="file" multiple className="mt-1 block" onChange={(e) => void add(e)} />
      </label>
      {search === null
        ? <Button variant="secondary" onClick={() => setSearch('')}>{t('kb.existing')}</Button>
        : (
          <div className="space-y-2">
            <Field label={t('kb.existing')} type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            <ul className="text-sm">
              {library.data?.filter((file) => !files.some((item) => item.fileId === file.id)).slice(0, 10).map((file) => (
                <li key={file.id} className="flex items-center justify-between gap-2 py-1">
                  <span>{file.name}</span>
                  <Button variant="secondary" onClick={() => attach(file.id, file.name)}>{t('kb.attach')}</Button>
                </li>
              ))}
            </ul>
          </div>
        )}
    </Card>
  );
}

function Form({ id, initial, version, rights }: { id: string | null; initial: Draft; version: number; rights: Rights }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const terms = useTerms().data ?? [];
  const [value, setValue] = useState(initial);
  const [uploadError, setUploadError] = useState<unknown>(null);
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
  const templates = useQuery({
    queryKey: ['kb', 'templates'],
    enabled: !id,
    queryFn: () => api<ArticleList>('GET', '/api/knowledge/articles?status=template'),
  });
  const save = useMutation({
    mutationFn: ({ status, overwrite }: { status: Status; overwrite?: boolean }) => {
      const body: ArticleInput = {
        ...value,
        status,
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
  const useTemplate = async (templateId: string) => {
    if (!templateId) return;
    const template = await api<Article>('GET', `/api/knowledge/articles/${templateId}`);
    change({ ...toDraft(template), title: value.title, status: 'draft' });
  };
  // The button pressed says what the article becomes.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement;
    save.mutate({ status: button.value as Status });
  };
  const conflict = save.error instanceof ApiError && save.error.code === 'edit_conflict';
  const choose = (label: string, key: 'categoryId' | 'systemId', kind: 'category' | 'system') => (
    <Select label={label} value={value[key] ?? ''} onChange={(e) => change({ [key]: e.target.value || null })}>
      <option value="">{t('kb.none')}</option>
      {termOptions(terms, kind).map((term) => <option key={term.id} value={term.id}>{term.label}</option>)}
    </Select>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      {!id && !!templates.data?.items.length && (
        <Select label={t('kb.template')} defaultValue="" onChange={(e) => void useTemplate(e.target.value)}>
          <option value="">{t('kb.none')}</option>
          {templates.data.items.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </Select>
      )}
      <Field label={t('kb.name')} value={value.title} required maxLength={500} onChange={(e) => change({ title: e.target.value })} />
      <div className="grid gap-2 sm:grid-cols-3">
        {choose(t('kb.category'), 'categoryId', 'category')}
        {choose(t('kb.system'), 'systemId', 'system')}
        <Select label={t('kb.severity')} value={value.severity} onChange={(e) => change({ severity: e.target.value as Draft['severity'] })}>
          {SEVERITIES.map((item) => <option key={item} value={item}>{item ? t(`kb.severities.${item}`) : t('kb.none')}</option>)}
        </Select>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label={t('kb.tags')} value={value.tags} onChange={(e) => change({ tags: e.target.value })} />
        <Field label={t('kb.every')} hint={t('kb.everyHint')} type="number" min={1} max={60} value={value.reviewMonths}
          onChange={(e) => change({ reviewMonths: e.target.value })} />
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400">{t('kb.pasteHint')}</p>
      {(['problem', 'solution', 'notes'] as TextName[]).map((field) => (
        <MarkdownField key={field} label={t(`kb.${field}`)} value={value[field]} onChange={(text) => change({ [field]: text })} onError={setUploadError} />
      ))}
      <Attachments files={value.files} onChange={(files) => change({ files })} onError={setUploadError} />
      <Problem error={uploadError} />
      <Problem error={save.error} />
      {conflict && <Button variant="danger" onClick={() => save.mutate({ ...save.variables!, overwrite: true })}>{t('kb.overwrite')}</Button>}
      <div className="flex flex-wrap gap-2">
        {rights.publish && <Button type="submit" value="published" disabled={save.isPending}>{t(initial.status === 'published' ? 'kb.save' : 'kb.publish')}</Button>}
        <Button type="submit" value="draft" variant="secondary" disabled={save.isPending}>{t('kb.saveDraft')}</Button>
        <Button type="submit" value="template" variant="secondary" disabled={save.isPending}>{t('kb.saveTemplate')}</Button>
        <Button variant="secondary" onClick={() => void navigate({ to: id ? `/knowledge/${id}` : '/knowledge' })}>{t('kb.cancel')}</Button>
      </div>
    </form>
  );
}

export function EditorPage({ rights }: { rights: Rights }) {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id?: string };
  // Fetched once: a refresh while typing must not replace what is on screen.
  const article = useQuery({
    queryKey: ['kb-editing', id],
    enabled: !!id,
    gcTime: 0,
    staleTime: Infinity,
    queryFn: () => api<Article>('GET', `/api/knowledge/articles/${id}`),
  });
  return (
    <Page title={t(id ? 'kb.edit' : 'kb.new')}>
      <Problem error={article.error} />
      {!id && <Form id={null} initial={empty} version={1} rights={rights} />}
      {id && article.data && <Form id={id} initial={toDraft(article.data)} version={article.data.version} rights={rights} />}
    </Page>
  );
}
