import { api, Button, Card, Field, Notice } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdConnector, AdConnectorAnswer } from '../model.js';
import { Problem, when } from './common.js';

const KEY = ['inventory', 'connector', 'ad'];

function Form({ answer }: { answer: AdConnectorAnswer }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState<AdConnector>(answer.settings);
  const [password, setPassword] = useState('');
  const [saved, setSaved] = useState(false);
  const refresh = () => void queries.invalidateQueries({ queryKey: ['inventory'] });
  const change = (changes: Partial<AdConnector>) => { setSaved(false); setForm((current) => ({ ...current, ...changes })); };
  const save = useMutation({
    mutationFn: async () => {
      await api('PUT', '/api/inventory/connectors/ad', form);
      if (password) await api('PUT', '/api/inventory/connectors/ad/password', { value: password });
    },
    onSuccess: () => { setPassword(''); setSaved(true); refresh(); },
  });
  const run = useMutation({ mutationFn: () => api('POST', '/api/inventory/connectors/ad/run', {}), onSuccess: refresh });
  const status = answer.status;
  // Reading now uses what is saved, so it waits for the changes on screen to be saved.
  const changed = JSON.stringify(form) !== JSON.stringify(answer.settings) || password !== '';
  return (
    <Card title={t('inventory.connector.title')}>
      <p className="text-sm opacity-80">{t('inventory.connector.help')}</p>
      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.enabled} onChange={(event) => change({ enabled: event.target.checked })} />{t('inventory.connector.enabled')}</label>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('inventory.connector.server')} hint={t('inventory.connector.serverHint')} value={form.server} onChange={(event) => change({ server: event.target.value })} />
          <Field label={t('inventory.connector.baseDn')} hint={t('inventory.connector.baseDnHint')} value={form.baseDn} onChange={(event) => change({ baseDn: event.target.value })} />
          <Field label={t('inventory.connector.username')} hint={t('inventory.connector.usernameHint')} autoComplete="off" value={form.credentialUsername} onChange={(event) => change({ credentialUsername: event.target.value })} />
          <Field label={t('inventory.connector.password')} hint={t(answer.hasPassword ? 'inventory.connector.passwordKept' : 'inventory.connector.passwordNone')} type="password" autoComplete="new-password" value={password} onChange={(event) => { setSaved(false); setPassword(event.target.value); }} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={save.isPending}>{t('inventory.connector.save')}</Button>
          <Button variant="secondary" disabled={!answer.settings.enabled || changed || run.isPending || status?.state === 'queued'} onClick={() => run.mutate()}>{t('inventory.connector.run')}</Button>
        </div>
      </form>
      <Problem error={save.error ?? run.error} />
      {saved && <Notice tone="success">{t('inventory.saved')}</Notice>}
      {status?.state === 'queued' && <Notice tone="info">{t('inventory.connector.queued')}</Notice>}
      {status?.state === 'ok' && <p className="text-sm">{t('inventory.connector.ok', { count: status.count, when: when(status.at, i18n.language) })}</p>}
      {status?.state === 'failed' && <Notice tone="error">{t('inventory.connector.failed', { when: when(status.at, i18n.language), reason: t(`inventory.errors.${status.error}`, { defaultValue: status.error }) })}</Notice>}
    </Card>
  );
}

export function ActiveDirectoryConnector() {
  const answer = useQuery({
    queryKey: KEY,
    queryFn: () => api<AdConnectorAnswer>('GET', '/api/inventory/connectors/ad'),
    refetchInterval: (query) => (query.state.data?.status?.state === 'queued' ? 3000 : false),
  });
  if (!answer.data) return <Problem error={answer.error} />;
  // Saved values replace what the form started with.
  return <Form key={JSON.stringify(answer.data.settings)} answer={answer.data} />;
}
