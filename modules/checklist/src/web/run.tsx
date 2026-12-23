import { api, ApiError, Button, Icon, type IconName, Notice, StepItem, StepList, type StepState, TextArea, upload, WITH_PANEL } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Evidence } from '@platform/core';
import type { AnswerInput, Draft, Row, Status, Template, UploadedFile } from '../model.js';
import { Badge, Problem, scheduleText } from './common.js';

type Answers = Record<string, { status: Status | null; note: string }>;

const BUTTONS: Record<Status, { icon: IconName; pressed: string }> = {
  ok: { icon: 'check', pressed: 'border-green-800 bg-green-800 text-white' },
  fail: { icon: 'cross', pressed: 'border-red-700 bg-red-700 text-white' },
  na: { icon: 'minus', pressed: 'border-slate-700 bg-slate-700 text-white' },
};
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
  return (
    <div className="space-y-2 rounded-md bg-slate-50 p-3 text-sm dark:bg-slate-950" aria-live="polite">
      {reading.isPending || reading.isFetching ? <p>{t('checklist.reading')}</p> : found ? (
        <>
          <p><Badge state={found.status} label={t(`checklist.reading_${found.status}`)} /> {found.summary}</p>
          {found.figures && found.figures.length > 0 && <p className="font-medium">{found.figures.map((figure) => `${figure.label}: ${figure.value}`).join(' · ')}</p>}
          {found.lines.length > 0 && <ul className="list-disc pl-5">{found.lines.map((line) => <li key={line}>{line}</li>)}</ul>}
        </>
      ) : <p>{t('checklist.readFailed')}</p>}
      <p className="flex flex-wrap items-center gap-3">
        <button type="button" className="underline disabled:opacity-50" disabled={reading.isFetching} onClick={() => void reading.refetch()}>{t('checklist.readAgain')}</button>
        {found && !reading.isFetching && <span className="opacity-80">{t('checklist.readAt', { at: new Date(found.at).toLocaleString(i18n.language) })}</span>}
      </p>
    </div>
  );
}

