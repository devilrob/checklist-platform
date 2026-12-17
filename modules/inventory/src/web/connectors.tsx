import { api, Button, Card, Field, Notice, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type ConnectorAnswer, type ConnectorKey, CONNECTORS, DEFENDER_HEALTH, DEFENDER_ONBOARDING, DEFENDER_PLATFORMS, INTUNE_PLATFORMS, SOPHOS_HEALTH,
} from '../connector-model.js';
import { Problem, when } from './common.js';

type Values = Record<string, unknown>;
type FieldSpec =
  | { name: string; kind: 'text' | 'number' | 'check' | 'days' | 'lines' | 'area'; hint?: boolean }
  | { name: string; kind: 'choices'; choices: readonly string[] };

const text = (name: string, hint = false): FieldSpec => ({ name, kind: 'text', hint });
/** What each connection asks for, in the order shown. */
const FIELDS: Record<ConnectorKey, FieldSpec[]> = {
  greenbone: [text('host'), { name: 'port', kind: 'number' }, text('username'), { name: 'verifyTls', kind: 'check' }, { name: 'trustedCa', kind: 'area', hint: true }],
  ad: [text('server', true), text('baseDn', true), text('credentialUsername', true)],
  locationLogic: [text('baseUrl'), text('accountId'), text('appName'), text('operationPath'), { name: 'typeFilters', kind: 'lines', hint: true }, { name: 'statusFilters', kind: 'lines', hint: true }],
  manageEngine: [text('baseUrl', true), { name: 'verifyTls', kind: 'check' }, { name: 'trustedCa', kind: 'area', hint: true }],
  intune: [text('tenantId'), text('clientId'), { name: 'platforms', kind: 'choices', choices: INTUNE_PLATFORMS }],
  sophos: [
    text('clientId'), text('tenantId', true), text('apiHost', true), { name: 'includeComputers', kind: 'check' }, { name: 'includeServers', kind: 'check' },
    { name: 'lastSeenDays', kind: 'days' }, { name: 'healthStatuses', kind: 'choices', choices: SOPHOS_HEALTH },
  ],
  defender: [
    text('tenantId', true), text('clientId', true), { name: 'onboardingStatuses', kind: 'choices', choices: DEFENDER_ONBOARDING }, { name: 'osPlatforms', kind: 'choices', choices: DEFENDER_PLATFORMS },
    { name: 'lastSeenDays', kind: 'days' }, { name: 'healthStatuses', kind: 'choices', choices: DEFENDER_HEALTH },
    { name: 'includeRbacGroups', kind: 'lines', hint: true }, { name: 'includeTags', kind: 'lines', hint: true }, { name: 'excludeTags', kind: 'lines', hint: true },
  ],
};

const lines = (value: string) => value.split('\n').map((line) => line.trim()).filter(Boolean);

