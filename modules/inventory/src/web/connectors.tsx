import { api, Badge, Button, Card, ChoiceTile, Field, Notice, Select, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type ConnectionTest, type ConnectorAnswer, type ConnectorKey, CONNECTORS, DEFENDER_HEALTH, DEFENDER_ONBOARDING, DEFENDER_PLATFORMS, INTUNE_PLATFORMS, SOPHOS_HEALTH,
} from '../connector-model.js';
import { Problem, when } from './common.js';

type Values = Record<string, unknown>;
type FieldSpec = { name: string; show?: (form: Values) => boolean } & (
  | { kind: 'text' | 'number' | 'check' | 'days' | 'lines' | 'area'; hint?: boolean }
  | { kind: 'select'; options: readonly string[] }
  | { kind: 'choices'; choices: readonly string[] }
);

const text = (name: string, hint = false, show?: FieldSpec['show']): FieldSpec => ({ name, kind: 'text', hint, show });
const ssh = (form: Values) => form.transport === 'ssh';
const tls = (form: Values) => form.transport !== 'ssh';
/** What each connection asks for, in the order shown. */
const FIELDS: Record<ConnectorKey, FieldSpec[]> = {
  ad: [text('server', true), text('baseDn', true), text('credentialUsername', true)],
  locationLogic: [text('baseUrl'), text('accountId'), text('appName'), text('operationPath'), { name: 'typeFilters', kind: 'lines', hint: true }, { name: 'statusFilters', kind: 'lines', hint: true }],
  manageEngine: [text('baseUrl', true), { name: 'verifyTls', kind: 'check' }, { name: 'technical', kind: 'check' }, { name: 'trustedCa', kind: 'area', hint: true }],
  intune: [text('tenantId'), text('clientId'), { name: 'technical', kind: 'check' }, { name: 'platforms', kind: 'choices', choices: INTUNE_PLATFORMS }],
  sophos: [
    text('clientId'), text('tenantId', true), text('apiHost', true), { name: 'includeComputers', kind: 'check' }, { name: 'includeServers', kind: 'check' },
    { name: 'lastSeenDays', kind: 'days' }, { name: 'healthStatuses', kind: 'choices', choices: SOPHOS_HEALTH },
  ],
  defender: [
    text('tenantId', true), text('clientId', true), { name: 'onboardingStatuses', kind: 'choices', choices: DEFENDER_ONBOARDING }, { name: 'osPlatforms', kind: 'choices', choices: DEFENDER_PLATFORMS },
    { name: 'lastSeenDays', kind: 'days' }, { name: 'healthStatuses', kind: 'choices', choices: DEFENDER_HEALTH },
    { name: 'includeRbacGroups', kind: 'lines', hint: true }, { name: 'includeTags', kind: 'lines', hint: true }, { name: 'excludeTags', kind: 'lines', hint: true },
  ],
  greenbone: [
    { name: 'transport', kind: 'select', options: ['tls', 'ssh'] }, text('host'), text('username'),
    { name: 'port', kind: 'number', show: tls }, { name: 'verifyTls', kind: 'check', show: tls }, { name: 'trustedCa', kind: 'area', hint: true, show: tls },
    { name: 'sshPort', kind: 'number', show: ssh }, text('sshUsername', false, ssh), { name: 'sshAuth', kind: 'select', options: ['password', 'key'], show: ssh },
    text('hostKey', true, ssh), text('cliPath', false, ssh), text('socketPath', false, ssh),
  ],
};

/** The secrets a connection keeps, and when each is asked for. */
const SECRET_FIELDS: Record<ConnectorKey, { slot: string; show?: (form: Values) => boolean; multiline?: (form: Values) => boolean }[]> = {
  ad: [{ slot: 'password' }], locationLogic: [{ slot: 'password' }], manageEngine: [{ slot: 'password' }], intune: [{ slot: 'password' }], sophos: [{ slot: 'password' }], defender: [{ slot: 'password' }],
  greenbone: [{ slot: 'password' }, { slot: 'ssh', show: ssh, multiline: (form) => form.sshAuth === 'key' }, { slot: 'passphrase', show: (form) => ssh(form) && form.sshAuth === 'key' }],
};

