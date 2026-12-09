import { api, Button, Card, Field, Notice, Page, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Connection, Preview, Rules } from '../model.js';
import { Problem } from './common.js';
import { DeviceList } from './devices.js';

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function ConnectionForm({ initial }: { initial: Connection | null }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [url, setUrl] = useState(initial?.url ?? '');
  const [verifyTls, setVerifyTls] = useState(initial?.verifyTls ?? true);
  const [ca, setCa] = useState(initial?.ca ?? '');
  const [token, setToken] = useState('');
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/network/connection', { url, verifyTls, ca, ...(token && { token }) }),
    onSuccess: () => setToken(''),
    onSettled: () => queries.invalidateQueries({ queryKey: ['network'] }),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <Card title={t('network.connection')}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t('network.address')} type="url" required placeholder="https://librenms.example.com" value={url} onChange={(e) => setUrl(e.target.value)} />
        <Field label={t('network.token')} type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)}
          hint={initial?.tokenConfigured ? t('network.tokenKept') : t('network.tokenHint')} />
        <Check label={t('network.verifyTls')} checked={verifyTls} onChange={setVerifyTls} />
        <TextArea label={t('network.ca')} rows={3} value={ca} onChange={(e) => setCa(e.target.value)} />
        <Problem error={save.error} />
        {save.isSuccess && <Notice tone="success">{t('network.saved')}</Notice>}
        <Button type="submit">{t('network.save')}</Button>
      </form>
    </Card>
  );
}

const lines = (value: string) => value.split('\n').map((line) => line.trim()).filter(Boolean);
const LISTS = ['acceptedTypes', 'firewallPatterns', 'switchPatterns', 'excludedDeviceIds', 'excludedHostnames', 'pduNameMarkers', 'upsNameMarkers'] as const;
const NUMBERS = [['staleAfterMinutes', 1, 1440], ['availabilityThresholdPct', 1, 100], ['powerStaleMinutes', 1, 1440]] as const;

function RulesForm({ initial }: { initial: Rules }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [value, setValue] = useState(initial);
  const [texts, setTexts] = useState(() => Object.fromEntries(LISTS.map((key) => [key, initial[key].join('\n')])) as Record<(typeof LISTS)[number], string>);
  const rules = (): Rules => ({ ...value, ...Object.fromEntries(LISTS.map((key) => [key, lines(texts[key])])) });
  const preview = useMutation({ mutationFn: () => api<Preview>('POST', '/api/network/rules/preview', rules()) });
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/network/rules', rules()),
    onSettled: () => queries.invalidateQueries({ queryKey: ['network'] }),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <>
      <Card title={t('network.rules')}>
        <form onSubmit={submit} className="space-y-3">
          <Check label={t('network.includeSwitches')} checked={value.includeSwitches} onChange={(includeSwitches) => setValue({ ...value, includeSwitches })} />
          <Check label={t('network.includeFirewalls')} checked={value.includeFirewalls} onChange={(includeFirewalls) => setValue({ ...value, includeFirewalls })} />
          <p className="text-sm opacity-70">{t('network.onePerLine')}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {LISTS.map((key) => (
              <TextArea key={key} label={t(`network.fields.${key}`)} rows={3} value={texts[key]} onChange={(e) => setTexts({ ...texts, [key]: e.target.value })} />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('network.fields.powerDeviceGroup')} hint={t('network.powerGroupHint')} value={value.powerDeviceGroup}
              onChange={(e) => setValue({ ...value, powerDeviceGroup: e.target.value })} />
            {NUMBERS.map(([key, min, max]) => (
              <Field key={key} label={t(`network.fields.${key}`)} type="number" min={min} max={max} step={key === 'availabilityThresholdPct' ? 0.01 : 1}
                required value={value[key]} onChange={(e) => setValue({ ...value, [key]: Number(e.target.value) })} />
            ))}
          </div>
          <Problem error={save.error ?? preview.error} />
          {save.isSuccess && <Notice tone="success">{t('network.saved')}</Notice>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit">{t('network.save')}</Button>
            <Button variant="secondary" onClick={() => preview.mutate()} disabled={preview.isPending}>{t('network.preview')}</Button>
          </div>
        </form>
      </Card>
      {preview.data && (
        <Card title={t('network.previewResult', { included: preview.data.included, listed: preview.data.listed })}>
          <DeviceList devices={preview.data.devices} />
        </Card>
      )}
    </>
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const connection = useQuery({ queryKey: ['network', 'connection'], queryFn: () => api<Connection | null>('GET', '/api/network/connection') });
  const rules = useQuery({ queryKey: ['network', 'rules'], queryFn: () => api<Rules>('GET', '/api/network/rules') });
  return (
    <Page title={t('network.settings')}>
      <Link to="/network" className="underline">{t('network.back')}</Link>
      <Problem error={connection.error ?? rules.error} />
      {connection.isSuccess && <ConnectionForm initial={connection.data} />}
      {rules.data && <RulesForm initial={rules.data} />}
    </Page>
  );
}
