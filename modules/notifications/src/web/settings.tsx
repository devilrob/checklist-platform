import { api, Boxes, Button, Card, Field, Notice, Page, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Settings } from '../model.js';
import { addresses, badAddresses, BadAddresses, Problem, Tabs } from './common.js';

function Form({ initial }: { initial: Settings }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState({ ...initial, to: initial.to.join('\n'), cc: initial.cc.join('\n'), bcc: initial.bcc.join('\n'), retentionMonths: String(initial.retentionMonths) });
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/notifications/settings', { ...form, to: addresses(form.to), cc: addresses(form.cc), bcc: addresses(form.bcc), retentionMonths: Number(form.retentionMonths) }),
    onSuccess: () => queries.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const change = (changes: Partial<typeof form>) => { save.reset(); setForm((current) => ({ ...current, ...changes })); };
  const lists = [form.to, form.cc, form.bcc];
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Boxes name="notifications.settings" className="grid items-start gap-4 xl:grid-cols-2">
        <Card title={t('notifications.defaultRecipients')}>
          <TextArea label={t('notifications.fields.to')} rows={3} value={form.to} onChange={(event) => change({ to: event.target.value })} />
          <p className="text-sm opacity-80">{t('notifications.oneEach')}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextArea label={t('notifications.fields.cc')} rows={2} value={form.cc} onChange={(event) => change({ cc: event.target.value })} />
            <TextArea label={t('notifications.fields.bcc')} rows={2} value={form.bcc} onChange={(event) => change({ bcc: event.target.value })} />
          </div>
          <BadAddresses values={lists} />
          <Field label={t('notifications.fields.replyTo')} hint={t('notifications.replyToHint')} type="email" value={form.replyTo} onChange={(event) => change({ replyTo: event.target.value })} />
        </Card>
        <Boxes name="notifications.settings.more" className="space-y-4">
          <Card title={t('notifications.publicLink')}>
            <Field label={t('notifications.fields.publicBaseUrl')} hint={t('notifications.publicUrlHint')} type="url" placeholder="https://status.example.com" value={form.publicBaseUrl} onChange={(event) => change({ publicBaseUrl: event.target.value })} />
          </Card>
          <Card title={t('notifications.footAndKeeping')}>
            <TextArea label={t('notifications.fields.serviceDeskContact')} rows={3} maxLength={1000} value={form.serviceDeskContact} onChange={(event) => change({ serviceDeskContact: event.target.value })} />
            <Field label={t('notifications.fields.retentionMonths')} hint={t('notifications.retentionHint')} type="number" required min={6} max={120} value={form.retentionMonths} onChange={(event) => change({ retentionMonths: event.target.value })} />
          </Card>
        </Boxes>
      </Boxes>
      <Problem error={save.error} />
      {save.isSuccess && <Notice tone="success">{t('notifications.saved')}</Notice>}
      <Button type="submit" busy={save.isPending} disabled={badAddresses(...lists).length > 0}>{t('notifications.save')}</Button>
    </form>
  );
}

export function SettingsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const settings = useQuery({ queryKey: ['notifications', 'settings'], queryFn: () => api<Settings>('GET', '/api/notifications/settings'), staleTime: Infinity });
  return (
    <Page wide title={t('notifications.title')}>
      <Tabs permissions={permissions} current="/notifications/settings" />
      <Problem error={settings.error} />
      {settings.data && <Form initial={settings.data} />}
    </Page>
  );
}
