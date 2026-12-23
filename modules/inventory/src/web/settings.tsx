import { api, Button, Card, Field, Notice, Page, SectionNav, TextArea, Select } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SCOPES, type ScopeKey as Scope } from '../scanner-health.js';
import { excludeInfrastructure, groupState, requireAllManaged, setGroup, SIMPLE_GROUP_NAMES } from '../matrix-groups.js';
import { REPORT_PROFILES, REPORT_SECTIONS } from '../model.js';
import { BUCKETS, EXPECTED_COLUMNS, type ExpectedColumn, MATRIX_KEYS, NOTE_ISSUES, type Settings } from '../model.js';
import { Problem, Tabs } from './common.js';
import { Connectors } from './connectors.js';

const PATTERN_KINDS = ['laptop', 'workstation', 'server', 'pos'] as const;

function Form({ initial, section }: { initial: Settings; section: string }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState(initial);
  const [patterns, setPatterns] = useState(() => Object.fromEntries(PATTERN_KINDS.map((kind) => [kind, initial.hostnamePatterns[kind].join('\n')])) as Record<(typeof PATTERN_KINDS)[number], string>);
  const [saved, setSaved] = useState(false);
  const [recipients, setRecipients] = useState(initial.report.recipients.join('\n'));
  const [advanced, setAdvanced] = useState(false);
  const [cc, setCc] = useState((initial.report.cc ?? []).join('\n'));
  const change = (changes: Partial<Settings>) => { setSaved(false); setForm((current) => ({ ...current, ...changes })); };
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/inventory/settings', {
      ...form, report: { ...form.report, recipients: recipients.split(/[\s,;]+/).filter(Boolean), cc: cc.split(/[\s,;]+/).filter(Boolean) }, hostnamePatterns: Object.fromEntries(PATTERN_KINDS.map((kind) => [kind, patterns[kind].split('\n').map((line) => line.trim()).filter(Boolean)])),
    }),
    onSuccess: () => { setSaved(true); void queries.invalidateQueries({ queryKey: ['inventory'] }); },
  });
  const report = (changes: Partial<Settings['report']>) => change({ report: { ...form.report, ...changes } });
  const policy = (changes: Partial<Settings['notes']>) => change({ notes: { ...form.notes, ...changes } });
  const rules = (changes: Partial<Settings['vulnerabilities']>) => change({ vulnerabilities: { ...form.vulnerabilities, ...changes } });
  const toggle = (key: (typeof MATRIX_KEYS)[number], column: ExpectedColumn, value: boolean) => change({ expectations: { ...form.expectations, [key]: { ...form.expectations[key], [column]: value } } });
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      {section === 'rules' && (
        <>
      <Card title={t('inventory.expectations')}>
        <p className="text-sm opacity-80">{t('inventory.expectationsHelp')}</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={advanced} onChange={(event) => setAdvanced(event.target.checked)} />{t('inventory.simple.advanced')}</label>
        {!advanced && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => change({ expectations: requireAllManaged(form.expectations) })}>{t('inventory.simple.requireAll')}</Button>
            <Button type="button" variant="secondary" onClick={() => change({ expectations: excludeInfrastructure(form.expectations) })}>{t('inventory.simple.noInfra')}</Button>
          </div>
        )}
        {!advanced && (
          <table className="w-full text-left">
            <thead><tr><th scope="col">{t('inventory.kind')}</th>{EXPECTED_COLUMNS.map((column) => <th key={column} scope="col">{t(`inventory.columns.${column}`)}</th>)}</tr></thead>
            <tbody>
              {SIMPLE_GROUP_NAMES.map((group) => (
                <tr key={group}>
                  <th scope="row" className="font-normal">{t(`inventory.simple.groups.${group}`)}</th>
                  {EXPECTED_COLUMNS.map((column) => (
                    <td key={column}><input type="checkbox" aria-label={`${t(`inventory.simple.groups.${group}`)}: ${t(`inventory.columns.${column}`)}`} checked={groupState(form.expectations, group, column)} onChange={(event) => change({ expectations: setGroup(form.expectations, group, column, event.target.checked) })} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className={advanced ? 'overflow-x-auto' : 'hidden'}>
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
        <p className="text-sm" role="status">{PATTERN_KINDS.map((kind) => `${t(`inventory.patternKinds.${kind}`)}: ${patterns[kind].split('\n').filter((line) => line.trim()).length}`).join(' · ')}</p>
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
        </>
      )}
      {section === 'report' && (
        <>
      <Card title={t('inventory.runs.settingsTitle')}>
        <p className="text-sm opacity-80">{t('inventory.runs.settingsHelp')}</p>
        <TextArea label={t('inventory.runs.recipients')} rows={2} value={recipients} onChange={(event) => { setSaved(false); setRecipients(event.target.value); }} />
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.report.attach} onChange={(event) => report({ attach: event.target.checked })} />{t('inventory.runs.attach')}</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.report.autoSend} onChange={(event) => report({ autoSend: event.target.checked })} />{t('inventory.runs.autoSend')}</label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('inventory.runs.maxMb')} type="number" min={1} max={25} value={form.report.maxAttachmentMb} onChange={(event) => report({ maxAttachmentMb: Number(event.target.value) })} />
          <Field label={t('inventory.runs.dayOfMonth')} hint={t('inventory.runs.dayHint')} type="number" min={1} max={28} value={form.report.dayOfMonth} onChange={(event) => report({ dayOfMonth: Number(event.target.value) })} />
        </div>
        <TextArea label={t('inventory.runs.cc')} rows={2} value={cc} onChange={(event) => { setSaved(false); setCc(event.target.value); }} />
        <Field label={t('inventory.runs.subject')} value={form.report.subject} onChange={(event) => report({ subject: event.target.value })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label={t('inventory.runs.profile')} value={form.report.profile} onChange={(event) => report({ profile: event.target.value as Settings['report']['profile'] })}>
            {REPORT_PROFILES.map((name) => <option key={name} value={name}>{t(`inventory.runs.profiles.${name}`)}</option>)}
          </Select>
          <Field label={t('inventory.runs.topOpenLimit')} type="number" min={1} max={25} value={form.report.topOpenLimit} onChange={(event) => report({ topOpenLimit: Number(event.target.value) })} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.report.link} onChange={(event) => report({ link: event.target.checked })} />{t('inventory.runs.link')}</label>
          <Field label={t('inventory.runs.publicBaseUrl')} type="url" value={form.report.publicBaseUrl} onChange={(event) => report({ publicBaseUrl: event.target.value })} />
        </div>
        {form.report.profile === 'custom' && <p className="text-sm font-medium">{t('inventory.runs.sections')}</p>}
        <div className={form.report.profile === 'custom' ? 'flex flex-wrap gap-4' : 'hidden'}>
          {REPORT_SECTIONS.map((section) => (
            <label key={section} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.report.sections[section]} onChange={(event) => report({ sections: { ...form.report.sections, [section]: event.target.checked } })} />{t(`inventory.runs.sectionNames.${section}`)}</label>
          ))}
        </div>
        <MailTools />
      </Card>
        </>
      )}
      {section === 'vulnerabilities' && (
        <>
      <Card title={t('inventory.vulns.settings')}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t('inventory.vulns.minQod')} type="number" min={0} max={100} value={form.vulnerabilities.minQod} onChange={(event) => rules({ minQod: Number(event.target.value) })} />
          <Field label={t('inventory.vulns.confirmations')} type="number" min={1} max={10} value={form.vulnerabilities.confirmations} onChange={(event) => rules({ confirmations: Number(event.target.value) })} />
          <Field label={t('inventory.vulns.warnPercent')} type="number" min={1} max={99} value={form.vulnerabilities.warnPercent} onChange={(event) => rules({ warnPercent: Number(event.target.value) })} />
          <Field label={t('inventory.vulns.riskMaxDays')} type="number" min={1} max={3650} value={form.vulnerabilities.riskMaxDays} onChange={(event) => rules({ riskMaxDays: Number(event.target.value) })} />
        </div>
        <p className="text-sm font-medium">{t('inventory.vulns.evidenceDays')}</p>
        <div className="grid gap-3 sm:grid-cols-5">
          {SCOPES.map((scope) => <Field key={scope} label={t(`inventory.vulns.scopes.${scope}`)} type="number" min={1} max={3650} value={form.vulnerabilities.evidenceDays[scope]} onChange={(event) => rules({ evidenceDays: { ...form.vulnerabilities.evidenceDays, [scope]: Number(event.target.value) } })} />)}
        </div>
        <p className="text-sm font-medium">{t('inventory.vulns.scannerHealth')}</p>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label={t('inventory.vulns.dropPercent')} type="number" min={1} max={99} value={form.vulnerabilities.scannerHealth.dropPercent} onChange={(event) => rules({ scannerHealth: { ...form.vulnerabilities.scannerHealth, dropPercent: Number(event.target.value) } })} />
          <Field label={t('inventory.vulns.dropHosts')} type="number" min={1} max={100000} value={form.vulnerabilities.scannerHealth.dropHosts} onChange={(event) => rules({ scannerHealth: { ...form.vulnerabilities.scannerHealth, dropHosts: Number(event.target.value) } })} />
          <Field label={t('inventory.vulns.healthHistory')} type="number" min={1} max={20} value={form.vulnerabilities.scannerHealth.history} onChange={(event) => rules({ scannerHealth: { ...form.vulnerabilities.scannerHealth, history: Number(event.target.value) } })} />
          <Field label={t('inventory.vulns.durationFactor')} type="number" min={2} max={20} value={form.vulnerabilities.scannerHealth.durationFactor} onChange={(event) => rules({ scannerHealth: { ...form.vulnerabilities.scannerHealth, durationFactor: Number(event.target.value) } })} />
        </div>
        <TaskScopes value={form.vulnerabilities.taskScopes ?? {}} onChange={(taskScopes) => rules({ taskScopes })} />
        <p className="text-sm font-medium">{t('inventory.vulns.slaDays')}</p>
        <div className="grid gap-3 sm:grid-cols-4">
          {BUCKETS.map((bucket) => <Field key={bucket} label={t(`inventory.vulns.buckets.${bucket}`)} type="number" min={1} max={3650} value={form.vulnerabilities.slaDays[bucket]} onChange={(event) => rules({ slaDays: { ...form.vulnerabilities.slaDays, [bucket]: Number(event.target.value) } })} />)}
        </div>
      </Card>
        </>
      )}
      <Problem error={save.error} />
      {saved && <Notice tone="success">{t('inventory.saved')}</Notice>}
      <div className="sticky bottom-0 border-t border-slate-200 bg-slate-50/95 py-3 dark:border-slate-800 dark:bg-slate-950/95">
        <Button type="submit" disabled={save.isPending}>{t('inventory.save')}</Button>
      </div>
    </form>
  );
}

