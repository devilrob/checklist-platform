import { api, Badge, Button, Card, EmptyState, Field as Input, Page, Select, Table, Split } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Field, FieldInput, ReadingKind } from '../model.js';
import { Chip, Problem, Tabs } from './common.js';

type Draft = Omit<FieldInput, 'values'> & { values: (FieldInput['values'][number] & { key: string })[] };

/** Good first, then bad, then in between: two answers that start with the same colour say nothing. */
const COLORS = ['#00B050', '#C00000', '#FFC000'];
const blankValue = (used: string[] = []) => ({ key: crypto.randomUUID(), label: '', color: COLORS.find((color) => !used.includes(color)) ?? '#808080', min: null, max: null, active: true });
const blank = (): Draft => ({ name: '', reading: null, required: false, active: true, values: [blankValue()] });
const toDraft = (field: Field): Draft => ({ name: field.name, reading: field.reading, required: field.required, active: field.active, values: field.values.map((entry) => ({ ...entry, key: entry.id })) });
const number = (text: string) => (text.trim() === '' ? null : Number(text));

function Editor({ initial, id, onClose }: { initial: Draft; id: string | null; onClose: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState(initial);
  const [changed, setChanged] = useState(false);
  const save = useMutation({
    mutationFn: () => {
      const body = { ...form, values: form.values.map((entry) => ({ id: entry.id, label: entry.label, color: entry.color, min: entry.min, max: entry.max, active: entry.active })) };
      return id ? api('PUT', `/api/inspections/fields/${id}`, body) : api('POST', '/api/inspections/fields', body);
    },
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: ['inspections'] });
      onClose();
    },
  });
  const change = (changes: Partial<Draft>) => {
    setChanged(true);
    setForm((current) => ({ ...current, ...changes }));
  };
  const setValue = (index: number, changes: Partial<Draft['values'][number]>) => change({ values: form.values.map((entry, at) => (at === index ? { ...entry, ...changes } : entry)) });
  const move = (index: number, by: number) => {
    const values = [...form.values];
    const [entry] = values.splice(index, 1);
    values.splice(index + by, 0, entry!);
    change({ values });
  };
  // A new answer is written at once, without leaving the keyboard.
  const list = useRef<HTMLOListElement>(null);
  const [added, setAdded] = useState<{ at: number } | null>(null);
  useEffect(() => { if (added) list.current?.children[added.at]?.querySelector('input')?.focus(); }, [added]);
  const add = (index: number) => {
    change({ values: [...form.values.slice(0, index), blankValue(form.values.map((entry) => entry.color.toUpperCase())), ...form.values.slice(index)] });
    setAdded({ at: index });
  };
  const small = 'rounded-md border border-slate-300 px-2.5 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800';
  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Button variant="secondary" onClick={() => { if (!changed || window.confirm(t('inspections.leave'))) onClose(); }}>{t('inspections.backToPoints')}</Button>
      <Split name="inspections.fields">
        <section aria-label={t('inspections.values')} className="min-w-0 rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <header className="border-b border-slate-200 p-4 dark:border-slate-800">
            <h2 className="text-base font-semibold">{t('inspections.values')}</h2>
            <p className="text-sm opacity-80">{t(form.reading ? 'inspections.rangeHint' : 'inspections.valuesHelp')}</p>
          </header>
          <ol ref={list} className="divide-y divide-slate-200 dark:divide-slate-800">
            {form.values.map((entry, index) => {
              const name = entry.label || String(index + 1);
              return (
                <li key={entry.key} className="space-y-2 p-4">
                  <div className={`grid items-end gap-3 ${form.reading ? 'md:grid-cols-[minmax(0,1fr)_4rem_7rem_7rem]' : 'grid-cols-[minmax(0,1fr)_4rem]'}`}>
                    <Input
                      label={t('inspections.valueLabel')} placeholder={t('inspections.valueHint')} value={entry.label} maxLength={80} required onChange={(event) => setValue(index, { label: event.target.value })}
                      onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); if (entry.label.trim() && form.values.length < 40) add(index + 1); } }}
                    />
                    <label className="block text-sm"><span className="font-medium">{t('inspections.color')}</span>
                      <input type="color" value={entry.color || '#808080'} className="mt-1 block h-9 w-full" onChange={(event) => setValue(index, { color: event.target.value })} />
                    </label>
                    {form.reading && (
                      <>
                        <Input label={t('inspections.from')} type="number" step="any" value={entry.min ?? ''} onChange={(event) => setValue(index, { min: number(event.target.value) })} />
                        <Input label={t('inspections.until')} type="number" step="any" value={entry.max ?? ''} onChange={(event) => setValue(index, { max: number(event.target.value) })} />
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="mr-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={entry.active} onChange={(event) => setValue(index, { active: event.target.checked })} />{t('inspections.valueActive')}</label>
                    <button type="button" className={small} aria-label={t('inspections.moveUp', { name })} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
                    <button type="button" className={small} aria-label={t('inspections.moveDown', { name })} disabled={index === form.values.length - 1} onClick={() => move(index, 1)}>↓</button>
                    <button type="button" className={small} aria-label={`${t('inspections.remove')}: ${name}`} disabled={form.values.length === 1} onClick={() => change({ values: form.values.filter((_, at) => at !== index) })}>{t('inspections.remove')}</button>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="border-t border-slate-200 p-4 dark:border-slate-800"><Button variant="secondary" disabled={form.values.length >= 40} onClick={() => add(form.values.length)}>{t('inspections.addValue')}</Button></div>
        </section>
        <div className="xl:sticky xl:top-4">
          <Card>
            <Input label={t('inspections.fieldName')} placeholder={t('inspections.fieldHint')} value={form.name} maxLength={80} required onChange={(event) => change({ name: event.target.value })} />
            <Select label={t('inspections.followsReading')} value={form.reading ?? ''} onChange={(event) => change({ reading: (event.target.value || null) as ReadingKind | null })}>
              <option value="">{t('inspections.noReadingLink')}</option>
              <option value="temperature">{t('inspections.temperature')} (°F)</option>
              <option value="humidity">{t('inspections.humidity')} (%)</option>
              <option value="charge">{t('inspections.charge')} (%)</option>
            </Select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.required} onChange={(event) => change({ required: event.target.checked })} />{t('inspections.requiredField')}</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(event) => change({ active: event.target.checked })} />{t('inspections.fieldActive')}</label>
            <Problem error={save.error} />
            <Button type="submit" busy={save.isPending}>{t('inspections.save')}</Button>
            <p className="text-xs opacity-80">{t('inspections.pastKept')}</p>
          </Card>
        </div>
      </Split>
    </form>
  );
}

