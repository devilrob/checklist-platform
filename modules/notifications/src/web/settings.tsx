import { api, Button, Card, Field, Notice, Page, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Settings } from '../model.js';
import { addresses, Problem, Tabs } from './common.js';

function Form({ initial }: { initial: Settings }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState({ ...initial, to: initial.to.join('\n'), cc: initial.cc.join('\n'), bcc: initial.bcc.join('\n') });
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/notifications/settings', { ...form, to: addresses(form.to), cc: addresses(form.cc), bcc: addresses(form.bcc) }),
    onSuccess: () => { setSaved(true); void queries.invalidateQueries({ queryKey: ['notifications'] }); },
  });
  const change = (changes: Partial<typeof form>) => { setSaved(false); setForm((current) => ({ ...current, ...changes })); };
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Card title={t('notifications.defaultRecipients')}>
        <TextArea label={t('notifications.toLabel')} rows={3} value={form.to} onChange={(event) => change({ to: event.target.value })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextArea label="Cc" rows={2} value={form.cc} onChange={(event) => change({ cc: event.target.value })} />
          <TextArea label="Bcc" rows={2} value={form.bcc} onChange={(event) => change({ bcc: event.target.value })} />
        </div>
        <Field label={t('notifications.replyTo')} type="email" value={form.replyTo} onChange={(event) => change({ replyTo: event.target.value })} />
      </Card>
      <Card title={t('notifications.liveStatus')}>
        <Field label={t('notifications.publicUrl')} hint={t('notifications.publicUrlHint')} type="url" placeholder="https://status.example.com" value={form.publicBaseUrl} onChange={(event) => change({ publicBaseUrl: event.target.value })} />
        <TextArea label={t('notifications.serviceDesk')} rows={3} maxLength={500} value={form.serviceDeskContact} onChange={(event) => change({ serviceDeskContact: event.target.value })} />
      </Card>
      <Card title={t('notifications.keeping')}>
        <Field label={t('notifications.retention')} hint={t('notifications.retentionHint')} type="number" min={6} max={120} value={form.retentionMonths} onChange={(event) => change({ retentionMonths: Number(event.target.value) })} />
      </Card>
      <Problem error={save.error} />
      {saved && <Notice tone="success">{t('notifications.saved')}</Notice>}
      <Button type="submit" disabled={save.isPending}>{t('notifications.save')}</Button>
    </form>
  );
}

export function SettingsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const settings = useQuery({ queryKey: ['notifications', 'settings'], queryFn: () => api<Settings>('GET', '/api/notifications/settings'), staleTime: Infinity });
  return (
    <Page title={t('notifications.title')}>
      <Tabs permissions={permissions} current="/notifications/settings" />
      <Problem error={settings.error} />
      {settings.data && <Form initial={settings.data} />}
    </Page>
  );
}
