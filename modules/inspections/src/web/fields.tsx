import { api, Button, Card, Field as Input, Notice, Page, Select, Table } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Field, FieldInput, ReadingKind } from '../model.js';
import { Problem, Tabs } from './common.js';

type Draft = Omit<FieldInput, 'values'> & { values: (FieldInput['values'][number] & { key: string })[] };

const blankValue = () => ({ key: crypto.randomUUID(), label: '', color: '#00B050', min: null, max: null, active: true });
const EMPTY: Draft = { name: '', reading: null, required: false, active: true, values: [blankValue()] };
const number = (text: string) => (text.trim() === '' ? null : Number(text));

function Editor({ initial, id, onDone }: { initial: Draft; id: string | null; onDone: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState(initial);
  const save = useMutation({
    mutationFn: () => {
      const body = { ...form, values: form.values.map((entry) => ({ id: entry.id, label: entry.label, color: entry.color, min: entry.min, max: entry.max, active: entry.active })) };
      return id ? api('PUT', `/api/inspections/fields/${id}`, body) : api('POST', '/api/inspections/fields', body);
    },
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: ['inspections'] });
      onDone();
    },
  });
  const change = (index: number, changes: Partial<Draft['values'][number]>) => setForm((current) => ({ ...current, values: current.values.map((entry, at) => (at === index ? { ...entry, ...changes } : entry)) }));
  const move = (index: number, by: number) => setForm((current) => {
    const values = [...current.values];
    const [entry] = values.splice(index, 1);
    values.splice(index + by, 0, entry!);
    return { ...current, values };
  });
  return (
    <Card title={id ? t('inspections.editField') : t('inspections.newField')}>
      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <Input label={t('inspections.fieldName')} value={form.name} maxLength={80} required onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <Select label={t('inspections.followsReading')} value={form.reading ?? ''} onChange={(event) => setForm({ ...form, reading: (event.target.value || null) as ReadingKind | null })}>
          <option value="">{t('inspections.noReadingLink')}</option>
          <option value="temperature">{t('inspections.temperature')} (°F)</option>
          <option value="humidity">{t('inspections.humidity')} (%)</option>
          <option value="charge">{t('inspections.charge')} (%)</option>
        </Select>
        {form.reading && <p className="text-sm opacity-80">{t('inspections.rangeHint')}</p>}
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{t('inspections.values')}</legend>
          {form.values.map((entry, index) => (
            <div key={entry.key} className="grid items-end gap-2 sm:grid-cols-[1fr_5rem_6rem_6rem_auto_auto_auto]">
              <Input label={t('inspections.valueLabel')} value={entry.label} maxLength={80} required onChange={(event) => change(index, { label: event.target.value })} />
              <label className="block text-sm"><span className="font-medium">{t('inspections.color')}</span>
                <input type="color" value={entry.color || '#808080'} aria-label={t('inspections.color')} className="mt-1 block h-9 w-full" onChange={(event) => change(index, { color: event.target.value })} />
              </label>
              {form.reading ? (
                <>
                  <Input label={t('inspections.from')} type="number" step="any" value={entry.min ?? ''} onChange={(event) => change(index, { min: number(event.target.value) })} />
                  <Input label={t('inspections.until')} type="number" step="any" value={entry.max ?? ''} onChange={(event) => change(index, { max: number(event.target.value) })} />
                </>
              ) : <><span /><span /></>}
              <label className="flex items-center gap-1 pb-2 text-sm"><input type="checkbox" checked={entry.active} onChange={(event) => change(index, { active: event.target.checked })} />{t('inspections.active')}</label>
              <div className="flex gap-1">
                <Button variant="secondary" disabled={index === 0} aria-label={t('inspections.moveUp')} onClick={() => move(index, -1)}>↑</Button>
                <Button variant="secondary" disabled={index === form.values.length - 1} aria-label={t('inspections.moveDown')} onClick={() => move(index, 1)}>↓</Button>
              </div>
              <Button variant="secondary" disabled={form.values.length === 1} onClick={() => setForm({ ...form, values: form.values.filter((_, at) => at !== index) })}>{t('inspections.remove')}</Button>
            </div>
          ))}
          <Button variant="secondary" onClick={() => setForm({ ...form, values: [...form.values, blankValue()] })}>{t('inspections.addValue')}</Button>
        </fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.required} onChange={(event) => setForm({ ...form, required: event.target.checked })} />{t('inspections.requiredField')}</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} />{t('inspections.active')}</label>
        <Problem error={save.error} />
        <div className="flex gap-2">
          <Button type="submit" disabled={save.isPending}>{t('inspections.save')}</Button>
          <Button variant="secondary" onClick={onDone}>{t('inspections.cancel')}</Button>
        </div>
      </form>
    </Card>
  );
}

const toDraft = (field: Field): Draft => ({ ...field, values: field.values.map((entry) => ({ ...entry, key: entry.id })) });

/** A generic first set, so that a new company does not start from nothing; each can be edited after. */
const STARTER = [
  { key: 'door', values: [['closed', '#00B050'], ['open', '#C00000']] },
  { key: 'cleanliness', values: [['clean', '#00B050'], ['dirty', '#FFC000']] },
  { key: 'upsBattery', values: [['good', '#00B050'], ['replace', '#C00000']] },
] as const;

export function FieldsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const fields = useQuery({ queryKey: ['inspections', 'fields'], queryFn: () => api<Field[]>('GET', '/api/inspections/fields') });
  const [editing, setEditing] = useState<{ id: string | null; value: Draft } | null>(null);
  const queries = useQueryClient();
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
  return (
    <Page title={t('inspections.title')}>
      <Tabs permissions={permissions} current="/inspections/fields" />
      <Problem error={fields.error} />
      {fields.data?.length === 0 && !editing && permissions.includes('inspections.manage') && <Button variant="secondary" disabled={starter.isPending} onClick={() => starter.mutate()}>{t('inspections.addStarter')}</Button>}
      <Problem error={starter.error} />
      {fields.data?.length === 0 && !editing && <Notice tone="info">{t('inspections.noFieldsYet')}</Notice>}
      {editing ? <Editor key={editing.id ?? 'new'} initial={editing.value} id={editing.id} onDone={() => setEditing(null)} /> : <div><Button onClick={() => setEditing({ id: null, value: { ...EMPTY, values: [blankValue()] } })}>{t('inspections.newField')}</Button></div>}
      {fields.data && fields.data.length > 0 && (
        <Table headings={[t('inspections.fieldName'), t('inspections.values'), t('inspections.followsReading'), t('inspections.state'), '']}>
          {fields.data.map((field) => (
            <tr key={field.id}>
              <td>{field.name}{field.required && <span className="opacity-70"> · {t('inspections.required')}</span>}</td>
              <td>{field.values.filter((entry) => entry.active).map((entry) => entry.label).join(', ')}</td>
              <td>{field.reading ? t(`inspections.${field.reading}`) : '—'}</td>
              <td>{field.active ? t('inspections.active') : t('inspections.inactive')}</td>
              <td><Button variant="secondary" onClick={() => setEditing({ id: field.id, value: toDraft(field) })}>{t('inspections.edit')}</Button></td>
            </tr>
          ))}
        </Table>
      )}
    </Page>
  );
}
