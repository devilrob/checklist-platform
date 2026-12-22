import { api, ApiError, Button, Card, EmptyState, Notice, Page, Select, TextArea, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Closet, Draft, Environment, Field, InspectionInput, PlanDay, UploadedFile } from '../model.js';
import { Chip, Problem, Tabs, temperature } from './common.js';

const SAVE_AFTER_MS = 1500;
const READING_KEY = { temperature: 'temperatureF', humidity: 'humidityPct', charge: 'chargePct' } as const;

/** The id of this send stays the same until it succeeds, so that sending again after a lost answer finds the first one. */
function submissionId(closetId: string): string {
  const key = `inspections.submission.${closetId}`;
  const stored = sessionStorage.getItem(key);
  if (stored) return stored;
  const created = crypto.randomUUID();
  sessionStorage.setItem(key, created);
  return created;
}

function Readings({ environment, unit }: { environment: Environment | null; unit: 'F' | 'C' }) {
  const { t } = useTranslation();
  if (!environment) return <p className="text-sm opacity-70">{t('inspections.readingLoading')}</p>;
  const parts = [
    environment.temperatureF === null ? null : `${t('inspections.temperature')} ${temperature(environment.temperatureF, unit)}`,
    environment.humidityPct === null ? null : `${t('inspections.humidity')} ${environment.humidityPct} %`,
    environment.chargePct === null ? null : `${t('inspections.charge')} ${environment.chargePct} %`,
  ].filter(Boolean);
  return (
    <p className="text-sm">
      {parts.length ? parts.join(' · ') : t('inspections.noReading')}
      <span className="block opacity-70">{environment.summary}</span>
    </p>
  );
}

