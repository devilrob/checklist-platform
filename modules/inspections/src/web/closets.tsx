import { api, Button, Card, Field, Notice, Page, Table } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Closet, ClosetInput } from '../model.js';
import { Problem, Tabs } from './common.js';

const EMPTY: ClosetInput = { code: '', location: '', floor: '', days: [], priority: 100, active: true };

function Editor({ initial, id, onDone }: { initial: ClosetInput; id: string | null; onDone: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState(initial);
  const save = useMutation({
    mutationFn: () => (id ? api('PUT', `/api/inspections/closets/${id}`, form) : api('POST', '/api/inspections/closets', form)),
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: ['inspections'] });
      onDone();
    },
  });
  const names = t('inspections.weekdays', { returnObjects: true }) as string[];
  const toggle = (day: number) => setForm((current) => ({ ...current, days: current.days.includes(day) ? current.days.filter((entry) => entry !== day) : [...current.days, day].sort() }));
  return (
    <Card title={id ? t('inspections.editCloset') : t('inspections.newCloset')}>
      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t('inspections.code')} value={form.code} maxLength={40} required onChange={(event) => setForm({ ...form, code: event.target.value })} />
          <Field label={t('inspections.location')} value={form.location} maxLength={120} onChange={(event) => setForm({ ...form, location: event.target.value })} />
          <Field label={t('inspections.floor')} value={form.floor} maxLength={40} onChange={(event) => setForm({ ...form, floor: event.target.value })} />
        </div>
        <fieldset>
          <legend className="text-sm font-medium">{t('inspections.allowedDays')}</legend>
          <p className="text-sm opacity-70">{t('inspections.allowedDaysHint')}</p>
          <div className="flex flex-wrap gap-3">
            {names.map((name, day) => (
              <label key={name} className="flex items-center gap-1 text-sm"><input type="checkbox" checked={form.days.includes(day)} onChange={() => toggle(day)} />{name}</label>
            ))}
          </div>
        </fieldset>
        <Field label={t('inspections.priority')} hint={t('inspections.priorityHint')} type="number" min={0} max={1000} value={form.priority} onChange={(event) => setForm({ ...form, priority: Number(event.target.value) })} />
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

export function ClosetsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const closets = useQuery({ queryKey: ['inspections', 'closets'], queryFn: () => api<Closet[]>('GET', '/api/inspections/closets') });
  const [editing, setEditing] = useState<{ id: string | null; value: ClosetInput } | null>(null);
  const names = t('inspections.weekdays', { returnObjects: true }) as string[];
  return (
    <Page title={t('inspections.title')}>
      <Tabs permissions={permissions} current="/inspections/closets" />
      <Problem error={closets.error} />
      {closets.data?.length === 0 && !editing && <Notice tone="info">{t('inspections.noClosetsYet')}</Notice>}
      {editing ? <Editor key={editing.id ?? 'new'} initial={editing.value} id={editing.id} onDone={() => setEditing(null)} /> : <div><Button onClick={() => setEditing({ id: null, value: EMPTY })}>{t('inspections.newCloset')}</Button></div>}
      {closets.data && closets.data.length > 0 && (
        <Table headings={[t('inspections.code'), t('inspections.location'), t('inspections.allowedDays'), t('inspections.priority'), t('inspections.state'), '']}>
          {closets.data.map((closet) => (
            <tr key={closet.id}>
              <td>{closet.code}</td>
              <td>{[closet.location, closet.floor].filter(Boolean).join(' · ')}</td>
              <td>{closet.days.length === 0 || closet.days.length === 7 ? t('inspections.anyDay') : closet.days.map((day) => names[day]).join(', ')}</td>
              <td>{closet.priority}</td>
              <td>{closet.active ? t('inspections.active') : t('inspections.inactive')}</td>
              <td><Button variant="secondary" onClick={() => setEditing({ id: closet.id, value: { code: closet.code, location: closet.location, floor: closet.floor, days: closet.days, priority: closet.priority, active: closet.active } })}>{t('inspections.edit')}</Button></td>
            </tr>
          ))}
        </Table>
      )}
    </Page>
  );
}