/** The message as it would go, and one short message to one address to try the mail settings. */
function MailTools() {
  const { t } = useTranslation();
  const [to, setTo] = useState('');
  const preview = useMutation({ mutationFn: () => api<{ subject: string; to: string[]; body: string }>('POST', '/api/inventory/report-runs/email-preview') });
  const test = useMutation({ mutationFn: () => api('POST', '/api/inventory/report-runs/test-email', { to }) });
  return (
    <div className="space-y-2">
      <Button variant="secondary" onClick={() => preview.mutate()} disabled={preview.isPending}>{t('inventory.runs.preview')}</Button>
      {preview.data && <div><p className="text-sm font-medium">{preview.data.subject} → {preview.data.to.join(', ') || '—'}</p><pre className="whitespace-pre-wrap text-sm">{preview.data.body}</pre></div>}
      <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field label={t('inventory.runs.testTo')} type="email" value={to} onChange={(event) => setTo(event.target.value)} />
        <Button variant="secondary" onClick={() => test.mutate()} disabled={!to || test.isPending}>{t('inventory.runs.test')}</Button>
      </div>
      <Problem error={preview.error ?? test.error} />
      {test.isSuccess && <Notice tone="success">{t('inventory.runs.testAsked')}</Notice>}
    </div>
  );
}

