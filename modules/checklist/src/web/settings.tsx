import { api, Boxes, Button, Card, Field, Notice, Page, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Settings } from '../model.js';
import { Archive } from './archive.js';
import { Problem, Tabs } from './common.js';

function Form({ initial }: { initial: Settings }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState({ ...initial, recipients: initial.recipients.join('\n') });
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/checklist/settings', { ...form, recipients: form.recipients.split(/[\s,;]+/).filter(Boolean) }),
    onSuccess: () => {
      setSaved(true);
      void queries.invalidateQueries({ queryKey: ['checklist', 'settings'] });
    },
  });
  const change = (changes: Partial<typeof form>) => {
    setSaved(false);
    setForm((current) => ({ ...current, ...changes }));
  };
  return (
    <form onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Card title={t('checklist.reportSettings')}>
        <p className="text-sm opacity-80">{t('checklist.recipientsHint')}</p>
        <TextArea label={t('checklist.recipients')} rows={4} value={form.recipients} onChange={(event) => change({ recipients: event.target.value })} />
        <Field label={t('checklist.subject')} value={form.subjectPrefix} maxLength={80} required onChange={(event) => change({ subjectPrefix: event.target.value })} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.missedNotice} onChange={(event) => change({ missedNotice: event.target.checked })} />{t('checklist.missedNotice')}</label>
        <Field label={t('checklist.retention')} hint={t('checklist.retentionHint')} type="number" min={3} max={120} value={form.retentionMonths} onChange={(event) => change({ retentionMonths: Number(event.target.value) })} />
        <Problem error={save.error} />
        {saved && <Notice tone="success">{t('checklist.saved')}</Notice>}
        <Button type="submit" busy={save.isPending}>{t('checklist.save')}</Button>
      </Card>
    </form>
  );
}

export function SettingsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const settings = useQuery({ queryKey: ['checklist', 'settings'], queryFn: () => api<Settings>('GET', '/api/checklist/settings'), staleTime: Infinity });
  return (
    <Page wide title={t('checklist.title')}>
      <Tabs permissions={permissions} current="/checklist/settings" />
      <Problem error={settings.error} />
      <Boxes name="checklist.settings" className="grid items-start gap-4 lg:grid-cols-2">
        {settings.data && <Form initial={settings.data} />}
        <Archive />
      </Boxes>
    </Page>
  );
}