/** Fields that only narrow what is brought: they work left as they are. */
const OPTIONAL: FieldSpec['kind'][] = ['choices', 'days', 'lines', 'area'];

const lines = (value: string) => value.split('\n').map((line) => line.trim()).filter(Boolean);

function Lookup() {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const found = useMutation({ mutationFn: () => api<{ matches: { name: string; osPlatform: string; onboardingStatus: string; healthStatus: string; lastSeen: string; included: boolean; excludedBecause: string[] }[] }>('GET', `/api/inventory/connectors/defender/lookup?name=${encodeURIComponent(name.trim())}`) });
  return (
    <div className="space-y-2">
      <Field label={t('inventory.connector.lookup')} hint={t('inventory.connector.lookupHint')} value={name} onChange={(event) => setName(event.target.value)} />
      <Button variant="secondary" disabled={name.trim().length < 2 || found.isPending} onClick={() => found.mutate()}>{t('inventory.connector.lookupRun')}</Button>
      <Problem error={found.error} />
      {found.data && (found.data.matches.length === 0 ? <p className="text-sm">{t('inventory.connector.lookupNone')}</p> : (
        <ul className="space-y-1 text-sm">
          {found.data.matches.map((match) => (
            <li key={match.name}>
              <strong>{match.name}</strong> — {match.osPlatform || '?'}, {match.onboardingStatus || '?'}, {match.healthStatus || '?'}.{' '}
              {match.included ? t('inventory.connector.lookupIncluded') : t('inventory.connector.lookupExcluded', { reasons: match.excludedBecause.join('; ') })}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

function Form({ source, answer }: { source: ConnectorKey; answer: ConnectorAnswer }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const settings = answer.settings as unknown as Values;
  const [form, setForm] = useState<Values>(settings);
  // Lists are typed one per line, so the text is kept as typed until it is saved.
  const [typed, setTyped] = useState(() => Object.fromEntries(FIELDS[source].filter((field) => field.kind === 'lines').map((field) => [field.name, (settings[field.name] as string[]).join('\n')])));
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const refresh = () => void queries.invalidateQueries({ queryKey: ['inventory'] });
  const change = (changes: Values) => { setSaved(false); setForm((current) => ({ ...current, ...changes })); };
  const name = source === 'greenbone' ? 'Greenbone' : t(`inventory.sources.${source}`);
  const wanted: Values = { ...form, ...Object.fromEntries(Object.entries(typed).map(([key, value]) => [key, lines(value)])) };
  const base = `/api/inventory/connectors/${source}`;
  const save = useMutation({
    mutationFn: async () => {
      await api('PUT', base, wanted);
      for (const [slot, value] of Object.entries(secrets)) if (value) await api('PUT', `${base}/secrets/${slot}`, { value });
    },
    onSuccess: () => { setSecrets({}); setSaved(true); refresh(); },
  });
  const run = useMutation({ mutationFn: () => api('POST', `${base}/run`, {}), onSuccess: refresh });
  const test = useMutation({ mutationFn: () => api<ConnectionTest>('POST', `${base}/test`, {}) });
  const status = answer.status;
  // Reading and testing use what is saved, so they wait for the changes on screen to be saved.
  const changed = JSON.stringify(wanted) !== JSON.stringify(settings) || Object.values(secrets).some(Boolean);
  const label = (field: string) => t([`inventory.connector.fields.${source}.${field}`, `inventory.connector.fields.${field}`]);
  const hint = (field: string) => t([`inventory.connector.hints.${source}.${field}`, `inventory.connector.hints.${field}`]);
  const choice = (value: string) => t(`inventory.connector.choices.${value}`, { defaultValue: value });
  const detail = (key: string, count: number) => {
    const [kind, rest] = key.split(':');
    return `${t(`inventory.connector.detail.${kind}`, { defaultValue: kind })}${rest ? ` ${rest}` : ''}: ${count}`;
  };

  const tried = test.data?.technical;
  const control = (field: FieldSpec) => {
    if (field.show && !field.show(form)) return null;
    const value = form[field.name];
    switch (field.kind) {
      case 'text':
        return <Field key={field.name} label={label(field.name)} hint={field.hint ? hint(field.name) : undefined} autoComplete="off" value={String(value)} onChange={(event) => change({ [field.name]: event.target.value })} />;
      case 'number':
        return <Field key={field.name} label={label(field.name)} type="number" min={1} max={65535} value={String(value)} onChange={(event) => change({ [field.name]: Number(event.target.value) })} />;
      case 'select':
        return (
          <Select key={field.name} label={label(field.name)} value={String(value)} onChange={(event) => change({ [field.name]: event.target.value })}>
            {field.options.map((option) => <option key={option} value={option}>{choice(option)}</option>)}
          </Select>
        );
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
            {field.choices.map((option) => (
              <label key={option} className="mr-3 inline-flex items-center gap-1">
                <input type="checkbox" checked={chosen.includes(option)} onChange={(event) => change({ [field.name]: event.target.checked ? [...chosen, option] : chosen.filter((entry) => entry !== option) })} />
                {choice(option)}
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
          {FIELDS[source].filter((field) => !OPTIONAL.includes(field.kind)).map(control)}
          {SECRET_FIELDS[source].filter((entry) => !entry.show || entry.show(form)).map((entry) => {
            const known = answer.secrets.includes(entry.slot);
            const label = t(`inventory.connector.secrets.${source}.${entry.slot}`);
            const hint = t(known ? 'inventory.connector.secretKept' : 'inventory.connector.secretNone');
            const set = (value: string) => { setSaved(false); setSecrets({ ...secrets, [entry.slot]: value }); };
            return entry.multiline?.(form)
              ? <div key={entry.slot}><TextArea label={label} rows={4} autoComplete="off" value={secrets[entry.slot] ?? ''} onChange={(event) => set(event.target.value)} /><p className="text-sm opacity-80">{hint}</p></div>
              : <Field key={entry.slot} label={label} hint={hint} type="password" autoComplete="new-password" value={secrets[entry.slot] ?? ''} onChange={(event) => set(event.target.value)} />;
          })}
        </div>
        {FIELDS[source].some((field) => OPTIONAL.includes(field.kind) && (!field.show || field.show(form))) && (
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">{t('inventory.connector.optional')}</summary>
            <div className="grid gap-3 pt-3 sm:grid-cols-2">{FIELDS[source].filter((field) => OPTIONAL.includes(field.kind)).map(control)}</div>
          </details>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={save.isPending}>{t('inventory.connector.save', { name })}</Button>
          {source !== 'ad' && <Button variant="secondary" disabled={changed || test.isPending} onClick={() => test.mutate()}>{t('inventory.connector.test', { name })}</Button>}
          <Button variant="secondary" disabled={!settings.enabled || changed || run.isPending || status?.state === 'queued'} onClick={() => run.mutate()}>{t('inventory.connector.run', { name })}</Button>
        </div>
      </form>
      <Problem error={save.error ?? run.error ?? test.error} />
      {saved && <Notice tone="success">{t('inventory.saved')}</Notice>}
      {test.data && (test.data.ok
        ? <Notice tone="success">{t(source === 'greenbone' ? 'inventory.connector.testOkScanner' : 'inventory.connector.testOk', { count: test.data.count, version: test.data.version, sample: test.data.sample.join(', ') })}</Notice>
        : <Notice tone="error">{t('inventory.connector.testFailed', { reason: t(`inventory.errors.${test.data.error}`, { defaultValue: test.data.error }) })}</Notice>)}
      {tried && (
        <Notice tone={tried.error || !tried.found.length ? 'error' : 'info'}>
          <p>{tried.error ? t('inventory.connector.technicalFailed', { device: tried.device, reason: tried.error }) : t(tried.found.length ? 'inventory.connector.technicalFound' : 'inventory.connector.technicalNothing', { device: tried.device, found: tried.found.map((datum) => t(`inventory.templates.data.${datum}`)).join(', ') })}</p>
          {tried.names.length > 0 && <details className="text-sm"><summary className="cursor-pointer font-medium">{t('inventory.connector.technicalNames')}</summary><p className="break-words pt-1">{tried.names.join(', ')}</p></details>}
        </Notice>
      )}
      {status?.technicalError && <Notice tone="error">{t('inventory.connector.technicalStatus', { reason: t(`inventory.errors.${status.technicalError}`, { defaultValue: status.technicalError }) })}</Notice>}
      {status?.state === 'queued' && <Notice tone="info">{t('inventory.connector.queued')}</Notice>}
      {status?.state === 'ok' && <p className="text-sm">{t(source === 'greenbone' ? 'inventory.connector.okReports' : 'inventory.connector.ok', { count: status.count, when: when(status.at, i18n.language) })}</p>}
      {status?.state === 'failed' && <Notice tone="error">{t('inventory.connector.failed', { when: when(status.at, i18n.language), reason: t(`inventory.errors.${status.error}`, { defaultValue: status.error }) })}</Notice>}
      {status?.details && Object.keys(status.details).length > 0 && <p className="text-sm opacity-80">{Object.entries(status.details).map(([key, count]) => detail(key, count)).join(' · ')}</p>}
      {source === 'defender' && <Lookup />}
    </Card>
  );
}

const useConnector = (source: ConnectorKey) => useQuery({
  queryKey: ['inventory', 'connector', source],
  queryFn: () => api<ConnectorAnswer>('GET', `/api/inventory/connectors/${source}`),
  refetchInterval: (query) => (query.state.data?.status?.state === 'queued' ? 3000 : false),
});

/** One system as a button: its name, and whether it is on, off or failing. */
function Choice({ source, pressed, onClick }: { source: ConnectorKey; pressed: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  const { data } = useConnector(source);
  const state = !data ? null : !(data.settings as unknown as Values).enabled ? 'off' : data.status?.state === 'failed' ? 'failed' : 'on';
  return (
    <ChoiceTile icon={source === 'greenbone' || source === 'sophos' || source === 'defender' ? 'shield' : 'server'} pressed={pressed} onClick={onClick}>
      <strong className="block">{source === 'greenbone' ? 'Greenbone' : t(`inventory.sources.${source}`)}</strong>{' '}
      {state && <Badge tone={state === 'on' ? 'ok' : state === 'failed' ? 'bad' : 'neutral'}>{t(`inventory.connector.states.${state}`)}</Badge>}
    </ChoiceTile>
  );
}

function Connector({ source }: { source: ConnectorKey }) {
  const answer = useConnector(source);
  if (!answer.data) return <Problem error={answer.error} />;
  // Saved values replace what the form started with.
  return <Form key={JSON.stringify(answer.data.settings)} source={source} answer={answer.data} />;
}

export function Connectors() {
  const { t } = useTranslation();
  const [source, setSource] = useState<ConnectorKey>(CONNECTORS[0]);
  return (
    <>
      <datalist id="inventory-days">{[0, 7, 30, 60, 90].map((day) => <option key={day} value={day} />)}</datalist>
      <p className="text-sm opacity-80">{t('inventory.connector.pick')}</p>
      <div role="group" aria-label={t('inventory.sections.systems')} className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
        {CONNECTORS.map((key) => <Choice key={key} source={key} pressed={key === source} onClick={() => setSource(key)} />)}
      </div>
      <Connector key={source} source={source} />
    </>
  );
}
