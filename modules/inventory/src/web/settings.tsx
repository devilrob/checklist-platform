import { api, Button, Card, Field, Notice, Page, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BUCKETS, EXPECTED_COLUMNS, type ExpectedColumn, MATRIX_KEYS, NOTE_ISSUES, type Settings } from '../model.js';
import { Problem, Tabs } from './common.js';
import { ActiveDirectoryConnector } from './connectors.js';

const PATTERN_KINDS = ['laptop', 'workstation', 'server', 'pos'] as const;

function Form({ initial }: { initial: Settings }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState(initial);
  const [patterns, setPatterns] = useState(() => Object.fromEntries(PATTERN_KINDS.map((kind) => [kind, initial.hostnamePatterns[kind].join('\n')])) as Record<(typeof PATTERN_KINDS)[number], string>);
  const [saved, setSaved] = useState(false);
  const change = (changes: Partial<Settings>) => { setSaved(false); setForm((current) => ({ ...current, ...changes })); };
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/inventory/settings', {
      ...form, hostnamePatterns: Object.fromEntries(PATTERN_KINDS.map((kind) => [kind, patterns[kind].split('\n').map((line) => line.trim()).filter(Boolean)])),
    }),
    onSuccess: () => { setSaved(true); void queries.invalidateQueries({ queryKey: ['inventory'] }); },
  });
  const policy = (changes: Partial<Settings['notes']>) => change({ notes: { ...form.notes, ...changes } });
  const rules = (changes: Partial<Settings['vulnerabilities']>) => change({ vulnerabilities: { ...form.vulnerabilities, ...changes } });
  const toggle = (key: (typeof MATRIX_KEYS)[number], column: ExpectedColumn, value: boolean) => change({ expectations: { ...form.expectations, [key]: { ...form.expectations[key], [column]: value } } });
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <Card title={t('inventory.expectations')}>
        <p className="text-sm opacity-80">{t('inventory.expectationsHelp')}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr><th scope="col">{t('inventory.kind')}</th>{EXPECTED_COLUMNS.map((column) => <th key={column} scope="col">{t(`inventory.columns.${column}`)}</th>)}</tr></thead>
            <tbody>
              {MATRIX_KEYS.map((key) => (
                <tr key={key}>
                  <th scope="row" className="font-normal">{t(`inventory.kinds.${key}`)}</th>
                  {EXPECTED_COLUMNS.map((column) => (
                    <td key={column}><input type="checkbox" aria-label={`${t(`inventory.kinds.${key}`)}: ${t(`inventory.columns.${column}`)}`} checked={form.expectations[key][column]} onChange={(event) => toggle(key, column, event.target.checked)} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title={t('inventory.patterns')}>
        <p className="text-sm opacity-80">{t('inventory.patternsHelp')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {PATTERN_KINDS.map((kind) => <TextArea key={kind} label={t(`inventory.patternKinds.${kind}`)} rows={3} value={patterns[kind]} onChange={(event) => { setSaved(false); setPatterns({ ...patterns, [kind]: event.target.value }); }} />)}
        </div>
      </Card>
      <Card title={t('inventory.settingsTitle')}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('inventory.staleDays')} type="number" min={1} max={3650} value={form.staleDays} onChange={(event) => change({ staleDays: Number(event.target.value) })} />
          <Field label={t('inventory.retentionDays')} hint={t('inventory.retentionHelp')} type="number" min={7} max={3650} value={form.retentionDays} onChange={(event) => change({ retentionDays: Number(event.target.value) })} />
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.includeIntuneOnly} onChange={(event) => change({ includeIntuneOnly: event.target.checked })} />{t('inventory.includeIntuneOnly')}</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.includeDefenderOnly} onChange={(event) => change({ includeDefenderOnly: event.target.checked })} />{t('inventory.includeDefenderOnly')}</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.workbook.actionSheets} onChange={(event) => change({ workbook: { ...form.workbook, actionSheets: event.target.checked } })} />{t('inventory.workbookActions')}</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.workbook.debug} onChange={(event) => change({ workbook: { ...form.workbook, debug: event.target.checked } })} />{t('inventory.workbookDebug')}</label>
      </Card>
      <Card title={t('inventory.notes.policy')}>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.notes.requireBeforeReport} onChange={(event) => policy({ requireBeforeReport: event.target.checked })} />{t('inventory.notes.requireBeforeReport')}</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.notes.excludeApproved} onChange={(event) => policy({ excludeApproved: event.target.checked })} />{t('inventory.notes.excludeApproved')}</label>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['required', 'priority'] as const).map((list) => (
            <fieldset key={list}>
              <legend className="text-sm font-medium">{t(`inventory.notes.${list}List`)}</legend>
              {NOTE_ISSUES.map((issue) => (
                <label key={issue} className="flex items-center gap-2">
                  <input type="checkbox" aria-label={`${t(`inventory.notes.${list}List`)}: ${t(`inventory.notes.issues.${issue}`)}`} checked={form.notes[list].includes(issue)} onChange={(event) => policy({ [list]: event.target.checked ? [...form.notes[list], issue] : form.notes[list].filter((entry) => entry !== issue) })} />
                  {t(`inventory.notes.issues.${issue}`)}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {(['intune', 'mdr', 'ipReadiness'] as const).map((key) => <Field key={key} label={t(`inventory.notes.thresholds.${key}`)} type="number" min={0} max={100} value={form.notes.thresholds[key]} onChange={(event) => policy({ thresholds: { ...form.notes.thresholds, [key]: Number(event.target.value) } })} />)}
        </div>
      </Card>
      <Card title={t('inventory.vulns.settings')}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t('inventory.vulns.minQod')} type="number" min={0} max={100} value={form.vulnerabilities.minQod} onChange={(event) => rules({ minQod: Number(event.target.value) })} />
          <Field label={t('inventory.vulns.confirmations')} type="number" min={1} max={10} value={form.vulnerabilities.confirmations} onChange={(event) => rules({ confirmations: Number(event.target.value) })} />
          <Field label={t('inventory.vulns.warnPercent')} type="number" min={1} max={99} value={form.vulnerabilities.warnPercent} onChange={(event) => rules({ warnPercent: Number(event.target.value) })} />
          <Field label={t('inventory.vulns.riskMaxDays')} type="number" min={1} max={3650} value={form.vulnerabilities.riskMaxDays} onChange={(event) => rules({ riskMaxDays: Number(event.target.value) })} />
        </div>
        <p className="text-sm font-medium">{t('inventory.vulns.slaDays')}</p>
        <div className="grid gap-3 sm:grid-cols-4">
          {BUCKETS.map((bucket) => <Field key={bucket} label={t(`inventory.vulns.buckets.${bucket}`)} type="number" min={1} max={3650} value={form.vulnerabilities.slaDays[bucket]} onChange={(event) => rules({ slaDays: { ...form.vulnerabilities.slaDays, [bucket]: Number(event.target.value) } })} />)}
        </div>
      </Card>
      <Problem error={save.error} />
      {saved && <Notice tone="success">{t('inventory.saved')}</Notice>}
      <Button type="submit" disabled={save.isPending}>{t('inventory.save')}</Button>
    </form>
  );
}

export function SettingsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const settings = useQuery({ queryKey: ['inventory', 'settings'], queryFn: () => api<Settings>('GET', '/api/inventory/settings') });
  return (
    <Page title={t('inventory.title')}>
      <Tabs permissions={permissions} current="/inventory/settings" />
      <Problem error={settings.error} />
      {settings.data && <Form initial={settings.data} />}
      <ActiveDirectoryConnector />
    </Page>
  );
}
