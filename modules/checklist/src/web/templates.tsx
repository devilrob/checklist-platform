import { api, Badge, Button, Card, Confirm, EmptyState, Field, Icon, Notice, Page, Pill, Select, Table, Split } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Row, Template, TemplateInput, VersionSummary } from '../model.js';
import { EVERY_DAY, Problem, sameDays, scheduleText, Tabs, when, WORKING_DAYS } from './common.js';

type Draft = Omit<TemplateInput, 'rows'> & { rows: (Omit<Row, 'id'> & { id?: string })[] };
type When = 'every' | 'working' | 'chosen' | 'needed';
const DAYS: Record<Exclude<When, 'chosen'>, number[]> = { every: EVERY_DAY, working: WORKING_DAYS, needed: [] };

const blankRow = (): Draft['rows'][number] => ({ label: '', minutes: 5, link: '', kind: 'manual', required: false });
const blank = (): Draft => ({ name: '', days: WORKING_DAYS, dueTime: null, graceMinutes: 60, active: true, rows: [blankRow()] });
const fromTemplate = (template: Template): Draft => ({
  name: template.name, days: template.days, dueTime: template.dueTime, graceMinutes: template.graceMinutes, active: template.active, rows: template.rows,
});
const whenOf = (days: number[]): When => (Object.keys(DAYS) as (keyof typeof DAYS)[]).find((key) => sameDays(days, DAYS[key])) ?? 'chosen';

