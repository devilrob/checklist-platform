import { api, ApiError, Button, Card, EmptyState, Notice, Page, Select, TextArea, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Evidence } from '@platform/core';
import type { AnswerInput, Draft, Row, Status, Template, UploadedFile } from '../model.js';
import { Problem, Tabs } from './common.js';

type Answers = Record<string, { status: Status | null; note: string }>;

const STATUS_BUTTONS: Status[] = ['ok', 'fail', 'na'];
const SAVE_AFTER_MS = 1500;

/** The id of this send stays the same until it succeeds, so that sending again after a lost answer finds the first one. */
function submissionId(templateId: string): string {
  const key = `checklist.submission.${templateId}`;
  const stored = sessionStorage.getItem(key);
  if (stored) return stored;
  const created = crypto.randomUUID();
  sessionStorage.setItem(key, created);
  return created;
}

/** What a send would record for this source, read now, with a button to read it again. */
function SourceReading({ source }: { source: string }) {
  const { t, i18n } = useTranslation();
  const reading = useQuery({ queryKey: ['checklist', 'evidence', source], queryFn: () => api<Evidence>('POST', `/api/checklist/evidence/${source}`), staleTime: 60_000, retry: false });
  const found = reading.data;
  const tone = found?.status === 'ok' ? 'text-green-700 dark:text-green-400' : found?.status === 'attention' ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400';
  return (
    <div className="space-y-1 rounded-md bg-slate-50 p-2 text-sm dark:bg-slate-900" aria-live="polite">
      {reading.isPending || reading.isFetching ? <p>{t('checklist.reading')}</p> : found ? (
        <>
          <p className={`font-medium ${tone}`}>{t(`checklist.reading_${found.status}`)}</p>
          <p>{found.summary}</p>
          {found.figures && found.figures.length > 0 && <p className="font-medium">{found.figures.map((figure) => `${figure.label}: ${figure.value}`).join(' · ')}</p>}
          {found.lines.length > 0 && <ul className="list-disc pl-5">{found.lines.map((line) => <li key={line}>{line}</li>)}</ul>}
          <p className="opacity-70">{t('checklist.readAt', { at: new Date(found.at).toLocaleString(i18n.language) })}</p>
        </>
      ) : <p>{t('checklist.readFailed')}</p>}
      <Button variant="secondary" disabled={reading.isFetching} onClick={() => void reading.refetch()}>{t('checklist.readAgain')}</Button>
    </div>
  );
}