/** Which kind of device each scan task covers: by default the one most of its hosts are, or the one pinned here. */
function TaskScopes({ value, onChange }: { value: Record<string, Scope>; onChange: (next: Record<string, Scope>) => void }) {
  const { t } = useTranslation();
  const view = useQuery({ queryKey: ['inventory', 'coverage-tasks'], queryFn: () => api<Record<'scanners' | 'leftOut', { taskId: string; taskName: string; scope: Scope }[]>>('GET', '/api/inventory/vulnerabilities/coverage') });
  // Every task can be told its kind, scanned this month or not.
  const tasks = [...(view.data?.scanners ?? []), ...(view.data?.leftOut ?? [])];
  if (!tasks.length) return null;
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{t('inventory.vulns.taskScopes')}</p>
      <p className="text-sm opacity-80">{t('inventory.vulns.taskScopesHelp')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {tasks.map((task) => (
          <Select key={task.taskId} label={task.taskName || task.taskId} value={value[task.taskId] ?? ''} onChange={(event) => {
            const rest = Object.fromEntries(Object.entries(value).filter(([id]) => id !== task.taskId));
            onChange(event.target.value ? { ...rest, [task.taskId]: event.target.value as Scope } : rest);
          }}>
            <option value="">{t('inventory.vulns.automatic')}{value[task.taskId] ? '' : ` (${t(`inventory.vulns.scopes.${task.scope}`)})`}</option>
            {SCOPES.map((scope) => <option key={scope} value={scope}>{t(`inventory.vulns.scopes.${scope}`)}</option>)}
          </Select>
        ))}
      </div>
    </div>
  );
}

