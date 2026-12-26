import { api, Badge, Button, Confirm, Field, Icon, Notice, Page, Pill, TextArea, useSettled } from '@platform/ui';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { hasHead, joinDocument, splitDocument } from '../document.js';
import { DEFAULT_TEMPLATES } from '../defaults.js';
import { type IncidentType, isLive, SPECS, type Template, TYPES, variablesOf } from '../model.js';
import { Frame, KIND_ICON, Problem, Tabs } from './common.js';
import { VariableButtons, VisualEditor } from './visual.js';

/** `initial` is the template being changed; without one, a new template starts from `start`, the default of its kind. */
function Editor({ type, initial, start, onDone }: { type: IncidentType; initial: Template | null; start: Template | undefined; onDone: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const from = initial ?? start;
  const [form, setForm] = useState({ name: initial?.name ?? '', type, subject: from?.subject ?? '', html: from?.html ?? '' });
  // The visual editor works on what is inside <body>; the page around it is kept as it was.
  const [mode, setMode] = useState<'visual' | 'html'>('visual');
  const [parts, setParts] = useState(() => splitDocument(form.html));
  const [visualKey, setVisualKey] = useState(0);
  const code = useRef<HTMLDivElement>(null);
  const switchTo = (next: 'visual' | 'html') => {
    if (next === 'visual') { setParts(splitDocument(form.html)); setVisualKey((key) => key + 1); }
    setMode(next);
  };
  const save = useMutation({
    mutationFn: () => (initial ? api('PUT', `/api/notifications/templates/${initial.id}`, form) : api('POST', '/api/notifications/templates', form)),
    onSuccess: () => { void queries.invalidateQueries({ queryKey: ['notifications', 'templates'] }); onDone(); },
  });
  const samples = Object.fromEntries(SPECS[type].map((spec) => [spec.key, t(`notifications.example.${spec.key}`)]));
  // How it announces something new is seen too: it is the email people receive most.
  const [news, setNews] = useState(false);
  const draft = useSettled({ type, fields: samples, draft: { subject: form.subject, html: form.html }, ...(news && { news: t(`notifications.exampleNews.${type}`), status: type === 'outage' ? 'resolved' : 'completed' }) });
  const preview = useQuery({
    queryKey: ['notifications', 'preview', JSON.stringify(draft)], placeholderData: keepPreviousData,
    queryFn: () => api<{ subject: string; html: string }>('POST', '/api/notifications/incidents/preview', draft),
  });
  const ours = DEFAULT_TEMPLATES[type];
  const useOurs = () => {
    setForm((current) => ({ ...current, subject: ours.subject, html: ours.html }));
    setParts(splitDocument(ours.html));
    setVisualKey((key) => key + 1);
  };
  // Where the cursor is, not after the end of the page.
  const insert = (token: string) => {
    const area = code.current?.querySelector('textarea');
    const [at, to] = area ? [area.selectionStart, area.selectionEnd] : [form.html.length, form.html.length];
    setForm((current) => ({ ...current, html: current.html.slice(0, at) + token + current.html.slice(to) }));
    requestAnimationFrame(() => { area?.focus(); area?.setSelectionRange(at + token.length, at + token.length); });
  };
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
      <form className="min-w-0 space-y-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <h2 className="flex items-center gap-3 text-base font-semibold"><Icon name={KIND_ICON[type]} className="h-6 w-6" />{initial ? initial.name : t('notifications.newOf', { kind: t(`notifications.types.${type}`) })}</h2>
        <Field label={t('notifications.templateName')} required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <Field label={t('notifications.subjectLine')} required maxLength={300} value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} />
        <div className="flex gap-2" role="group" aria-label={t('notifications.editorMode')}>
          <Pill pressed={mode === 'visual'} onClick={() => switchTo('visual')}>{t('notifications.visual')}</Pill>
          <Pill pressed={mode === 'html'} onClick={() => switchTo('html')}>HTML</Pill>
        </div>
        {mode === 'visual' ? (
          <>
            {hasHead(form.html) && <Notice tone="info">{t('notifications.pageKept')}</Notice>}
            <VisualEditor key={visualKey} html={parts.inside} variables={variablesOf(type)} onChange={(inside) => setForm((current) => ({ ...current, html: joinDocument(parts, inside) }))} />
          </>
        ) : (
          <div ref={code} className="space-y-3">
            <TextArea label={t('notifications.body')} rows={18} required className="w-full rounded-md border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" value={form.html} onChange={(event) => setForm({ ...form, html: event.target.value })} />
            <VariableButtons variables={variablesOf(type)} onInsert={insert} />
          </div>
        )}
        <Problem error={save.error} />
        {form.html !== ours.html && (
          <div className="space-y-2">
            <p className="text-sm opacity-80">{t('notifications.useDesignHelp')}</p>
            <Button variant="secondary" onClick={useOurs}>{t('notifications.useDesign')}</Button>
          </div>
        )}
        <div className="flex gap-2">
          <Button type="submit" busy={save.isPending}>{t('notifications.save')}</Button>
          <Button variant="secondary" onClick={onDone}>{t('notifications.cancel')}</Button>
        </div>
      </form>
      <section aria-label={t('notifications.preview')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 xl:sticky xl:top-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold">{t('notifications.previewSample')}</h2>
        {isLive(type) && (
          <div className="flex gap-2" role="group" aria-label={t('notifications.whichEmail')}>
            <Pill pressed={!news} onClick={() => setNews(false)}>{t('notifications.emailKind.initial')}</Pill>
            <Pill pressed={news} onClick={() => setNews(true)}>{t('notifications.emailKind.update')}</Pill>
          </div>
        )}
        <Problem error={preview.error} />
        {preview.data && <><p className="text-sm break-words"><span className="opacity-80">{t('notifications.subjectLine')}:</span> <strong>{preview.data.subject}</strong></p><Frame html={preview.data.html} title={t('notifications.preview')} /></>}
      </section>
    </div>
  );
}