function Versions({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const versions = useQuery({ queryKey: ['checklist', 'versions', id], queryFn: () => api<VersionSummary[]>('GET', `/api/checklist/templates/${id}/versions`) });
  if (!versions.data?.length) return null;
  return (
    <details className="px-1 text-sm">
      <summary className="cursor-pointer font-medium">{t('checklist.versions')}</summary>
      <ul className="space-y-1 pt-2">
        {versions.data.map((row) => <li key={row.version}>{t('checklist.versionLine', { version: row.version, rows: row.rows, who: row.savedBy, date: when(row.savedAt, i18n.language) })}</li>)}
      </ul>
    </details>
  );
}

/** Where a link goes, in short: the whole address is in its field. */
const siteOf = (link: string) => (URL.canParse(link) && new URL(link).host) || link;

function Editor({ initial, id, sources, onSaved, onClose }: { initial: Draft; id: string | null; sources: string[]; onSaved: (template: Template) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState<Draft>(initial);
  const [changed, setChanged] = useState(false);
  const [choice, setChoice] = useState<When>(() => whenOf(initial.days));
  // Points not saved yet have no id of their own, so a new one between two others is reached by its place.
  const [added, setAdded] = useState<{ at: number } | null>(null);
  const points = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (added) points.current?.children[added.at]?.querySelector('input')?.focus();
  }, [added]);
  const save = useMutation({
    mutationFn: () => (id ? api<Template>('PUT', `/api/checklist/templates/${id}`, form) : api<Template>('POST', '/api/checklist/templates', form)),
    onSuccess: (template) => {
      // The server gives new rows their ids; keeping them stops a second save from adding the same row again.
      setForm((current) => ({ ...current, rows: template.rows.map((row) => ({ ...row })) }));
      setChanged(false);
      queries.setQueryData<Template[]>(['checklist', 'templates'], (list = []) => (list.some((entry) => entry.id === template.id) ? list.map((entry) => (entry.id === template.id ? template : entry)) : [...list, template]));
      void queries.invalidateQueries({ queryKey: ['checklist'] });
      onSaved(template);
    },
  });
  const change = (changes: Partial<Draft>) => {
    save.reset();
    setChanged(true);
    setForm((current) => ({ ...current, ...changes }));
  };
  const setRow = (index: number, changes: Partial<Draft['rows'][number]>) => change({ rows: form.rows.map((row, at) => (at === index ? { ...row, ...changes } : row)) });
  const move = (index: number, by: number) => {
    const rows = [...form.rows];
    const [row] = rows.splice(index, 1);
    rows.splice(index + by, 0, row!);
    change({ rows });
  };
  const add = (index: number) => {
    setAdded({ at: index });
    change({ rows: [...form.rows.slice(0, index), blankRow(), ...form.rows.slice(index)] });
  };
  const small = 'rounded-md border border-slate-300 px-2.5 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800';

  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Button variant="secondary" onClick={() => { if (!changed || window.confirm(t('checklist.leave'))) onClose(); }}>{t('checklist.backToTemplates')}</Button>
      <Split name="checklist.templates">
        <section aria-label={t('checklist.rows')} className="min-w-0 rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <header className="border-b border-slate-200 p-4 dark:border-slate-800">
            <h2 className="text-base font-semibold">{t('checklist.rows')}</h2>
            <p className="text-sm opacity-80">{t('checklist.rowsHelp')}</p>
          </header>
          <ol ref={points} className="divide-y divide-slate-200 dark:divide-slate-800">
            {form.rows.map((row, index) => {
              const name = row.label || String(index + 1);
              return (
                <li key={row.id ?? `new-${index}`} className="flex gap-3 p-4">
                  <span aria-hidden="true" className="mt-6 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-bold dark:bg-slate-800">{index + 1}</span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_13rem]">
                      <Field
                        label={t('checklist.label')} placeholder={t('checklist.labelHint')} value={row.label} maxLength={200} required
                        onChange={(event) => setRow(index, { label: event.target.value })}
                        // Enter goes on to the next point: a list is written without leaving the keyboard.
                        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); if (row.label.trim() && form.rows.length < 80) add(index + 1); } }}
                      />
                      <Select label={t('checklist.kind')} value={row.kind === 'source' ? row.source : ''} onChange={(event) => setRow(index, event.target.value ? { kind: 'source', source: event.target.value } : { kind: 'manual', source: undefined })}>
                        <option value="">{t('checklist.manual')}</option>
                        {sources.map((source) => <option key={source} value={source}>{t('checklist.fromSource', { name: t(`checklist.source.${source}`, { defaultValue: source }) })}</option>)}
                      </Select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="mr-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={row.required} onChange={(event) => setRow(index, { required: event.target.checked })} />{t('checklist.required')}</label>
                      <button type="button" className={small} aria-label={t('checklist.up', { name })} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
                      <button type="button" className={small} aria-label={t('checklist.down', { name })} disabled={index === form.rows.length - 1} onClick={() => move(index, 1)}>↓</button>
                      <button type="button" className={small} aria-label={t('checklist.removeRow', { name })} disabled={form.rows.length === 1} onClick={() => change({ rows: form.rows.filter((_, at) => at !== index) })}>{t('checklist.remove')}</button>
                    </div>
                    <details className="text-sm">
                      <summary className="cursor-pointer">{t('checklist.rowMore', { minutes: row.minutes })}{row.link && ` · ${siteOf(row.link)}`}</summary>
                      <div className="grid gap-3 pt-2 md:grid-cols-[8rem_minmax(0,1fr)]">
                        <Field label={t('checklist.minutesLabel')} type="number" min={0} max={600} value={row.minutes} onChange={(event) => setRow(index, { minutes: Number(event.target.value) })} />
                        <Field label={t('checklist.link')} type="url" value={row.link} onChange={(event) => setRow(index, { link: event.target.value })} />
                      </div>
                    </details>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="border-t border-slate-200 p-4 dark:border-slate-800"><Button variant="secondary" disabled={form.rows.length >= 80} onClick={() => add(form.rows.length)}>{t('checklist.addRow')}</Button></div>
        </section>

        <div className="space-y-3 xl:sticky xl:top-4">
          <Card>
            <Field label={t('checklist.name')} placeholder={t('checklist.nameHint')} value={form.name} maxLength={120} required onChange={(event) => change({ name: event.target.value })} />
            <div role="group" aria-labelledby="checklist-when" className="space-y-2">
              <p id="checklist-when" className="text-sm font-medium">{t('checklist.when.title')}</p>
              <div className="flex flex-wrap gap-2">
                {(['every', 'working', 'chosen', 'needed'] as const).map((key) => (
                  <Pill key={key} pressed={choice === key} onClick={() => { setChoice(key); if (key !== 'chosen') change({ days: DAYS[key], ...(key === 'needed' && { dueTime: null }) }); }}>{t(`checklist.when.${key}`)}</Pill>
                ))}
              </div>
              {choice === 'chosen' && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {(t('checklist.weekdays', { returnObjects: true }) as string[]).map((name, day) => (
                    <label key={name} className="flex items-center gap-1 text-sm">
                      <input type="checkbox" checked={form.days.includes(day)} onChange={(event) => change({ days: event.target.checked ? [...form.days, day].sort() : form.days.filter((entry) => entry !== day) })} />
                      {name}
                    </label>
                  ))}
                </div>
              )}
              {choice === 'needed' && <p className="text-sm opacity-80">{t('checklist.when.neededHelp')}</p>}
            </div>
            {choice !== 'needed' && <Field label={t('checklist.dueTime')} hint={`${t('checklist.dueTimeHint')} ${t('checklist.timeZoneHint')}`} type="time" value={form.dueTime ?? ''} onChange={(event) => change({ dueTime: event.target.value || null })} />}
            {choice !== 'needed' && form.dueTime && <Field label={t('checklist.grace')} type="number" min={0} max={720} value={form.graceMinutes} onChange={(event) => change({ graceMinutes: Number(event.target.value) })} />}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(event) => change({ active: event.target.checked })} />{t('checklist.active')}</label>
            <Problem error={save.error} />
            {save.isSuccess && <Notice tone="success">{t('checklist.saved')}</Notice>}
            <Button type="submit" busy={save.isPending}>{t('checklist.save')}</Button>
            <p className="text-xs opacity-80">{t('checklist.versionNote')}</p>
          </Card>
          {id && <Versions id={id} />}
        </div>
      </Split>
    </form>
  );
}

