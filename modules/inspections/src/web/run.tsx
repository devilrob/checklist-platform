import { api, ApiError, Button, FileButton, Icon, Notice, StepItem, StepList, type StepState, TextArea, upload, WITH_PANEL } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Draft, type Environment, type Field, type InspectionInput, type TodayCloset, type UploadedFile, valueFor } from '../model.js';
import { Chip, Problem, READING_KEY, readingText, type Unit } from './common.js';

const SAVE_AFTER_MS = 1500;

/** The id of this send stays the same until it succeeds, so that sending again after a lost answer finds the first one. */
function submissionId(closetId: string): string {
  const key = `inspections.submission.${closetId}`;
  const stored = sessionStorage.getItem(key);
  if (stored) return stored;
  const created = crypto.randomUUID();
  sessionStorage.setItem(key, created);
  return created;
}

function Point({ field, number, chosen, measured, unit, error, onChoose }: { field: Field; number: number; chosen: string | undefined; measured: number | null; unit: Unit; error: unknown; onChoose: (valueId: string | undefined) => void }) {
  const { t } = useTranslation();
  const stands = valueFor(field, measured);
  return (
    <li id={`field-${field.id}`} className={`flex gap-3 p-4 ${error ? 'bg-red-50 dark:bg-red-950/40' : ''}`}>
      <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${chosen ? 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100' : 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-100'}`}>
        {chosen ? <Icon name="check" className="h-5 w-5" /> : number}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="font-medium break-words">{field.name}</p>
        <p className="flex flex-wrap gap-x-3 text-sm opacity-80">
          {field.required && <span>{t('inspections.required')}</span>}
          {field.reading && measured !== null && <span>{t('inspections.readNow', { value: readingText(field.reading, measured, unit) })}{stands && ` · ${t('inspections.standsFor', { label: stands.label })}`}</span>}
        </p>
        <div role="group" aria-label={field.name} className="flex flex-wrap gap-2">
          {field.values.filter((entry) => entry.active).map((entry) => (
            <button
              key={entry.id} type="button" aria-pressed={chosen === entry.id} onClick={() => onChoose(chosen === entry.id ? undefined : entry.id)}
              className={`inline-flex min-h-11 items-center rounded-md border px-3 text-sm font-semibold ${chosen === entry.id ? 'border-blue-900 bg-blue-900 text-white' : 'border-slate-400 bg-white hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:hover:bg-slate-800'}`}
            >
              <Chip label={entry.label} color={entry.color} />
            </button>
          ))}
        </div>
        {stands && chosen && chosen !== stands.id && <p className="text-sm">{t('inspections.differs')}</p>}
        <Problem error={error} />
      </div>
    </li>
  );
}

export function Runner({ closet, fields, unit, maxPhotos, again, badge }: { closet: TodayCloset; fields: Field[]; unit: Unit; maxPhotos: number; again: boolean; badge: ReactNode }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const draftKey = ['inspections', 'draft', closet.id];
  const draft = useQuery({ queryKey: draftKey, queryFn: () => api<Draft | null>('GET', `/api/inspections/closets/${closet.id}/draft`), staleTime: Infinity });
  const environment = useQuery({
    queryKey: ['inspections', 'environment', closet.id],
    queryFn: () => api<Environment>('POST', `/api/inspections/closets/${closet.id}/environment`),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const [answers, setAnswers] = useState<Record<string, string | undefined>>({});
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [restored, setRestored] = useState(false);
  const [saved, setSaved] = useState<Date | 'failed' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<unknown>(null);

  // The draft arrives once; from then on what is on the screen is what counts.
  useEffect(() => {
    if (!draft.isSuccess || loaded) return;
    if (draft.data) {
      setAnswers(Object.fromEntries(draft.data.answers.map((answer) => [answer.fieldId, answer.valueId])));
      setNotes(draft.data.notes);
      setFiles(draft.data.files);
      setRestored(draft.data.answers.length > 0 || draft.data.files.length > 0 || Boolean(draft.data.notes));
    }
    setLoaded(true);
  }, [draft.isSuccess, draft.data, loaded]);

  const active = useMemo(() => fields.filter((field) => field.active), [fields]);
  const payload = useMemo(() => active.flatMap((field) => {
    const valueId = answers[field.id];
    return valueId ? [{ fieldId: field.id, valueId }] : [];
  }), [active, answers]);

  // Saved shortly after a change made here, and at once when the person goes to another closet or screen.
  const touched = useRef(false);
  const saveNow = useRef<(() => void) | null>(null);
  // The save put off while sending. It runs if the send is refused, even when the person has gone to another screen by then.
  const putOff = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!touched.current) return;
    saveNow.current = () => {
      saveNow.current = null;
      // What is kept for coming back is what was on the screen, not the draft first read.
      queries.setQueryData<Draft>(draftKey, { answers: payload, notes, files, updatedAt: new Date().toISOString() });
      void api('PUT', `/api/inspections/closets/${closet.id}/draft`, { answers: payload, notes, fileIds: files.map((file) => file.id) }).then(() => {
        setSaved(new Date());
        void queries.invalidateQueries({ queryKey: ['inspections', 'today'] });
      }, () => setSaved('failed'));
    };
    const timer = setTimeout(() => saveNow.current?.(), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [payload, notes, files, closet.id]);
  useEffect(() => () => saveNow.current?.(), []);
  const forget = () => {
    touched.current = false;
    saveNow.current = null;
  };

  const send = useMutation({
    mutationFn: (another: boolean) => api<{ id: string }>('POST', '/api/inspections/inspections', {
      id: submissionId(closet.id), closetId: closet.id, answers: payload, notes, fileIds: files.map((file) => file.id), ...(another && { confirmRepeat: true }),
    } satisfies InspectionInput),
    onSuccess: ({ id }) => {
      forget();
      sessionStorage.removeItem(`inspections.submission.${closet.id}`);
      queries.removeQueries({ queryKey: draftKey });
      void queries.invalidateQueries({ queryKey: ['inspections'] });
      void navigate({ to: '/inspections/history/$id', params: { id } });
    },
    onError: () => {
      putOff.current?.();
      // The points may have changed since this was opened: a refusal can be about one that is not here yet.
      void queries.invalidateQueries({ queryKey: ['inspections', 'fields'] });
    },
  });
  const discard = useMutation({
    mutationFn: () => {
      forget();
      return api('DELETE', `/api/inspections/closets/${closet.id}/draft`);
    },
    onSuccess: () => {
      queries.setQueryData(draftKey, null);
      void queries.invalidateQueries({ queryKey: ['inspections', 'today'] });
      setAnswers({});
      setNotes('');
      setFiles([]);
      setSaved(null);
      setRestored(false);
    },
  });
  const refused = send.error instanceof ApiError ? send.error : null;
  // Someone else inspected it while this was being filled in: the person decides.
  const repeated = refused?.code === 'already_inspected_today';
  // The message goes beside its point; until that point is on the screen it is shown with the send button.
  const invalid = refused && !repeated && active.some((field) => field.id === refused.at) ? refused.at : null;

  const change = (act: () => void) => {
    touched.current = true;
    act();
  };
  const choose = (field: Field, valueId: string | undefined) => change(() => {
    if (invalid === field.id) send.reset();
    setAnswers((current) => ({ ...current, [field.id]: valueId }));
  });
  const attach = async (list: File[]) => {
    setUploading(true);
    setUploadError(null);
    try {
      for (const file of list.slice(0, maxPhotos - files.length)) {
        const stored = await upload<UploadedFile>('/api/inspections/files', file);
        change(() => setFiles((current) => [...current, stored]));
      }
      if (list.length > maxPhotos - files.length) setUploadError(new ApiError(400, 'too_many_photos'));
    } catch (error) {
      setUploadError(error);
    } finally {
      setUploading(false);
    }
  };
  const detach = (id: string) => {
    void api('DELETE', `/api/inspections/files/${id}`).finally(() => change(() => setFiles((current) => current.filter((file) => file.id !== id))));
  };
  const goTo = (fieldId: string) => {
    const row = document.getElementById(`field-${fieldId}`);
    row?.scrollIntoView({ block: 'center' });
    row?.querySelector('button')?.focus({ preventScroll: true });
  };
  useEffect(() => { if (invalid) goTo(invalid); }, [invalid, send.error]);
  const submit = () => {
    // From here the send carries the answers; a draft written behind it would come back as work to do.
    putOff.current = saveNow.current;
    saveNow.current = null;
    send.mutate(repeated || again);
  };

  const measured = (field: Field) => (field.reading && environment.data?.available ? environment.data[READING_KEY[field.reading]] : null);
  const readable = active.filter((field) => !answers[field.id] && valueFor(field, measured(field)));
  const left = active.filter((field) => !answers[field.id]);
  const required = left.filter((field) => field.required);
  const nextOne = required[0] ?? left[0];
  const readings = (['temperature', 'humidity', 'charge'] as const).flatMap((kind) => {
    const value = environment.data?.[READING_KEY[kind]] ?? null;
    return value === null ? [] : [`${t(`inspections.${kind}`)} ${readingText(kind, value, unit)}`];
  });
  // Points that are not required may stay empty, so with only those left the next thing to do is to send.
  const ready = required.length === 0 && left.length < active.length;
  const answering: StepState = ready ? 'done' : 'now';
  const sending: StepState = ready ? 'now' : 'later';
  const word = (state: StepState) => t(`inspections.steps.${state}`);
  const busy = !loaded || send.isPending;
  return (
    <div className={WITH_PANEL}>
      <section aria-label={closet.code} className="min-w-0 rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <header className="space-y-2 border-b border-slate-200 p-4 dark:border-slate-800">
          <h2 className="flex flex-wrap items-center gap-3 text-lg font-semibold">{closet.code} {badge}</h2>
          {environment.isPending ? <p className="text-sm">{t('inspections.readingLoading')}</p> : (
            <p className="text-sm">
              <span className="font-medium">{readings.length ? readings.join(' · ') : t('inspections.noReading')}</span>
              {environment.data && <span className="block opacity-80">{environment.data.summary}</span>}
              {!readings.length && active.some((field) => field.reading) && <span className="block">{t('inspections.chooseYourself')}</span>}
            </p>
          )}
          <progress className="h-2 w-full accent-green-700" max={active.length} value={active.length - left.length} aria-label={t('inspections.answered', { done: active.length - left.length, total: active.length })} />
          {restored && <Notice tone="info">{t('inspections.draftRestored')}</Notice>}
        </header>
        {/* Closed until the draft arrives, or an early answer would be saved over it; and while sending, so that what is sent is what is on the screen. */}
        <fieldset disabled={busy} className="min-w-0">
          <ol className="divide-y divide-slate-200 dark:divide-slate-800">
            {active.map((field, index) => (
              <Point key={field.id} field={field} number={index + 1} chosen={answers[field.id]} measured={measured(field)} unit={unit} error={invalid === field.id ? refused : null} onChoose={(valueId) => choose(field, valueId)} />
            ))}
          </ol>
          <div className="border-t border-slate-200 p-4 dark:border-slate-800">
            <TextArea label={t('inspections.notes')} rows={3} maxLength={4000} value={notes} onChange={(event) => change(() => setNotes(event.target.value))} />
          </div>
        </fieldset>
      </section>

      <aside aria-label={t('inspections.steps.title')} className="space-y-3 xl:sticky xl:top-4">
        <StepList stacked label={t('inspections.steps.title')}>
          <StepItem number={1} state={answering} stateLabel={word(answering)} title={t('inspections.steps.answer')} text={t('inspections.answered', { done: active.length - left.length, total: active.length })}>
            {readable.length > 0 && (
              <Button variant="secondary" disabled={busy} onClick={() => change(() => setAnswers((current) => ({ ...current, ...Object.fromEntries(readable.map((field) => [field.id, valueFor(field, measured(field))!.id])) })))}>
                {t('inspections.useReadings', { count: readable.length })}
              </Button>
            )}
            {nextOne && <Button variant="secondary" onClick={() => goTo(nextOne.id)}>{t('inspections.steps.next')}</Button>}
          </StepItem>
          {maxPhotos > 0 && (
            <StepItem number={2} state={files.length ? 'done' : 'later'} stateLabel={word(files.length ? 'done' : 'later')} title={t('inspections.photos')} text={t('inspections.photoLimit', { count: maxPhotos })}>
              {files.length > 0 && (
                <ul className="w-full space-y-1">
                  {files.map((file) => (
                    <li key={file.id} className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 break-words">
                        <img src={`/api/inspections/files/${file.id}`} alt="" className="size-10 shrink-0 rounded object-cover" />
                        <span className="min-w-0 break-words">{file.name}</span>
                      </span>
                      <button type="button" className="underline disabled:opacity-50" aria-label={`${t('inspections.remove')}: ${file.name}`} disabled={send.isPending} onClick={() => detach(file.id)}>{t('inspections.remove')}</button>
                    </li>
                  ))}
                </ul>
              )}
              <FileButton label={t('inspections.addPhoto')} accept="image/*" capture="environment" multiple disabled={busy || uploading || files.length >= maxPhotos} onFiles={(list) => void attach(list)} />
              {uploading && <p>{t('inspections.uploading')}</p>}
              <Problem error={uploadError} />
            </StepItem>
          )}
          <StepItem number={maxPhotos > 0 ? 3 : 2} state={sending} stateLabel={word(sending)} title={t('inspections.steps.send')} text={required.length ? t('inspections.missing', { count: required.length }) : t('inspections.steps.sendText')}>
            {repeated ? (
              <Notice tone="info">{t('inspections.errors.already_inspected_today')} {refused.at && <Link to="/inspections/history/$id" params={{ id: refused.at }} className="underline">{t('inspections.seeSent')}</Link>}</Notice>
            ) : !invalid && <Problem error={send.error} />}
            <Button onClick={submit} busy={send.isPending} disabled={!loaded || uploading}>{t(repeated ? 'inspections.sendAnother' : 'inspections.send')}</Button>
          </StepItem>
        </StepList>
        <Problem error={draft.error ?? discard.error} />
        <p className="flex flex-wrap items-center gap-3 px-1 text-sm">
          {saved && <span role="status" className={saved === 'failed' ? 'font-medium text-red-800 dark:text-red-300' : 'opacity-80'}>{saved === 'failed' ? t('inspections.draftFailed') : t('inspections.draftSaved', { time: saved.toLocaleTimeString(i18n.language) })}</span>}
          {(restored || saved) && <button type="button" className="underline disabled:opacity-50" disabled={send.isPending} onClick={() => { if (window.confirm(t('inspections.confirmDiscard'))) discard.mutate(); }}>{t('inspections.discard')}</button>}
        </p>
      </aside>
    </div>
  );
}