function Runner({ closet, fields, unit, maxPhotos, suggested }: { closet: Closet; fields: Field[]; unit: 'F' | 'C'; maxPhotos: number; suggested: boolean }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [restored, setRestored] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<unknown>(null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [repeat, setRepeat] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const draft = useQuery({ queryKey: ['inspections', 'draft', closet.id], queryFn: () => api<Draft | null>('GET', `/api/inspections/closets/${closet.id}/draft`), staleTime: Infinity });
  const environment = useQuery({
    queryKey: ['inspections', 'environment', closet.id],
    queryFn: () => api<Environment>('POST', `/api/inspections/closets/${closet.id}/environment`),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (loaded || draft.data === undefined) return;
    if (draft.data) {
      setAnswers(Object.fromEntries(draft.data.answers.map((answer) => [answer.fieldId, answer.valueId])));
      setNotes(draft.data.notes);
      setFiles(draft.data.files);
      setRestored(true);
    }
    setLoaded(true);
  }, [draft.data, loaded]);

  const active = useMemo(() => fields.filter((field) => field.active), [fields]);
  const payload = useMemo(() => active.filter((field) => answers[field.id]).map((field) => ({ fieldId: field.id, valueId: answers[field.id]! })), [active, answers]);
  const fileIds = files.map((file) => file.id);

  // Everything typed is kept on the server a moment later, so a closed tab or a dead battery loses nothing.
  const first = useRef(true);
  useEffect(() => {
    if (!loaded) return;
    if (first.current) {
      first.current = false;
      return;
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void api('PUT', `/api/inspections/closets/${closet.id}/draft`, { answers: payload, notes, fileIds }).then(() => setSavedAt(new Date()), () => undefined);
    }, SAVE_AFTER_MS);
    return () => clearTimeout(timer.current);
  }, [payload, notes, files, loaded]);

  const send = useMutation({
    mutationFn: () => api<{ id: string }>('POST', '/api/inspections/inspections', {
      id: submissionId(closet.id), closetId: closet.id, answers: payload, notes, fileIds, ...(repeat ? { confirmRepeat: true } : {}),
    } satisfies InspectionInput),
    onSuccess: ({ id }) => {
      sessionStorage.removeItem(`inspections.submission.${closet.id}`);
      queries.removeQueries({ queryKey: ['inspections', 'draft', closet.id] });
      void queries.invalidateQueries({ queryKey: ['inspections'] });
      void navigate({ to: '/inspections/history/$id', params: { id } });
    },
    onError: (error) => {
      setInvalid((error as { fieldId?: string }).fieldId ?? (error instanceof ApiError ? error.fields[0] : null) ?? null);
      if (error instanceof ApiError && error.code === 'already_inspected_today') setRepeat(false);
    },
  });
  const discard = useMutation({
    mutationFn: () => api('DELETE', `/api/inspections/closets/${closet.id}/draft`),
    onSuccess: () => {
      setAnswers({});
      setNotes('');
      setFiles([]);
      setSavedAt(null);
      setRestored(false);
    },
  });
  const repeated = send.error instanceof ApiError && send.error.code === 'already_inspected_today';
  const existing = repeated ? (send.error as unknown as { existingId?: string }).existingId : undefined;

  const attach = async (list: FileList | null) => {
    if (!list?.length) return;
    setUploading(true);
    setUploadError(null);
    try {
      for (const file of Array.from(list)) {
        const stored = await upload<UploadedFile>('/api/inspections/files', file);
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
    void api('DELETE', `/api/inspections/files/${id}`).finally(() => setFiles((current) => current.filter((file) => file.id !== id)));
  };
  useEffect(() => {
    if (invalid) document.getElementById(`field-${invalid}`)?.scrollIntoView({ block: 'center' });
  }, [invalid]);

  const missing = active.filter((field) => field.required && !answers[field.id]).length;
  const reading = (field: Field) => (field.reading && environment.data?.available ? environment.data[READING_KEY[field.reading]] : null);

  return (
    <>
      {suggested && <Notice tone="info">{t('inspections.suggested')}</Notice>}
      {restored && <Notice tone="info">{t('inspections.draftRestored')}</Notice>}
      <Card title={t('inspections.readings')}>
        <Readings environment={environment.data ?? null} unit={unit} />
        {environment.data && !environment.data.available && active.some((field) => field.reading) && <p className="text-sm">{t('inspections.chooseYourself')}</p>}
      </Card>
      <ul className="space-y-3">
        {active.map((field) => {
          const measured = reading(field);
          const stands = measured === null ? null : field.values.find((entry) => entry.active && (entry.min !== null || entry.max !== null) && (entry.min === null || measured >= entry.min) && (entry.max === null || measured < entry.max));
          const chosen = answers[field.id];
          return (
            <li id={`field-${field.id}`} key={field.id} className={`space-y-2 rounded-md border p-3 ${invalid === field.id ? 'border-red-500' : 'border-slate-200 dark:border-slate-800'}`}>
              <p className="font-medium">{field.name}{field.required && <span className="ml-2 text-sm font-normal opacity-70">{t('inspections.required')}</span>}</p>
              {measured !== null && <p className="text-sm opacity-80">{t('inspections.readNow', { value: measured })}{stands && ` · ${t('inspections.standsFor', { label: stands.label })}`}</p>}
              <div role="group" aria-label={field.name} className="flex flex-wrap gap-2">
                {field.values.filter((entry) => entry.active).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    aria-pressed={chosen === entry.id}
                    onClick={() => setAnswers((current) => ({ ...current, [field.id]: entry.id }))}
                    className={`rounded-md border px-3 py-1.5 text-sm font-medium ${chosen === entry.id ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'}`}
                  >
                    {chosen === entry.id ? entry.label : <Chip label={entry.label} color={entry.color} />}
                  </button>
                ))}
              </div>
              {stands && chosen && chosen !== stands.id && <p className="text-sm">{t('inspections.differs')}</p>}
            </li>
          );
        })}
      </ul>

      <Card>
        <TextArea label={t('inspections.notes')} rows={3} maxLength={4000} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Card>

      {maxPhotos > 0 && (
        <Card title={t('inspections.photos')}>
          {files.length > 0 && (
            <ul className="space-y-1 text-sm">
              {files.map((file) => (
                <li key={file.id} className="flex items-center justify-between gap-2">
                  <span>{file.name} <span className="opacity-70">({Math.max(1, Math.round(file.size / 1024))} KB)</span></span>
                  <Button variant="secondary" onClick={() => detach(file.id)}>{t('inspections.remove')}</Button>
                </li>
              ))}
            </ul>
          )}
          <input ref={picker} type="file" accept="image/*" capture="environment" multiple aria-label={t('inspections.addPhoto')} disabled={uploading || files.length >= maxPhotos} onChange={(event) => void attach(event.target.files)} className="block text-sm" />
          <p className="text-sm opacity-70">{uploading ? t('inspections.uploading') : t('inspections.photoLimit', { count: maxPhotos })}</p>
          <Problem error={uploadError} />
        </Card>
      )}

      <Problem error={send.error} />
      {repeated && (
        <Notice tone="info">
          {t('inspections.alreadyToday')} {existing && <Link to="/inspections/history/$id" params={{ id: existing }} className="underline">{t('inspections.seeIt')}</Link>}
        </Notice>
      )}
      <p className="text-sm opacity-80">
        {missing > 0 ? t('inspections.missing', { count: missing }) : t('inspections.allAnswered')}
        {savedAt && ` · ${t('inspections.draftSaved', { time: savedAt.toLocaleTimeString(i18n.language) })}`}
      </p>
      <div className="flex flex-wrap gap-2">
        {repeated
          ? <Button onClick={() => { setRepeat(true); setTimeout(() => send.mutate(), 0); }} disabled={send.isPending}>{t('inspections.sendAnother')}</Button>
          : <Button onClick={() => send.mutate()} disabled={send.isPending || uploading}>{send.isPending ? t('inspections.sending') : t('inspections.send')}</Button>}
        {(restored || savedAt) && <Button variant="secondary" onClick={() => { if (window.confirm(t('inspections.confirmDiscard'))) discard.mutate(); }}>{t('inspections.discard')}</Button>}
      </div>
    </>
  );
}