export function TemplatesPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const open = (useSearch({ strict: false }) as { open?: string }).open ?? '';
  const templates = useQuery({ queryKey: ['checklist', 'templates'], queryFn: () => api<Template[]>('GET', '/api/checklist/templates') });
  const sources = useQuery({ queryKey: ['checklist', 'sources'], queryFn: () => api<{ id: string }[]>('GET', '/api/checklist/sources') });
  // The one just made keeps its editor, so that what is being written is not redrawn under the person.
  const [made, setMade] = useState('');
  const show = (id: string) => void navigate({ to: '/checklist/templates', search: (id ? { open: id } : {}) as never });
  const start = (id: string) => { setMade(''); show(id); };
  const remove = useMutation({ mutationFn: (id: string) => api('DELETE', `/api/checklist/templates/${id}`), onSuccess: () => queries.invalidateQueries({ queryKey: ['checklist'] }) });
  const list = templates.data ?? [];
  const current = list.find((template) => template.id === open);
  const editing = open === 'new' || Boolean(current);

  return (
    <Page wide title={t('checklist.title')} actions={!editing && list.length > 0 && <Button onClick={() => start('new')}>{t('checklist.newTemplate')}</Button>}>
      <Tabs permissions={permissions} current="/checklist/templates" />
      <Problem error={templates.error ?? sources.error ?? remove.error} />
      {templates.data && sources.data && editing && (
        <Editor
          key={made === open ? 'new' : open} initial={current ? fromTemplate(current) : blank()} id={current?.id ?? null} sources={sources.data.map((source) => source.id)}
          onClose={() => start('')} onSaved={(template) => { if (open === 'new') { setMade(template.id); show(template.id); } }}
        />
      )}
      {templates.data && !editing && list.length === 0 && <EmptyState text={t('checklist.noTemplates')} action={<Button onClick={() => start('new')}>{t('checklist.step.cta')}</Button>} />}
      {!editing && list.length > 0 && (
        <section aria-label={t('checklist.templates')} className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <Table headings={[t('checklist.name'), t('checklist.when.title'), t('checklist.rows'), t('checklist.steps.state'), '']}>
            {list.map((template) => (
              <tr key={template.id}>
                <td><span className="flex items-center gap-3"><Icon name="operations" className="h-6 w-6" /><button type="button" className="text-left font-semibold text-blue-700 underline dark:text-blue-300" onClick={() => start(template.id)}>{template.name}</button></span></td>
                <td>{scheduleText(t, template)}</td>
                <td>{template.rows.length}</td>
                <td><Badge tone={template.active ? 'ok' : 'neutral'}>{t(template.active ? 'checklist.on' : 'checklist.off')}</Badge></td>
                <td className="text-right"><Confirm trigger={t('checklist.deleteTemplate')} title={t('checklist.confirmDeleteTemplate', { name: template.name })} confirm={t('checklist.deleteTemplate')} cancel={t('checklist.cancel')} busy={remove.isPending} onConfirm={() => remove.mutate(template.id)} /></td>
              </tr>
            ))}
          </Table>
        </section>
      )}
    </Page>
  );
}
