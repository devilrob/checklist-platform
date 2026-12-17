import { api, Button, Card, Confirm, Field, Notice, Page, Select, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { hasHead, joinDocument, splitDocument } from '../document.js';
import { type IncidentType, type Template, TYPES, variablesOf } from '../model.js';
import { Frame, Problem, Tabs } from './common.js';
import { VisualEditor } from './visual.js';

const blank = (type: IncidentType = 'outage') => ({ name: '', type, subject: '', html: '' });

function Editor({ initial, onDone }: { initial: Template | null; onDone: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState(initial ? { name: initial.name, type: initial.type, subject: initial.subject, html: initial.html } : blank());
  const [shown, setShown] = useState('');
  // The visual editor works on what is inside <body>; the page around it is kept as it was.
  const [mode, setMode] = useState<'visual' | 'html'>('visual');
  const [parts, setParts] = useState(() => splitDocument(initial?.html ?? ''));
  const [visualKey, setVisualKey] = useState(0);
  const switchTo = (next: 'visual' | 'html') => {
    if (next === 'visual') { setParts(splitDocument(form.html)); setVisualKey((key) => key + 1); }
    setMode(next);
  };
  const save = useMutation({
    mutationFn: () => (initial ? api('PUT', `/api/notifications/templates/${initial.id}`, form) : api('POST', '/api/notifications/templates', form)),
    onSuccess: () => { void queries.invalidateQueries({ queryKey: ['notifications', 'templates'] }); onDone(); },
  });
  const preview = useMutation({
    mutationFn: () => api<{ html: string }>('POST', '/api/notifications/incidents/preview', { type: form.type, fields: {}, templateId: initial?.id, draft: { subject: form.subject, html: form.html } }),
    onSuccess: (result) => setShown(result.html),
  });
  const insert = (name: string) => setForm((current) => ({ ...current, html: `${current.html}{{${name}}}` }));
  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Field label={t('notifications.templateName')} required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
      <Select label={t('notifications.kind')} disabled={Boolean(initial)} value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as IncidentType })}>
        {TYPES.map((type) => <option key={type} value={type}>{t(`notifications.types.${type}`)}</option>)}
      </Select>
      <Field label={t('notifications.subjectLine')} required value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} />
      <div className="flex gap-2" role="group" aria-label={t('notifications.editorMode')}>
        <Button variant={mode === 'visual' ? 'primary' : 'secondary'} onClick={() => switchTo('visual')}>{t('notifications.visual')}</Button>
        <Button variant={mode === 'html' ? 'primary' : 'secondary'} onClick={() => switchTo('html')}>HTML</Button>
      </div>
      {mode === 'visual' ? (
        <>
          {hasHead(form.html) && <Notice tone="info">{t('notifications.pageKept')}</Notice>}
          <VisualEditor key={visualKey} html={parts.inside} variables={variablesOf(form.type)} onChange={(inside) => setForm((current) => ({ ...current, html: joinDocument(parts, inside) }))} />
        </>
      ) : (
        <>
          <TextArea label={t('notifications.body')} rows={12} required className="font-mono" value={form.html} onChange={(event) => setForm({ ...form, html: event.target.value })} />
          <div>
            <p className="text-sm font-medium">{t('notifications.variables')}</p>
            <p className="flex flex-wrap gap-2 pt-1">
              {variablesOf(form.type).map((name) => <Button key={name} variant="secondary" onClick={() => insert(name)}>{`{{${name}}}`}</Button>)}
            </p>
          </div>
        </>
      )}
      <Problem error={save.error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>{t('notifications.save')}</Button>
        {initial && <Button variant="secondary" onClick={() => preview.mutate()}>{t('notifications.preview')}</Button>}
        <Button variant="secondary" onClick={onDone}>{t('notifications.cancel')}</Button>
      </div>
      {shown && <Frame html={shown} title={t('notifications.preview')} />}
    </form>
  );
}

export function TemplatesPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [editing, setEditing] = useState<Template | 'new' | null>(null);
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
    <Page title={t('notifications.title')}>
      <Tabs permissions={permissions} current="/notifications/templates" />
      <Notice tone="info">{t('notifications.templatesHelp')}</Notice>
      <Problem error={list.error ?? act.error} />
      {editing ? <Editor key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} /> : (
        <>
          <Button onClick={() => setEditing('new')}>{t('notifications.newTemplate')}</Button>
          {TYPES.map((type) => (
            <Card key={type} title={t(`notifications.types.${type}`)}>
              <ul className="space-y-2">
                {list.data?.filter((entry) => entry.type === type).map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{entry.name}</span>{entry.isDefault && <span className="text-sm opacity-70">{t('notifications.isDefault')}</span>}
                    <Button variant="secondary" onClick={() => setEditing(entry)}>{t('notifications.edit')}</Button>
                    <Button variant="secondary" onClick={() => act.mutate({ method: 'POST', path: `${entry.id}/duplicate` })}>{t('notifications.duplicate')}</Button>
                    {!entry.isDefault && <Button variant="secondary" onClick={() => act.mutate({ method: 'POST', path: `${entry.id}/default` })}>{t('notifications.makeDefault')}</Button>}
                    {!entry.isDefault && <Confirm trigger={t('notifications.remove')} title={t('notifications.confirmRemove', { name: entry.name })} confirm={t('notifications.remove')} cancel={t('notifications.cancel')} onConfirm={() => act.mutate({ method: 'DELETE', path: entry.id })} />}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </>
      )}
    </Page>
  );
}