function Point({ row, number, value, onChange, error }: { row: Row; number: number; value: Answers[string]; onChange: (next: Answers[string]) => void; error: unknown }) {
  const { t } = useTranslation();
  const answered = Boolean(value.status);
  return (
    <li id={`row-${row.id}`} className={`flex gap-3 p-4 ${error ? 'bg-red-50 dark:bg-red-950/40' : ''}`}>
      <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${value.status === 'fail' ? 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100' : answered ? 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100' : 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-100'}`}>
        {row.kind === 'source' ? <Icon name="pulse" /> : value.status ? <Icon name={BUTTONS[value.status].icon} className="h-5 w-5" /> : number}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium break-words">{row.label}</p>
            <p className="flex flex-wrap gap-x-3 text-sm opacity-80">
              {row.required && <span>{t('checklist.required')}</span>}
              {row.minutes > 0 && <span>{t('checklist.minutes', { count: row.minutes })}</span>}
              {row.link && <a className="underline" href={row.link} target="_blank" rel="noreferrer">{t('checklist.open')}</a>}
              {row.kind === 'source' && <span>{t(`checklist.source.${row.source}`, { defaultValue: row.source ?? '' })}. {t('checklist.automatic')}</span>}
            </p>
          </div>
          {row.kind === 'manual' && (
            <div role="group" aria-label={row.label} className="flex flex-wrap gap-2">
              {(Object.keys(BUTTONS) as Status[]).map((status) => (
                <button
                  key={status} type="button" aria-pressed={value.status === status} onClick={() => onChange({ ...value, status: value.status === status ? null : status })}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm font-semibold ${value.status === status ? BUTTONS[status].pressed : 'border-slate-400 bg-white hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:hover:bg-slate-800'}`}
                >
                  <Icon name={BUTTONS[status].icon} />{t(`checklist.${status}`)}
                </button>
              ))}
            </div>
          )}
        </div>
        {row.kind === 'source' && row.source && <SourceReading source={row.source} />}
        <Problem error={error} />
        {(row.kind === 'source' || value.status || value.note) && (
          <TextArea
            label={row.kind === 'source' ? t('checklist.noteSource') : value.status === 'fail' ? t('checklist.noteFail') : t('checklist.note')}
            rows={value.status === 'fail' ? 2 : 1} maxLength={1000} value={value.note} onChange={(event) => onChange({ ...value, note: event.target.value })}
          />
        )}
      </div>
    </li>
  );
}

/** Fills in one checklist: the points on the left, and what is left to do beside them. */
export function Runner({ template, badge }: { template: Template; badge: ReactNode }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const draftKey = ['checklist', 'draft', template.id];
  const draft = useQuery({ queryKey: draftKey, queryFn: () => api<Draft | null>('GET', `/api/checklist/templates/${template.id}/draft`), staleTime: Infinity });
  const [answers, setAnswers] = useState<Answers>({});
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [restored, setRestored] = useState(false);
  const [saved, setSaved] = useState<Date | 'failed' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [uploadError, setUploadError] = useState<unknown>(null);
  const [uploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  // The draft arrives once; from then on what is on the screen is what counts.
  useEffect(() => {
    if (!draft.isSuccess || loaded) return;
    if (draft.data) {
      setAnswers(Object.fromEntries(draft.data.answers.map((answer) => [answer.rowId, { status: answer.status, note: answer.note }])));
      setFiles(draft.data.files);
      setRestored(draft.data.files.length > 0 || draft.data.answers.some((answer) => answer.status || answer.note));
    }
    setLoaded(true);
  }, [draft.isSuccess, draft.data, loaded]);

  const rows = template.rows;
  const value = (row: Row) => answers[row.id] ?? { status: null, note: '' };
  const payload = useMemo<AnswerInput[]>(() => rows.map((row) => ({ rowId: row.id, status: value(row).status, note: value(row).note })), [rows, answers]);

  // Saved shortly after a change made here, and at once when the person goes to another checklist or screen.
  const touched = useRef(false);
  const saveNow = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!touched.current) return;
    saveNow.current = () => {
      saveNow.current = null;
      const input = { version: template.version, answers: payload, fileIds: files.map((file) => file.id) };
      // What is kept for coming back is what was on the screen, not the draft first read.
      queries.setQueryData<Draft>(draftKey, { version: template.version, answers: payload, files, updatedAt: new Date().toISOString() });
      void api('PUT', `/api/checklist/templates/${template.id}/draft`, input).then(() => {
        setSaved(new Date());
        void queries.invalidateQueries({ queryKey: ['checklist', 'today'] });
      }, () => setSaved('failed'));
    };
    const timer = setTimeout(() => saveNow.current?.(), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [payload, files, template.id, template.version]);
  useEffect(() => () => saveNow.current?.(), []);
  // The save put off while sending. It runs if the send is refused, even when the person has gone to another screen by then.
  const putOff = useRef<(() => void) | null>(null);
  const forget = () => {
    touched.current = false;
    saveNow.current = null;
  };
  const answer = (row: Row, next: Answers[string]) => {
    touched.current = true;
    setConfirming(false);
    if (invalid === row.id) send.reset();
    setAnswers((current) => ({ ...current, [row.id]: next }));
  };

  const manual = rows.filter((row) => row.kind === 'manual');
  const left = manual.filter((row) => !value(row).status);
  const done = manual.length - left.length;
  const minutes = rows.reduce((sum, row) => sum + row.minutes, 0);

  const send = useMutation({
    mutationFn: () => api<{ id: string }>('POST', '/api/checklist/submissions', {
      id: submissionId(template.id), templateId: template.id, version: template.version, answers: payload, fileIds: files.map((file) => file.id),
    }),
    onSuccess: ({ id }) => {
      forget();
      sessionStorage.removeItem(`checklist.submission.${template.id}`);
      queries.removeQueries({ queryKey: draftKey });
      void queries.invalidateQueries({ queryKey: ['checklist'] });
      void navigate({ to: '/checklist/history/$id', params: { id } });
    },
    onError: (error) => {
      putOff.current?.();
      setConfirming(false);
      if (error instanceof ApiError && error.code === 'template_changed') void queries.invalidateQueries({ queryKey: ['checklist', 'templates'] });
    },
  });
  const invalid = send.error instanceof ApiError ? send.error.at : null;
  const discard = useMutation({
    mutationFn: () => {
      forget();
      return api('DELETE', `/api/checklist/templates/${template.id}/draft`);
    },
    onSuccess: () => {
      queries.setQueryData(draftKey, null);
      void queries.invalidateQueries({ queryKey: ['checklist', 'today'] });
      setAnswers({});
      setFiles([]);
      setSaved(null);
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
        touched.current = true;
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
    touched.current = true;
    void api('DELETE', `/api/checklist/files/${id}`).finally(() => setFiles((current) => current.filter((file) => file.id !== id)));
  };

  const goTo = (rowId: string, note = false) => {
    const row = document.getElementById(`row-${rowId}`);
    row?.scrollIntoView({ block: 'center' });
    // To the note when that is what is missing: the buttons come before it.
    ((note && row?.querySelector('textarea')) || row?.querySelector('button'))?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (invalid) goTo(invalid, true);
  }, [invalid, send.error]);
  const submit = () => {
    if (left.length > 0 && !confirming) setConfirming(true);
    else {
      // From here the send carries the answers; a draft written behind it would come back as work to do.
      putOff.current = saveNow.current;
      saveNow.current = null;
      send.mutate();
    }
  };

  const answering: StepState = left.length ? 'now' : 'done';
  const sending: StepState = left.length ? 'later' : 'now';
  const word = (state: StepState) => t(`checklist.steps.${state}`);
  return (
    <div className={WITH_PANEL}>
      <section aria-label={template.name} className="min-w-0 rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <header className="space-y-2 border-b border-slate-200 p-4 dark:border-slate-800">
          <h2 className="flex flex-wrap items-center gap-3 text-lg font-semibold">{template.name} {badge}</h2>
          <p className="text-sm opacity-80">{scheduleText(t, template)}{minutes > 0 && ` · ${t('checklist.estimated', { count: minutes })}`}</p>
          {manual.length > 0 && <progress className="h-2 w-full accent-green-700" max={manual.length} value={done} aria-label={t('checklist.answered', { done, total: manual.length })} />}
          {restored && <Notice tone="info">{t('checklist.draftRestored')}</Notice>}
        </header>
        {/* Closed until the draft arrives, or an early answer would be saved over it; and while sending, so that what is sent is what is on the screen. */}
        <fieldset disabled={!loaded || send.isPending} className="min-w-0">
          <ol className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map((row, index) => <Point key={row.id} row={row} number={index + 1} value={value(row)} error={invalid === row.id ? send.error : null} onChange={(next) => answer(row, next)} />)}
          </ol>
        </fieldset>
      </section>

      <aside aria-label={t('checklist.steps.title')} className="space-y-3 xl:sticky xl:top-4">
        <StepList stacked label={t('checklist.steps.title')}>
          <StepItem number={1} state={answering} stateLabel={word(answering)} title={t('checklist.steps.answer')} text={t('checklist.answered', { done, total: manual.length })}>
            {left.length > 0 && <Button variant="secondary" onClick={() => goTo(left[0]!.id)}>{t('checklist.steps.next')}</Button>}
          </StepItem>
          <StepItem number={2} state={files.length ? 'done' : 'later'} stateLabel={word(files.length ? 'done' : 'later')} title={t('checklist.evidence')} text={t('checklist.evidenceHint')}>
            {files.length > 0 && (
              <ul className="w-full space-y-1">
                {files.map((file) => (
                  <li key={file.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 break-words">{file.name} <span className="opacity-80">({Math.max(1, Math.round(file.size / 1024))} KB)</span></span>
                    <button type="button" className="underline disabled:opacity-50" disabled={send.isPending} onClick={() => detach(file.id)}>{t('checklist.remove')}</button>
                  </li>
                ))}
              </ul>
            )}
            <label className="cursor-pointer rounded-md border border-slate-400 bg-white px-3 py-2 text-sm font-medium focus-within:outline-2 dark:border-slate-600 dark:bg-slate-900">
              {t('checklist.addEvidence')}
              <input ref={picker} type="file" multiple className="sr-only" disabled={!loaded || uploading || send.isPending} onChange={(event) => void attach(event.target.files)} />
            </label>
            {uploading && <p>{t('checklist.uploading')}</p>}
            <Problem error={uploadError} />
          </StepItem>
          <StepItem number={3} state={sending} stateLabel={word(sending)} title={t('checklist.steps.send')} text={t('checklist.steps.sendText')}>
            {confirming && <Notice tone="info">{t('checklist.unansweredWarning', { count: left.length })}</Notice>}
            {!invalid && <Problem error={send.error} />}
            <Button onClick={submit} busy={send.isPending} disabled={!loaded || uploading}>{confirming ? t('checklist.sendAnyway') : t('checklist.send')}</Button>
            {confirming && <Button variant="secondary" onClick={() => setConfirming(false)}>{t('checklist.keepEditing')}</Button>}
          </StepItem>
        </StepList>
        <Problem error={draft.error ?? discard.error} />
        <p className="flex flex-wrap items-center gap-3 px-1 text-sm">
          {saved && <span role="status" className={saved === 'failed' ? 'font-medium text-red-800 dark:text-red-300' : 'opacity-80'}>{saved === 'failed' ? t('checklist.draftFailed') : t('checklist.draftSaved', { time: saved.toLocaleTimeString(i18n.language) })}</span>}
          {(restored || saved) && <button type="button" className="underline disabled:opacity-50" disabled={send.isPending} onClick={() => { if (window.confirm(t('checklist.confirmDiscard'))) discard.mutate(); }}>{t('checklist.discard')}</button>}
        </p>
      </aside>
    </div>
  );
}