export function RunPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const canRun = permissions.includes('inspections.run');
  const closets = useQuery({ queryKey: ['inspections', 'closets'], queryFn: () => api<Closet[]>('GET', '/api/inspections/closets') });
  const fields = useQuery({ queryKey: ['inspections', 'fields'], queryFn: () => api<Field[]>('GET', '/api/inspections/fields') });
  const config = useQuery({ queryKey: ['inspections', 'config'], queryFn: () => api<{ unit: 'F' | 'C'; maxPhotos: number; perDay: number; today: string }>('GET', '/api/inspections/config') });
  const today = config.data?.today;
  // The day is the company's, given by the server, not the browser's.
  const plan = useQuery({
    queryKey: ['inspections', 'plan', today],
    queryFn: () => api<PlanDay[]>('GET', `/api/inspections/plan?from=${today}&to=${today}`),
    enabled: Boolean(today),
  });
  const [chosen, setChosen] = useState('');
  const [floor, setFloor] = useState('');
  const everyActive = (closets.data ?? []).filter((closet) => closet.active);
  const floors = [...new Set(everyActive.map((entry) => entry.floor).filter(Boolean))].sort();
  const active = floor ? everyActive.filter((entry) => entry.floor === floor) : everyActive;
  const planned = plan.data?.[0];
  const proposed = planned?.proposals.find((entry) => !floor || entry.floor === floor)?.id;
  const closet = active.find((entry) => entry.id === (chosen || proposed)) ?? active[0];

  return (
    <Page title={t('inspections.title')}>
      <Tabs permissions={permissions} current="/inspections" />
      <Problem error={closets.error ?? fields.error ?? config.error} />
      {!canRun && <Notice tone="info">{t('inspections.readOnly')}</Notice>}
      {canRun && closets.data && !closet && (
        <EmptyState
          text={t('inspections.noClosets')}
          action={permissions.includes('inspections.manage') ? <Link to="/inspections/closets" className="inline-block rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white no-underline">{t('inspections.step.cta')}</Link> : undefined}
          note={permissions.includes('inspections.manage') ? undefined : t('inspections.askAdmin')}
        />
      )}
      {canRun && closet && fields.data && config.data && (
        <>
          {planned && (
            <p className="text-sm opacity-80">
              {planned.done.length > 0 ? t('inspections.doneToday', { codes: planned.done.map((entry) => entry.code).join(', ') }) : t('inspections.nothingToday')}
              {planned.proposals.length > 0 && ` · ${t('inspections.nextUp', { codes: planned.proposals.map((entry) => entry.code).join(', ') })}`}
            </p>
          )}
          {floors.length > 1 && (
            <Select label={t('inspections.floor')} value={floor} onChange={(event) => { setFloor(event.target.value); setChosen(''); }}>
              <option value="">{t('inspections.any')}</option>
              {floors.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
            </Select>
          )}
          <Select label={t('inspections.closet')} value={closet.id} onChange={(event) => setChosen(event.target.value)}>
            {active.map((entry) => <option key={entry.id} value={entry.id}>{entry.code}{entry.location ? ` · ${entry.location}` : ''}</option>)}
          </Select>
          <p className="text-sm opacity-70">{[closet.location, closet.floor && t('inspections.floorOf', { floor: closet.floor })].filter(Boolean).join(' · ')} <span lang={i18n.language} /></p>
          {/* A new key per closet, so that each starts from its own draft. */}
          <Runner key={closet.id} closet={closet} fields={fields.data} unit={config.data.unit} maxPhotos={config.data.maxPhotos} suggested={closet.id === proposed} />
        </>
      )}
    </Page>
  );
}
