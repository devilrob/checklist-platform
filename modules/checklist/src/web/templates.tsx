import { api, Button, Card, Field, Notice, Page, Select } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Row, Template, TemplateInput, VersionSummary } from '../model.js';
import { Problem, Tabs, when } from './common.js';

type Draft = Omit<TemplateInput, 'rows'> & { rows: (Omit<Row, 'id'> & { id?: string })[] };

const blank = (): Draft => ({ name: '', days: [1, 2, 3, 4, 5], dueTime: null, graceMinutes: 60, active: true, rows: [{ label: '', minutes: 5, link: '', kind: 'manual', required: false }] });
const fromTemplate = (template: Template): Draft => ({
  name: template.name, days: template.days, dueTime: template.dueTime, graceMinutes: template.graceMinutes, active: template.active, rows: template.rows,
});

function Versions({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const versions = useQuery({ queryKey: ['checklist', 'versions', id], queryFn: () => api<VersionSummary[]>('GET', `/api/checklist/templates/${id}/versions`) });
  if (!versions.data?.length) return null;
  return (
    <Card title={t('checklist.versions')}>
      <ul className="space-y-1 text-sm">
        {versions.data.map((row) => <li key={row.version}>{t('checklist.versionLine', { version: row.version, rows: row.rows, who: row.savedBy, date: when(row.savedAt, i18n.language) })}</li>)}
      </ul>
    </Card>
  );
}

function Editor({ initial, id, sources, saved, onSaved, onEdited }: { initial: Draft; id: string | null; sources: string[]; saved: boolean; onSaved: (template: Template) => void; onEdited: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState<Draft>(initial);
  const save = useMutation({
    mutationFn: () => (id ? api<Template>('PUT', `/api/checklist/templates/${id}`, form) : api<Template>('POST', '/api/checklist/templates', form)),
    onSuccess: (template) => {
      // The server gives new rows their ids; keeping them stops a second save from adding the same row again.
      setForm((current) => ({ ...current, rows: template.rows.map((row) => ({ ...row })) }));
      void queries.invalidateQueries({ queryKey: ['checklist'] });
      onSaved(template);
    },
  });
  const change = (changes: Partial<Draft>) => {
    onEdited();
    setForm((current) => ({ ...current, ...changes }));
  };
  const setRow = (index: number, changes: Partial<Draft['rows'][number]>) => change({ rows: form.rows.map((row, at) => (at === index ? { ...row, ...changes } : row)) });
  const move = (index: number, by: number) => {
    const rows = [...form.rows];
    const [row] = rows.splice(index, 1);
    rows.splice(index + by, 0, row!);
    change({ rows });
  };

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Card>
        <Field label={t('checklist.name')} value={form.name} maxLength={120} required onChange={(event) => change({ name: event.target.value })} />
        <fieldset className="space-y-1">
          <legend className="text-sm font-medium">{t('checklist.days')}</legend>
          <div className="flex flex-wrap gap-3">
            {(t('checklist.weekdays', { returnObjects: true }) as string[]).map((name, day) => (
              <label key={name} className="flex items-center gap-1 text-sm">
                <input type="checkbox" checked={form.days.includes(day)} onChange={(event) => change({ days: event.target.checked ? [...form.days, day].sort() : form.days.filter((entry) => entry !== day) })} />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('checklist.dueTime')} hint={t('checklist.dueTimeHint')} type="time" value={form.dueTime ?? ''} onChange={(event) => change({ dueTime: event.target.value || null })} />
          <Field label={t('checklist.grace')} type="number" min={0} max={720} value={form.graceMinutes} onChange={(event) => change({ graceMinutes: Number(event.target.value) })} />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(event) => change({ active: event.target.checked })} />{t('checklist.active')}</label>
        <p className="text-xs opacity-80">{t('checklist.timeZoneHint')}</p>
      </Card>

      <Card title={t('checklist.rows')}>
        <p className="text-xs opacity-80">{t('checklist.versionNote')}</p>
        <ol className="space-y-3">
          {form.rows.map((row, index) => (
            <li key={row.id ?? `new-${index}`} className="space-y-2 rounded-md border border-slate-200 p-3 dark:border-slate-800">
              <Field label={t('checklist.label')} value={row.label} maxLength={200} required onChange={(event) => setRow(index, { label: event.target.value })} />
              <div className="grid gap-3 sm:grid-cols-3">
                <Select label={t('checklist.kind')} value={row.kind === 'source' ? row.source : ''} onChange={(event) => setRow(index, event.target.value ? { kind: 'source', source: event.target.value } : { kind: 'manual', source: undefined })}>
                  <option value="">{t('checklist.manual')}</option>
                  {sources.map((source) => <option key={source} value={source}>{t(`checklist.source.${source}`, { defaultValue: source })}</option>)}
                </Select>
                <Field label={t('checklist.minutesLabel')} type="number" min={0} max={600} value={row.minutes} onChange={(event) => setRow(index, { minutes: Number(event.target.value) })} />
                <Field label={t('checklist.link')} type="url" value={row.link} onChange={(event) => setRow(index, { link: event.target.value })} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={row.required} onChange={(event) => setRow(index, { required: event.target.checked })} />{t('checklist.requiredRow')}</label>
                <Button variant="secondary" disabled={index === 0} onClick={() => move(index, -1)}>{t('checklist.up')}</Button>
                <Button variant="secondary" disabled={index === form.rows.length - 1} onClick={() => move(index, 1)}>{t('checklist.down')}</Button>
                <Button variant="secondary" disabled={form.rows.length === 1} onClick={() => change({ rows: form.rows.filter((_, at) => at !== index) })}>{t('checklist.remove')}</Button>
              </div>
            </li>
          ))}
        </ol>
        <Button variant="secondary" onClick={() => change({ rows: [...form.rows, { label: '', minutes: 5, link: '', kind: 'manual', required: false }] })}>{t('checklist.addRow')}</Button>
      </Card>

      <Problem error={save.error} />
      {saved && <Notice tone="success">{t('checklist.saved')}</Notice>}
      <Button type="submit" disabled={save.isPending}>{t('checklist.save')}</Button>
    </form>
  );
}

export function TemplatesPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const templates = useQuery({ queryKey: ['checklist', 'templates'], queryFn: () => api<Template[]>('GET', '/api/checklist/templates') });
  const sources = useQuery({ queryKey: ['checklist', 'sources'], queryFn: () => api<{ id: string }[]>('GET', '/api/checklist/sources') });
  const [chosen, setChosen] = useState<string>('');
  const [saved, setSaved] = useState(false);
  const list = templates.data ?? [];
  const current = chosen === 'new' ? null : list.find((template) => template.id === chosen) ?? list[0] ?? null;
  const creating = chosen === 'new' || (templates.data !== undefined && list.length === 0);

  return (
    <Page title={t('checklist.title')}>
      <Tabs permissions={permissions} current="/checklist/templates" />
      <Problem error={templates.error} />
      {templates.data && (
        <div className="flex flex-wrap items-end gap-3">
          {list.length > 0 && (
            <div className="min-w-60 grow">
              <Select label={t('checklist.template')} value={creating ? 'new' : current?.id ?? ''} onChange={(event) => { setSaved(false); setChosen(event.target.value); }}>
                {list.map((template) => <option key={template.id} value={template.id}>{template.name}{template.active ? '' : ' (off)'}</option>)}
                <option value="new">{t('checklist.newTemplate')}</option>
              </Select>
            </div>
          )}
        </div>
      )}
      {templates.data && sources.data && (creating
        ? <Editor key="new" initial={blank()} id={null} sources={sources.data.map((source) => source.id)} saved={saved} onEdited={() => setSaved(false)} onSaved={(template) => { setSaved(true); setChosen(template.id); }} />
        : current && (
          <>
            <Editor key={current.id} initial={fromTemplate(current)} id={current.id} sources={sources.data.map((source) => source.id)} saved={saved} onEdited={() => setSaved(false)} onSaved={() => setSaved(true)} />
            <Versions id={current.id} />
          </>
        ))}
    </Page>
  );
}