const RESET_PARTS = ['classification', 'expectations', 'notes', 'vulnerabilities'] as const;
interface Tested { assetClass: string; subClass: string; matrixKey: string; evidence: string; expected: ExpectedColumn[] }

/** Back to the factory values, one part at a time, and a way to see what the saved rules do to one device. */
function Defaults({ onReset }: { onReset: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [asking, setAsking] = useState<(typeof RESET_PARTS)[number] | null>(null);
  const [probe, setProbe] = useState({ type: '', os: '', name: '' });
  const reset = useMutation({
    mutationFn: (part: string) => api('POST', '/api/inventory/settings/reset', { part }),
    onSuccess: () => { setAsking(null); void queries.invalidateQueries({ queryKey: ['inventory'] }); onReset(); },
  });
  const exported = useMutation({
    mutationFn: () => api<object>('GET', '/api/inventory/settings/classification.json'),
    onSuccess: (rules) => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(rules, null, 2)], { type: 'application/json' }));
      link.download = 'inventory-classification.json';
      link.click();
      URL.revokeObjectURL(link.href);
    },
  });
  const imported = useMutation({
    mutationFn: async (file: File) => api('POST', '/api/inventory/settings/classification/import', JSON.parse(await file.text()) as object),
    onSuccess: () => { void queries.invalidateQueries({ queryKey: ['inventory'] }); onReset(); },
  });
  const test = useMutation({ mutationFn: () => api<Tested>('POST', '/api/inventory/settings/test-classification', probe) });
  return (
    <Card title={t('inventory.defaults.title')}>
      <p className="text-sm opacity-80">{t('inventory.defaults.help')}</p>
      <div className="flex flex-wrap gap-2">
        {RESET_PARTS.map((part) => <Button key={part} variant="secondary" onClick={() => setAsking(part)}>{t(`inventory.defaults.parts.${part}`)}</Button>)}
      </div>
      {asking && (
        <div className="space-y-2">
          <p>{t('inventory.defaults.confirm', { part: t(`inventory.defaults.parts.${asking}`) })}</p>
          <div className="flex gap-2">
            <Button onClick={() => reset.mutate(asking)} disabled={reset.isPending}>{t('inventory.defaults.now')}</Button>
            <Button variant="secondary" onClick={() => setAsking(null)}>{t('inventory.cancel')}</Button>
          </div>
        </div>
      )}
      <Problem error={reset.error ?? exported.error ?? imported.error} />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => exported.mutate()} disabled={exported.isPending}>{t('inventory.defaults.export')}</Button>
        <label className="text-sm">{t('inventory.defaults.import')} <input type="file" accept=".json,application/json" className="sr-only" aria-label={t('inventory.defaults.import')} onChange={(event) => { const file = event.target.files?.[0]; if (file) imported.mutate(file); event.target.value = ''; }} /><span className="ml-1 cursor-pointer underline">{t('inventory.defaults.choose')}</span></label>
        {imported.isSuccess && <span role="status" className="text-sm">{t('inventory.defaults.imported')}</span>}
      </div>
      <h3 className="font-semibold">{t('inventory.defaults.testTitle')}</h3>
      <form className="grid gap-2 sm:grid-cols-3" onSubmit={(event) => { event.preventDefault(); test.mutate(); }}>
        <Field label={t('inventory.fields.type')} value={probe.type} onChange={(event) => setProbe({ ...probe, type: event.target.value })} />
        <Field label={t('inventory.fields.os')} value={probe.os} onChange={(event) => setProbe({ ...probe, os: event.target.value })} />
        <Field label={t('inventory.defaults.deviceName')} value={probe.name} onChange={(event) => setProbe({ ...probe, name: event.target.value })} />
        <div><Button type="submit" disabled={test.isPending}>{t('inventory.defaults.test')}</Button></div>
      </form>
      <Problem error={test.error} />
      {test.data && (
        <p role="status">{t('inventory.defaults.result', {
          kind: t(`inventory.matrix.${test.data.matrixKey}`, { defaultValue: test.data.matrixKey }),
          expected: test.data.expected.length ? test.data.expected.map((column) => t(`inventory.columns.${column}`)).join(', ') : '—',
        })}</p>
      )}
    </Card>
  );
}