function RowCard({ row, value, onChange, invalid }: { row: Row; value: Answers[string]; onChange: (next: Answers[string]) => void; invalid: boolean }) {
  const { t } = useTranslation();
  return (
    <li id={`row-${row.id}`} className={`space-y-2 rounded-md border p-3 ${invalid ? 'border-red-500' : 'border-slate-200 dark:border-slate-800'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">
          {row.label}
          {row.required && <span className="ml-2 text-sm font-normal opacity-70">{t('checklist.required')}</span>}
        </p>
        <p className="flex items-center gap-3 text-sm opacity-80">
          {row.minutes > 0 && <span>{t('checklist.minutes', { count: row.minutes })}</span>}
          {row.link && <a className="underline" href={row.link} target="_blank" rel="noreferrer">{t('checklist.open')}</a>}
        </p>
      </div>
      {row.kind === 'manual' ? (
        <div role="group" aria-label={row.label} className="flex flex-wrap gap-2">
          {STATUS_BUTTONS.map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={value.status === status}
              onClick={() => onChange({ ...value, status: value.status === status ? null : status })}
              className={`rounded-md border px-3 py-1.5 text-sm font-medium ${value.status === status
                ? 'border-brand bg-brand text-white'
                : 'border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'}`}
            >
              {t(`checklist.${status}`)}
            </button>
          ))}
        </div>
      ) : (
        <>
          <p className="text-sm opacity-80">{t(`checklist.source.${row.source}`, { defaultValue: row.source ?? '' })}. {t('checklist.automatic')}</p>
          {row.source && <SourceReading source={row.source} />}
        </>
      )}
      {(row.kind === 'source' || value.status || value.note) && (
        <TextArea
          label={row.kind === 'source' ? t('checklist.noteSource') : value.status === 'fail' ? t('checklist.noteFail') : t('checklist.note')}
          rows={2}
          maxLength={1000}
          value={value.note}
          onChange={(event) => onChange({ ...value, note: event.target.value })}
        />
      )}
    </li>
  );
}

function Runner({ template }: { template: Template }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const draft = useQuery({ queryKey: ['checklist', 'draft', template.id], queryFn: () => api<Draft | null>('GET', `/api/checklist/templates/${template.id}/draft`), staleTime: Infinity });
  const [answers, setAnswers] = useState<Answers>({});
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [restored, setRestored] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<unknown>(null);
  const [uploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  // The draft arrives once; from then on what is on the screen is what counts.
  useEffect(() => {
    if (!draft.isSuccess || loaded) return;
    if (draft.data) {
      setAnswers(Object.fromEntries(draft.data.answers.map((answer) => [answer.rowId, { status: answer.status, note: answer.note }])));
      setFiles(draft.data.files);
      setRestored(true);
    }
    setLoaded(true);
  }, [draft.isSuccess, draft.data, loaded]);

  const rows = template.rows;
  const value = (row: Row) => answers[row.id] ?? { status: null, note: '' };
  const payload = useMemo<AnswerInput[]>(() => rows.map((row) => ({ rowId: row.id, status: value(row).status, note: value(row).note })), [rows, answers]);

  // Saved shortly after the last change; nothing is saved before the draft has been read.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!loaded) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void api('PUT', `/api/checklist/templates/${template.id}/draft`, { version: template.version, answers: payload, fileIds: files.map((file) => file.id) })
        .then(() => setSavedAt(new Date()), () => undefined);
    }, SAVE_AFTER_MS);
    return () => clearTimeout(timer.current);
  }, [payload, files, loaded, template.id, template.version]);

  const manual = rows.filter((row) => row.kind === 'manual');
  const done = manual.filter((row) => value(row).status).length;
  const unanswered = manual.length - done;
  const minutes = rows.reduce((sum, row) => sum + row.minutes, 0);

  const send = useMutation({
    mutationFn: () => api<{ id: string }>('POST', '/api/checklist/submissions', {
      id: submissionId(template.id), templateId: template.id, version: template.version, answers: payload, fileIds: files.map((file) => file.id),
    }),
    onSuccess: ({ id }) => {
      sessionStorage.removeItem(`checklist.submission.${template.id}`);
      queries.removeQueries({ queryKey: ['checklist', 'draft', template.id] });
      void queries.invalidateQueries({ queryKey: ['checklist'] });
      void navigate({ to: '/checklist/history/$id', params: { id } });
    },
    onError: (error) => {
      const rowId = (error as { rowId?: string }).rowId;
      setInvalid(rowId ?? null);
      setConfirming(false);
      if (error instanceof ApiError && error.code === 'template_changed') void queries.invalidateQueries({ queryKey: ['checklist', 'templates'] });
    },
  });
  const discard = useMutation({
    mutationFn: () => api('DELETE', `/api/checklist/templates/${template.id}/draft`),
    onSuccess: () => {
      setAnswers({});
      setFiles([]);
      setSavedAt(null);
      setRestored(false);
    },
  });

  const attach = async (list: FileList | null) => {
    if (!list?.length) return;
    setUploading(true);
    setUploadError(null);
    try {
      for (const file of Array.from(list)) {
        const stored = await upload<UploadedFile>('/api/checklist/files', file);
        setFiles((current) => [...current, stored]);
      }
    } catch (error) {
      setUploadError(error);
    } finally {
      setUploading(false);
      if (picker.current) picker.current.value = '';
    }
  };
  const detach = (id: string) => {
    void api('DELETE', `/api/checklist/files/${id}`).finally(() => setFiles((current) => current.filter((file) => file.id !== id)));
  };

  const submit = () => {
    setInvalid(null);
    if (unanswered > 0 && !confirming) {
      setConfirming(true);
      return;
    }
    send.mutate();
  };
  useEffect(() => {
    if (invalid) document.getElementById(`row-${invalid}`)?.scrollIntoView({ block: 'center' });
  }, [invalid]);

  return (
    <>
      {restored && <Notice tone="info">{t('checklist.draftRestored')}</Notice>}
      <p className="text-sm opacity-80">
        {t('checklist.answered', { done, total: manual.length })}{minutes > 0 && ` · ${t('checklist.estimated', { count: minutes })}`}
        {savedAt && ` · ${t('checklist.draftSaved', { time: savedAt.toLocaleTimeString(i18n.language) })}`}
      </p>
      <ul className="space-y-3">
        {rows.map((row) => <RowCard key={row.id} row={row} value={value(row)} invalid={invalid === row.id} onChange={(next) => setAnswers((current) => ({ ...current, [row.id]: next }))} />)}
      </ul>

      <Card title={t('checklist.evidence')}>
        {files.length > 0 && (
          <ul className="space-y-1 text-sm">
            {files.map((file) => (
              <li key={file.id} className="flex items-center justify-between gap-2">
                <span>{file.name} <span className="opacity-70">({Math.max(1, Math.round(file.size / 1024))} KB)</span></span>
                <Button variant="secondary" onClick={() => detach(file.id)}>{t('checklist.remove')}</Button>
              </li>
            ))}
          </ul>
        )}
        <input ref={picker} type="file" multiple aria-label={t('checklist.addEvidence')} disabled={uploading} onChange={(event) => void attach(event.target.files)} className="block text-sm" />
        {uploading && <p className="text-sm opacity-70">{t('checklist.uploading')}</p>}
        <Problem error={uploadError} />
      </Card>

      <Problem error={send.error} />
      {confirming && (
        <Notice tone="info">{t('checklist.unansweredWarning', { count: unanswered })}</Notice>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={submit} disabled={send.isPending || uploading}>{send.isPending ? t('checklist.sending') : confirming ? t('checklist.sendAnyway') : t('checklist.send')}</Button>
        {confirming && <Button variant="secondary" onClick={() => setConfirming(false)}>{t('checklist.keepEditing')}</Button>}
        {(restored || savedAt) && <Button variant="secondary" onClick={() => { if (window.confirm(t('checklist.confirmDiscard'))) discard.mutate(); }}>{t('checklist.discard')}</Button>}
      </div>
    </>
  );
}

export function RunPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const templates = useQuery({ queryKey: ['checklist', 'templates'], queryFn: () => api<Template[]>('GET', '/api/checklist/templates') });
  const active = (templates.data ?? []).filter((template) => template.active);
  const [chosen, setChosen] = useState('');
  const template = active.find((entry) => entry.id === chosen) ?? active[0];
  const canRun = permissions.includes('checklist.run');

  return (
    <Page title={t('checklist.title')}>
      <Tabs permissions={permissions} current="/checklist" />
      <Problem error={templates.error} />
      {!canRun && <Notice tone="info">{t('checklist.readOnly')}</Notice>}
      {canRun && templates.data && !template && (
        <EmptyState
          text={t('checklist.noTemplates')}
          action={permissions.includes('checklist.manage') ? <Link to="/checklist/templates" className="inline-block rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white no-underline">{t('checklist.step.cta')}</Link> : undefined}
          note={permissions.includes('checklist.manage') ? undefined : t('checklist.askAdmin')}
        />
      )}
      {canRun && template && (
        <>
          {active.length > 1 && (
            <Select label={t('checklist.template')} value={template.id} onChange={(event) => setChosen(event.target.value)}>
              {active.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </Select>
          )}
          {/* A new key when the template or its version changes, so the screen starts again from the draft. */}
          <Runner key={`${template.id}:${template.version}`} template={template} />
        </>
      )}
    </Page>
  );
}