function Form({ source, answer }: { source: ConnectorKey; answer: ConnectorAnswer }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const settings = answer.settings as unknown as Values;
  const [form, setForm] = useState<Values>(settings);
  // Lists are typed one per line, so the text is kept as typed until it is saved.
  const [typed, setTyped] = useState(() => Object.fromEntries(FIELDS[source].filter((field) => field.kind === 'lines').map((field) => [field.name, (settings[field.name] as string[]).join('\n')])));
  const [secret, setSecret] = useState('');
  const [saved, setSaved] = useState(false);
  const refresh = () => void queries.invalidateQueries({ queryKey: ['inventory'] });
  const change = (changes: Values) => { setSaved(false); setForm((current) => ({ ...current, ...changes })); };
  const name = source === 'greenbone' ? 'Greenbone' : t(`inventory.sources.${source}`);
  const wanted: Values = { ...form, ...Object.fromEntries(Object.entries(typed).map(([key, value]) => [key, lines(value)])) };
  const base = `/api/inventory/connectors/${source}`;
  const save = useMutation({
    mutationFn: async () => {
      await api('PUT', base, wanted);
      if (secret) await api('PUT', `${base}/password`, { value: secret });
    },
    onSuccess: () => { setSecret(''); setSaved(true); refresh(); },
  });
  const run = useMutation({ mutationFn: () => api('POST', `${base}/run`, {}), onSuccess: refresh });
  const status = answer.status;
  // Reading now uses what is saved, so it waits for the changes on screen to be saved.
  const changed = JSON.stringify(wanted) !== JSON.stringify(settings) || secret !== '';
  const label = (field: string) => t([`inventory.connector.fields.${source}.${field}`, `inventory.connector.fields.${field}`]);
  const hint = (field: string) => t([`inventory.connector.hints.${source}.${field}`, `inventory.connector.hints.${field}`]);

  const control = (field: FieldSpec) => {
    const value = form[field.name];
    switch (field.kind) {
      case 'text':
        return <Field key={field.name} label={label(field.name)} hint={field.hint ? hint(field.name) : undefined} autoComplete="off" value={String(value)} onChange={(event) => change({ [field.name]: event.target.value })} />;
      case 'number':
        return <Field key={field.name} label={label(field.name)} type="number" min={1} max={65535} value={String(value)} onChange={(event) => change({ [field.name]: Number(event.target.value) })} />;
      case 'check':
        return <label key={field.name} className="flex items-center gap-2"><input type="checkbox" checked={Boolean(value)} onChange={(event) => change({ [field.name]: event.target.checked })} />{label(field.name)}</label>;
      case 'days':
        return <Field key={field.name} label={label(field.name)} type="number" min={0} max={90} list="inventory-days" hint={hint(field.name)} value={String(value)} onChange={(event) => change({ [field.name]: Number(event.target.value) })} />;
      case 'area':
      case 'lines':
        return (
          <div key={field.name}>
            <TextArea label={label(field.name)} rows={3} value={field.kind === 'lines' ? typed[field.name] : String(value)}
              onChange={(event) => { setSaved(false); if (field.kind === 'lines') setTyped({ ...typed, [field.name]: event.target.value }); else change({ [field.name]: event.target.value }); }} />
            {field.hint && <p className="text-sm opacity-80">{hint(field.name)}</p>}
          </div>
        );
      case 'choices': {
        const chosen = value as string[];
        return (
          <fieldset key={field.name}>
            <legend className="text-sm font-medium">{label(field.name)}</legend>
            {field.choices.map((choice) => (
              <label key={choice} className="mr-3 inline-flex items-center gap-1">
                <input type="checkbox" checked={chosen.includes(choice)} onChange={(event) => change({ [field.name]: event.target.checked ? [...chosen, choice] : chosen.filter((entry) => entry !== choice) })} />
                {t(`inventory.connector.choices.${choice}`, { defaultValue: choice })}
              </label>
            ))}
          </fieldset>
        );
      }
    }
  };

  return (
    <Card title={t('inventory.connector.title', { name })}>
      <p className="text-sm opacity-80">{t(`inventory.connector.help.${source}`)}</p>
      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(form.enabled)} onChange={(event) => change({ enabled: event.target.checked })} />{t('inventory.connector.enabled', { name })}</label>
        <div className="grid gap-3 sm:grid-cols-2">
          {FIELDS[source].map(control)}
          <Field label={t(`inventory.connector.secrets.${source}`)} hint={t(answer.hasSecret ? 'inventory.connector.secretKept' : 'inventory.connector.secretNone')} type="password" autoComplete="new-password" value={secret} onChange={(event) => { setSaved(false); setSecret(event.target.value); }} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={save.isPending}>{t('inventory.connector.save', { name })}</Button>
          <Button variant="secondary" disabled={!settings.enabled || changed || run.isPending || status?.state === 'queued'} onClick={() => run.mutate()}>{t('inventory.connector.run', { name })}</Button>
        </div>
      </form>
      <Problem error={save.error ?? run.error} />
      {saved && <Notice tone="success">{t('inventory.saved')}</Notice>}
      {status?.state === 'queued' && <Notice tone="info">{t('inventory.connector.queued')}</Notice>}
      {status?.state === 'ok' && <p className="text-sm">{t(source === 'greenbone' ? 'inventory.connector.okReports' : 'inventory.connector.ok', { count: status.count, when: when(status.at, i18n.language) })}</p>}
      {status?.state === 'failed' && <Notice tone="error">{t('inventory.connector.failed', { when: when(status.at, i18n.language), reason: t(`inventory.errors.${status.error}`, { defaultValue: status.error }) })}</Notice>}
    </Card>
  );
}

function Connector({ source }: { source: ConnectorKey }) {
  const answer = useQuery({
    queryKey: ['inventory', 'connector', source],
    queryFn: () => api<ConnectorAnswer>('GET', `/api/inventory/connectors/${source}`),
    refetchInterval: (query) => (query.state.data?.status?.state === 'queued' ? 3000 : false),
  });
  if (!answer.data) return <Problem error={answer.error} />;
  // Saved values replace what the form started with.
  return <Form key={JSON.stringify(answer.data.settings)} source={source} answer={answer.data} />;
}

export function Connectors() {
  return (
    <>
      <datalist id="inventory-days">{[0, 7, 30, 60, 90].map((day) => <option key={day} value={day} />)}</datalist>
      {CONNECTORS.map((source) => <Connector key={source} source={source} />)}
    </>
  );
}