const SECTIONS = ['rules', 'report', 'vulnerabilities', 'systems', 'defaults'] as const;

export function SettingsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const [fresh, setFresh] = useState(0);
  const [section, setSection] = useState<(typeof SECTIONS)[number]>('rules');
  const settings = useQuery({ queryKey: ['inventory', 'settings'], queryFn: () => api<Settings>('GET', '/api/inventory/settings') });
  const canManage = permissions.includes('inventory.manage');
  const visible = SECTIONS.filter((key) => canManage || key === 'rules' || key === 'report' || key === 'vulnerabilities');
  const inForm = section === 'rules' || section === 'report' || section === 'vulnerabilities';
  return (
    <Page title={t('inventory.title')}>
      <Tabs permissions={permissions} current="/inventory/settings" />
      <Problem error={settings.error} />
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <SectionNav label={t('inventory.settings')} sections={visible.map((key) => ({ key, label: t(`inventory.sections.${key}`) }))} current={section} onChange={(key) => setSection(key as (typeof SECTIONS)[number])} />
        <div className="min-w-0 flex-1 space-y-4">
          {settings.data && inForm && <Form key={fresh} initial={settings.data} section={section} />}
          {canManage && section === 'defaults' && <Defaults onReset={() => setFresh(fresh + 1)} />}
          {canManage && section === 'systems' && <Connectors />}
        </div>
      </div>
    </Page>
  );
}
