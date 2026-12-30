import { api, Boxes, Button, Card, Field, Notice, Page, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Connection, Preview, Rules } from '../model.js';
import { Problem, Tabs } from './common.js';

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function ConnectionForm({ initial, permissions }: { initial: Connection | null; permissions: string[] }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState({ url: initial?.url ?? '', verifyTls: initial?.verifyTls ?? true, ca: initial?.ca ?? '', token: '' });
  // Trying it is part of saving: a wrong token would only be seen at the next check.
  const test = useMutation({
    mutationFn: async () => {
      const preview = await api<Preview>('POST', '/api/network/rules/preview', await api<Rules>('GET', '/api/network/rules'));
      if (permissions.includes('network.check')) await api('POST', '/api/network/checks');
      return preview;
    },
    onSettled: () => queries.invalidateQueries({ queryKey: ['network'] }),
  });
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/network/connection', { url: form.url, verifyTls: form.verifyTls, ca: form.ca, ...(form.token && { token: form.token }) }),
    onSuccess: () => {
      setForm((current) => ({ ...current, token: '' }));
      test.mutate();
    },
  });
  const change = (changes: Partial<typeof form>) => {
    save.reset();
    test.reset();
    setForm((current) => ({ ...current, ...changes }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <Card title={t('network.connection')}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t('network.address')} type="url" required placeholder="https://librenms.example.com" value={form.url} onChange={(e) => change({ url: e.target.value })} />
        <Field label={t('network.token')} type="password" autoComplete="off" value={form.token} onChange={(e) => change({ token: e.target.value })}
          hint={initial?.tokenConfigured ? t('network.tokenKept') : t('network.tokenHint')} />
        <Check label={t('network.verifyTls')} checked={form.verifyTls} onChange={(verifyTls) => change({ verifyTls })} />
        <details open={Boolean(initial?.ca)}>
          <summary className="cursor-pointer text-sm font-medium">{t('network.privateCa')}</summary>
          <div className="pt-2"><TextArea label={t('network.ca')} rows={3} value={form.ca} onChange={(e) => change({ ca: e.target.value })} /></div>
        </details>
        <Problem error={save.error} />
        {test.error && <><Notice tone="info">{t('network.savedNotConnected')}</Notice><Problem error={test.error} /></>}
        {test.data && <Notice tone="success">{t('network.connected', { count: test.data.listed })} <Link to="/network" className="font-medium underline">{t('network.see')}</Link></Notice>}
        <Button type="submit" busy={save.isPending || test.isPending}>{t('network.saveAndTry')}</Button>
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
    onSuccess: () => queries.invalidateQueries({ queryKey: ['network'] }),
  });
  const touched = () => {
    save.reset();
    preview.reset();
  };
  const change = (changes: Partial<Rules>) => {
    touched();
    setValue((current) => ({ ...current, ...changes }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <Card title={t('network.rules')}>
      <form onSubmit={submit} className="space-y-3">
        <Check label={t('network.includeSwitches')} checked={value.includeSwitches} onChange={(includeSwitches) => change({ includeSwitches })} />
        <Check label={t('network.includeFirewalls')} checked={value.includeFirewalls} onChange={(includeFirewalls) => change({ includeFirewalls })} />
        <Field label={t('network.fields.powerDeviceGroup')} hint={t('network.powerGroupHint')} value={value.powerDeviceGroup} onChange={(e) => change({ powerDeviceGroup: e.target.value })} />
        <div className="grid items-end gap-3 sm:grid-cols-3">
          {NUMBERS.map(([key, min, max]) => (
            <Field key={key} label={t(`network.fields.${key}`)} type="number" min={min} max={max} step={key === 'availabilityThresholdPct' ? 0.01 : 1}
              required value={value[key]} onChange={(e) => change({ [key]: Number(e.target.value) })} />
          ))}
        </div>
        <details>
          <summary className="cursor-pointer text-sm font-medium">{t('network.advanced')}</summary>
          <p className="py-2 text-sm opacity-80">{t('network.advancedHelp')}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {LISTS.map((key) => (
              <TextArea key={key} label={t(`network.fields.${key}`)} rows={3} value={texts[key]} onChange={(e) => { touched(); setTexts({ ...texts, [key]: e.target.value }); }} />
            ))}
          </div>
        </details>
        <Problem error={save.error ?? preview.error} />
        {save.isSuccess && <Notice tone="success">{t('network.saved')}</Notice>}
        {preview.data && (
          <div role="status" className="space-y-2 rounded-md border border-slate-300 p-3 text-sm dark:border-slate-700">
            <p className="font-medium">{t('network.previewResult', { included: preview.data.included, listed: preview.data.listed })}</p>
            <ul className="max-h-64 list-disc space-y-1 overflow-y-auto pl-5">
              {preview.data.devices.filter((device) => device.role !== 'excluded').map((device) => <li key={`${device.id}-${device.hostname}`}>{device.name || device.hostname} <span className="opacity-80">({t(`network.rule.${device.rule}`)})</span></li>)}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" busy={save.isPending}>{t('network.save')}</Button>
          <Button variant="secondary" onClick={() => preview.mutate()} busy={preview.isPending}>{t('network.preview')}</Button>
        </div>
      </form>
    </Card>
  );
}

export function SettingsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const connection = useQuery({ queryKey: ['network', 'connection'], queryFn: () => api<Connection | null>('GET', '/api/network/connection') });
  const rules = useQuery({ queryKey: ['network', 'rules'], queryFn: () => api<Rules>('GET', '/api/network/rules') });
  return (
    <Page wide title={t('network.title')}>
      <Tabs permissions={permissions} current="/network/settings" />
      <Problem error={connection.error ?? rules.error} />
      <Boxes name="network.settings" className="grid items-start gap-4 lg:grid-cols-2">
        {connection.isSuccess && <ConnectionForm initial={connection.data} permissions={permissions} />}
        {rules.data && <RulesForm initial={rules.data} />}
      </Boxes>
    </Page>
  );
}
