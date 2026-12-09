import { api, Button, Card, Field, Notice, Page, Select, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Settings } from '../model.js';
import { Problem, Tabs } from './common.js';

function Form({ initial }: { initial: Settings }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState({ ...initial, recipients: initial.recipients.join('\n') });
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/inspections/settings', { ...form, recipients: form.recipients.split(/[\s,;]+/).filter(Boolean) }),
    onSuccess: () => {
      setSaved(true);
      void queries.invalidateQueries({ queryKey: ['inspections'] });
    },
  });
  const change = (changes: Partial<typeof form>) => {
    setSaved(false);
    setForm((current) => ({ ...current, ...changes }));
  };
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Card title={t('inspections.rotation')}>
        <Field label={t('inspections.perDay')} hint={t('inspections.perDayHint')} type="number" min={1} max={20} value={form.perDay} onChange={(event) => change({ perDay: Number(event.target.value) })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('inspections.dueTime')} hint={t('inspections.dueTimeHint')} type="time" value={form.dueTime ?? ''} onChange={(event) => change({ dueTime: event.target.value || null })} />
          <Field label={t('inspections.grace')} type="number" min={0} max={720} value={form.graceMinutes} onChange={(event) => change({ graceMinutes: Number(event.target.value) })} />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.missedNotice} onChange={(event) => change({ missedNotice: event.target.checked })} />{t('inspections.missedNotice')}</label>
      </Card>
      <Card title={t('inspections.reportTitle')}>
        <TextArea label={t('inspections.recipients')} rows={4} value={form.recipients} onChange={(event) => change({ recipients: event.target.value })} />
        <Field label={t('inspections.subject')} value={form.subjectPrefix} maxLength={80} required onChange={(event) => change({ subjectPrefix: event.target.value })} />
      </Card>
      <Card title={t('inspections.other')}>
        <Select label={t('inspections.unit')} value={form.unit} onChange={(event) => change({ unit: event.target.value as 'F' | 'C' })}>
          <option value="F">°F</option>
          <option value="C">°C</option>
        </Select>
        <Field label={t('inspections.maxPhotos')} type="number" min={0} max={20} value={form.maxPhotos} onChange={(event) => change({ maxPhotos: Number(event.target.value) })} />
        <Field label={t('inspections.retention')} hint={t('inspections.retentionHint')} type="number" min={3} max={120} value={form.retentionMonths} onChange={(event) => change({ retentionMonths: Number(event.target.value) })} />
      </Card>
      <Problem error={save.error} />
      {saved && <Notice tone="success">{t('inspections.saved')}</Notice>}
      <Button type="submit" disabled={save.isPending}>{t('inspections.save')}</Button>
    </form>
  );
}

export function SettingsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const settings = useQuery({ queryKey: ['inspections', 'settings'], queryFn: () => api<Settings>('GET', '/api/inspections/settings'), staleTime: Infinity });
  return (
    <Page title={t('inspections.title')}>
      <Tabs permissions={permissions} current="/inspections/settings" />
      <Problem error={settings.error} />
      {settings.data && <Form initial={settings.data} />}
    </Page>
  );
}