export function TemplatesPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [editing, setEditing] = useState<{ type: IncidentType; initial: Template | null } | null>(null);
  const list = useQuery({ queryKey: ['notifications', 'templates'], queryFn: () => api<Template[]>('GET', '/api/notifications/templates') });
  const refresh = () => void queries.invalidateQueries({ queryKey: ['notifications', 'templates'] });
  // The plain starting templates are created here, on purpose, never by merely reading the list.
  const seed = useMutation({ mutationFn: () => api('POST', '/api/notifications/templates/defaults'), onSuccess: refresh });
  const incomplete = list.data !== undefined && TYPES.some((type) => !list.data.some((entry) => entry.type === type));
  useEffect(() => {
    if (incomplete && !seed.isPending && !seed.isError) seed.mutate();
  }, [incomplete]);
  const act = useMutation({ mutationFn: (request: { method: 'POST' | 'DELETE'; path: string }) => api(request.method, `/api/notifications/templates/${request.path}`), onSuccess: refresh });
  return (
    <Page wide title={t('notifications.title')}>
      <Tabs permissions={permissions} current="/notifications/templates" />
      <Problem error={list.error ?? seed.error ?? act.error} />
      {editing ? <Editor type={editing.type} initial={editing.initial} start={list.data?.find((entry) => entry.type === editing.type && entry.isDefault)} onDone={() => setEditing(null)} /> : (
        <>
          <p className="text-sm opacity-80">{t('notifications.templatesHelp')}</p>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {TYPES.map((type) => (
              <section key={type} aria-label={t(`notifications.types.${type}`)} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center gap-3">
                  <Icon name={KIND_ICON[type]} className="h-7 w-7" />
                  <h2 className="flex-1 text-base font-semibold">{t(`notifications.types.${type}`)}</h2>
                  <Button variant="secondary" disabled={!list.data || incomplete} onClick={() => setEditing({ type, initial: null })}>{t('notifications.newTemplate')}</Button>
                </div>
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {list.data?.filter((entry) => entry.type === type).map((entry) => (
                    <li key={entry.id} className="space-y-2 py-3">
                      <p className="flex flex-wrap items-center gap-2"><strong className="break-words">{entry.name}</strong>{entry.isDefault && <Badge tone="ok">{t('notifications.isDefault')}</Badge>}</p>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" onClick={() => setEditing({ type, initial: entry })}>{t('notifications.edit')}</Button>
                        {!entry.isDefault && <Button variant="secondary" busy={act.isPending} onClick={() => act.mutate({ method: 'POST', path: `${entry.id}/default` })}>{t('notifications.makeDefault')}</Button>}
                        {!entry.isDefault && <Confirm trigger={t('notifications.remove')} title={t('notifications.confirmRemove', { name: entry.name })} confirm={t('notifications.remove')} cancel={t('notifications.cancel')} onConfirm={() => act.mutate({ method: 'DELETE', path: entry.id })} />}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </Page>
  );
}