/** A generic first set, so that a new company does not start from nothing; each can be edited after. */
const STARTER = [
  { key: 'door', values: [['closed', '#00B050'], ['open', '#C00000']] },
  { key: 'cleanliness', values: [['clean', '#00B050'], ['dirty', '#FFC000']] },
  { key: 'upsBattery', values: [['good', '#00B050'], ['replace', '#C00000']] },
] as const;

export function FieldsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const open = (useSearch({ strict: false }) as { open?: string }).open ?? '';
  const fields = useQuery({ queryKey: ['inspections', 'fields'], queryFn: () => api<Field[]>('GET', '/api/inspections/fields') });
  const show = (id: string) => void navigate({ to: '/inspections/fields', search: (id ? { open: id } : {}) as never });
  const starter = useMutation({
    mutationFn: async () => {
      for (const entry of STARTER) {
        await api('POST', '/api/inspections/fields', {
          name: t(`inspections.starter.${entry.key}`), reading: null, required: false, active: true,
          values: entry.values.map(([label, color]) => ({ label: t(`inspections.starter.${label}`), color, min: null, max: null, active: true })),
        });
      }
    },
    onSettled: () => queries.invalidateQueries({ queryKey: ['inspections'] }),
  });
  const list = fields.data ?? [];
  const current = list.find((field) => field.id === open);
  const editing = Boolean(fields.data) && (open === 'new' || Boolean(current));
  return (
    <Page wide title={t('inspections.title')} actions={!editing && list.length > 0 && <Button onClick={() => show('new')}>{t('inspections.newField')}</Button>}>
      <Tabs permissions={permissions} current="/inspections/fields" />
      <Problem error={fields.error ?? starter.error} />
      {editing && <Editor key={open} initial={current ? toDraft(current) : blank()} id={current?.id ?? null} onClose={() => show('')} />}
      {fields.data && !editing && list.length === 0 && (
        <EmptyState
          text={t('inspections.noFieldsYet')}
          action={<span className="flex flex-wrap justify-center gap-3"><Button busy={starter.isPending} onClick={() => starter.mutate()}>{t('inspections.addStarter')}</Button><Button variant="secondary" onClick={() => show('new')}>{t('inspections.newField')}</Button></span>}
          note={t('inspections.starterNote')}
        />
      )}
      {!editing && list.length > 0 && (
        <section aria-label={t('inspections.fields')} className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <Table headings={[t('inspections.fieldName'), t('inspections.values'), t('inspections.followsReading'), t('inspections.state')]}>
            {list.map((field) => (
              <tr key={field.id}>
                <td><button type="button" className="text-left font-semibold text-blue-700 underline dark:text-blue-300" onClick={() => show(field.id)}>{field.name}</button>{field.required && <span className="block text-xs opacity-80">{t('inspections.required')}</span>}</td>
                <td><span className="flex flex-wrap gap-x-4 gap-y-1">{field.values.filter((entry) => entry.active).map((entry) => <Chip key={entry.id} label={entry.label} color={entry.color} />)}</span></td>
                <td>{field.reading ? t(`inspections.${field.reading}`) : '—'}</td>
                <td><Badge tone={field.active ? 'ok' : 'neutral'}>{t(field.active ? 'inspections.on' : 'inspections.off')}</Badge></td>
              </tr>
            ))}
          </Table>
        </section>
      )}
    </Page>
  );
}
