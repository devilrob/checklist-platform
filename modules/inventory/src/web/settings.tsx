import { ACTION_SECONDARY, api, Boxes, Button, Card, Confirm, Field, FileButton, FilterFold, Notice, Page, SectionNav, Select, Table, TextArea, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { excludeInfrastructure, groupState, requireAllManaged, setGroup, SIMPLE_GROUP_NAMES } from '../matrix-groups.js';
import { BUCKETS, EXPECTED_COLUMNS, type ExpectedColumn, type Gap, MATRIX_KEYS, NOTE_ISSUES, noteIssuesOf, REPORT_PROFILES, REPORT_SECTIONS, type Settings } from '../model.js';
import { SCOPES, type ScopeKey as Scope } from '../scanner-health.js';
import { Check, Problem, Tabs, useOrigin } from './common.js';
import { Connectors } from './connectors.js';
import { ExceptionRules } from './exceptions.js';
import { ComplianceSettings } from './compliance.js';
import { StatesSettings } from './states.js';
import { OriginChoice } from './register-origin.js';
import { FileSpace } from './register-papers.js';

const PATTERN_KINDS = ['laptop', 'workstation', 'server', 'pos'] as const;
/** The sections of one form: what is typed in one stays while another is looked at, and Save keeps them all. */
const FORM_SECTIONS = ['expected', 'kinds', 'notes', 'report', 'vulnerabilities', 'other'] as const;
type FormSection = (typeof FORM_SECTIONS)[number];
const SECTIONS = ['expected', 'systems', 'kinds', 'notes', 'report', 'vulnerabilities', 'uncovered', 'origin', 'states', 'compliance', 'files', 'other'] as const;
type Section = (typeof SECTIONS)[number];
type ResetPart = 'classification' | 'expectations' | 'notes' | 'vulnerabilities';

const lines = (value: string) => value.split('\n').map((line) => line.trim()).filter(Boolean);
const addresses = (value: string) => value.split(/[\s,;]+/).filter(Boolean);

/** Back to the factory values of one part; nothing else changes. */
function Factory({ part, onReset }: { part: ResetPart; onReset: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const reset = useMutation({
    mutationFn: () => api('POST', '/api/inventory/settings/reset', { part }),
    // The form starts again only once the new values are here; before, it would show the old ones and Save would bring them back.
    onSuccess: async () => { await queries.invalidateQueries({ queryKey: ['inventory'] }); onReset(); toast('success', t('inventory.defaults.done')); },
  });
  return (
    <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
      <Confirm trigger={t('inventory.defaults.back')} title={t('inventory.defaults.confirm', { part: t(`inventory.defaults.parts.${part}`) })} confirm={t('inventory.defaults.now')} cancel={t('inventory.cancel')} busy={reset.isPending} onConfirm={() => reset.mutate()} />
      <Problem error={reset.error} />
    </div>
  );
}

function Form({ initial, section, onReset }: { initial: Settings; section: FormSection; onReset: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState(initial);
  const { alone } = useOrigin();
  // With the list kept here every device has to be registered, so there is nothing to choose about it.
  const columns = EXPECTED_COLUMNS.filter((column) => !(alone && column === 'locationLogic'));
  // Lists are typed one per line, so the text is kept as typed until it is saved.
  const [typed, setTyped] = useState(() => ({
    recipients: initial.report.recipients.join('\n'), cc: (initial.report.cc ?? []).join('\n'),
    laptop: initial.hostnamePatterns.laptop.join('\n'), workstation: initial.hostnamePatterns.workstation.join('\n'), server: initial.hostnamePatterns.server.join('\n'), pos: initial.hostnamePatterns.pos.join('\n'),
  }));
  const [advanced, setAdvanced] = useState(false);
  const [changed, setChanged] = useState(false);
  const save = useMutation({
    mutationFn: () => api('PUT', '/api/inventory/settings', {
      ...form, report: { ...form.report, recipients: addresses(typed.recipients), cc: addresses(typed.cc) },
      hostnamePatterns: { laptop: lines(typed.laptop), workstation: lines(typed.workstation), server: lines(typed.server), pos: lines(typed.pos) },
    }),
    onSuccess: () => { setChanged(false); void queries.invalidateQueries({ queryKey: ['inventory'] }); },
  });
  const touch = () => { save.reset(); setChanged(true); };
  const change = (changes: Partial<Settings>) => { touch(); setForm((current) => ({ ...current, ...changes })); };
  const type = (changes: Partial<typeof typed>) => { touch(); setTyped((current) => ({ ...current, ...changes })); };
  const report = (changes: Partial<Settings['report']>) => change({ report: { ...form.report, ...changes } });
  const policy = (changes: Partial<Settings['notes']>) => change({ notes: { ...form.notes, ...changes } });
  const rules = (changes: Partial<Settings['vulnerabilities']>) => change({ vulnerabilities: { ...form.vulnerabilities, ...changes } });
  const health = (changes: Partial<Settings['vulnerabilities']['scannerHealth']>) => rules({ scannerHealth: { ...form.vulnerabilities.scannerHealth, ...changes } });
  const number = (label: string, value: number, min: number, max: number, onChange: (value: number) => void, hint?: string) => <Field key={label} label={label} hint={hint} type="number" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} />;
  const matrix = (rows: { key: string; label: string; on: (column: ExpectedColumn) => boolean; set: (column: ExpectedColumn, value: boolean) => void }[]) => (
    <Table headings={[t('inventory.kind'), ...columns.map((column) => t(`inventory.columns.${column}`))]}>
      {rows.map((row) => (
        <tr key={row.key}>
          <td className="font-medium">{row.label}</td>
          {columns.map((column) => <td key={column}><input type="checkbox" aria-label={`${row.label}: ${t(`inventory.columns.${column}`)}`} checked={row.on(column)} onChange={(event) => row.set(column, event.target.checked)} /></td>)}
        </tr>
      ))}
    </Table>
  );
  const parts: Record<FormSection, () => ReactNode> = {
    expected: () => {
      const table = (
        <Card title={t('inventory.expectations')}>
          <p className="text-sm opacity-80">{t('inventory.expectationsHelp')} {alone && t('inventory.expectationsHere')}</p>
          {advanced
            ? matrix(MATRIX_KEYS.map((key) => ({ key, label: t(`inventory.kinds.${key}`), on: (column) => form.expectations[key][column], set: (column, value) => change({ expectations: { ...form.expectations, [key]: { ...form.expectations[key], [column]: value } } }) })))
            : matrix(SIMPLE_GROUP_NAMES.map((group) => ({ key: group, label: t(`inventory.simple.groups.${group}`), on: (column) => groupState(form.expectations, group, column), set: (column, value) => change({ expectations: setGroup(form.expectations, group, column, value) }) })))}
          <Check label={t('inventory.simple.advanced')} checked={advanced} onChange={setAdvanced} />
          <div className="space-y-2">
            <p className="text-sm font-medium">{t('inventory.simple.shortcuts')}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => change({ expectations: requireAllManaged(form.expectations) })}>{t('inventory.simple.requireAll')}</Button>
              <Button variant="secondary" onClick={() => change({ expectations: excludeInfrastructure(form.expectations) })}>{t(alone ? 'inventory.simple.noInfraHere' : 'inventory.simple.noInfra')}</Button>
            </div>
          </div>
          <Factory part="expectations" onReset={onReset} />
        </Card>
      );
      // Once the list is made from the register, a device answers to its template; the matrix is left for the ones nobody has registered.
      return !alone ? table : (
        <Boxes name="inventory.settings.report">
          <Card title={t('inventory.templates.title')}>
            <p className="text-sm">{t('inventory.templates.link')}</p>
            <Link className={ACTION_SECONDARY} to="/inventory/templates">{t('inventory.templates.open')}</Link>
          </Card>
          <FilterFold label={t('inventory.templates.unregistered')} active={0}>{table}</FilterFold>
        </Boxes>
      );
    },
    kinds: () => (
      <Card title={t('inventory.patterns')}>
        <p className="text-sm opacity-80">{t('inventory.patternsHelp')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {PATTERN_KINDS.map((kind) => <TextArea key={kind} label={`${t(`inventory.patternKinds.${kind}`)} (${lines(typed[kind]).length})`} rows={3} value={typed[kind]} onChange={(event) => type({ [kind]: event.target.value })} />)}
        </div>
        <Factory part="classification" onReset={onReset} />
      </Card>
    ),
    notes: () => (
      <Card title={t('inventory.notes.policy')}>
        <Check label={t('inventory.notes.requireBeforeReport')} checked={form.notes.requireBeforeReport} onChange={(requireBeforeReport) => policy({ requireBeforeReport })} />
        <Check label={t('inventory.notes.excludeApproved')} checked={form.notes.excludeApproved} onChange={(excludeApproved) => policy({ excludeApproved })} />
        <Table headings={[t('inventory.wrongTitle'), t('inventory.notes.requiredList'), t('inventory.notes.priorityList')]}>
          {NOTE_ISSUES.map((issue, at) => (
            <tr key={issue}>
              <td className="font-medium">{t(`inventory.notes.issues.${noteIssuesOf(alone)[at]!}`)}</td>
              {(['required', 'priority'] as const).map((list) => (
                <td key={list}><input type="checkbox" aria-label={`${t(`inventory.notes.${list}List`)}: ${t(`inventory.notes.issues.${noteIssuesOf(alone)[at]!}`)}`} checked={form.notes[list].includes(issue)} onChange={(event) => policy({ [list]: event.target.checked ? [...form.notes[list], issue] : form.notes[list].filter((entry) => entry !== issue) })} /></td>
              ))}
            </tr>
          ))}
        </Table>
        <div className="grid gap-3 sm:grid-cols-3">
          {(['intune', 'mdr', 'ipReadiness'] as const).map((key) => number(t(`inventory.notes.thresholds.${key}`), form.notes.thresholds[key], 0, 100, (value) => policy({ thresholds: { ...form.notes.thresholds, [key]: value } })))}
        </div>
        <Factory part="notes" onReset={onReset} />
      </Card>
    ),
    report: () => (
      <Boxes name="inventory.settings.vulnerabilities">
        <Card title={t('inventory.runs.settingsTitle')}>
          <p className="text-sm opacity-80">{t('inventory.runs.settingsHelp')}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextArea label={t('inventory.runs.recipients')} rows={3} value={typed.recipients} onChange={(event) => type({ recipients: event.target.value })} />
            <TextArea label={t('inventory.runs.cc')} rows={3} value={typed.cc} onChange={(event) => type({ cc: event.target.value })} />
          </div>
          <Check label={t('inventory.runs.autoSend')} checked={form.report.autoSend} onChange={(autoSend) => report({ autoSend })} />
          {form.report.autoSend && <div className="max-w-sm">{number(t('inventory.runs.dayOfMonth'), form.report.dayOfMonth, 1, 28, (dayOfMonth) => report({ dayOfMonth }), t('inventory.runs.dayHint'))}</div>}
        </Card>
        <Card title={t('inventory.runs.messageTitle')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('inventory.runs.subject')} value={form.report.subject} onChange={(event) => report({ subject: event.target.value })} />
            <Select label={t('inventory.runs.profile')} value={form.report.profile} onChange={(event) => report({ profile: event.target.value as Settings['report']['profile'] })}>
              {REPORT_PROFILES.map((name) => <option key={name} value={name}>{t(`inventory.runs.profiles.${name}`)}</option>)}
            </Select>
          </div>
          {form.report.profile === 'custom' && (
            <fieldset>
              <legend className="pb-2 text-sm font-medium">{t('inventory.runs.sections')}</legend>
              <div className="flex flex-wrap gap-4">{REPORT_SECTIONS.map((name) => <Check key={name} label={t(`inventory.runs.sectionNames.${name}`)} checked={form.report.sections[name]} onChange={(value) => report({ sections: { ...form.report.sections, [name]: value } })} />)}</div>
            </fieldset>
          )}
          <div className="grid items-end gap-3 sm:grid-cols-2">
            {number(t('inventory.runs.topOpenLimit'), form.report.topOpenLimit, 1, 25, (topOpenLimit) => report({ topOpenLimit }))}
          </div>
          <Check label={t('inventory.runs.attach')} checked={form.report.attach} onChange={(attach) => report({ attach })} />
          {form.report.attach && <div className="max-w-sm">{number(t('inventory.runs.maxMb'), form.report.maxAttachmentMb, 1, 25, (maxAttachmentMb) => report({ maxAttachmentMb }))}</div>}
          <Check label={t('inventory.runs.link')} checked={form.report.link} onChange={(link) => report({ link })} />
          {form.report.link && <Field label={t('inventory.runs.publicBaseUrl')} type="url" value={form.report.publicBaseUrl} onChange={(event) => report({ publicBaseUrl: event.target.value })} />}
        </Card>
        <MailTools changed={changed} />
      </Boxes>
    ),
    vulnerabilities: () => (
      <>
        <Card title={t('inventory.vulns.slaDays')}>
          <p className="text-sm opacity-80">{t('inventory.vulns.slaHelp')}</p>
          <div className="grid gap-3 sm:grid-cols-4">{BUCKETS.map((bucket) => number(t(`inventory.vulns.buckets.${bucket}`), form.vulnerabilities.slaDays[bucket], 1, 3650, (value) => rules({ slaDays: { ...form.vulnerabilities.slaDays, [bucket]: value } })))}</div>
          <div className="grid items-end gap-3 sm:grid-cols-2">
            {number(t('inventory.vulns.warnPercent'), form.vulnerabilities.warnPercent, 1, 99, (warnPercent) => rules({ warnPercent }))}
            {number(t('inventory.vulns.riskMaxDays'), form.vulnerabilities.riskMaxDays, 1, 3650, (riskMaxDays) => rules({ riskMaxDays }))}
          </div>
        </Card>
        <Card title={t('inventory.vulns.evidenceDays')}>
          <div className="grid gap-3 sm:grid-cols-5">{SCOPES.map((scope) => number(t(`inventory.vulns.scopes.${scope}`), form.vulnerabilities.evidenceDays[scope], 1, 3650, (value) => rules({ evidenceDays: { ...form.vulnerabilities.evidenceDays, [scope]: value } })))}</div>
          <TaskScopes value={form.vulnerabilities.taskScopes ?? {}} onChange={(taskScopes) => rules({ taskScopes })} />
        </Card>
        <Card title={t('inventory.vulns.settings')}>
          <div className="grid items-end gap-3 sm:grid-cols-2">
            {number(t('inventory.vulns.minQod'), form.vulnerabilities.minQod, 0, 100, (minQod) => rules({ minQod }))}
            {number(t('inventory.vulns.confirmations'), form.vulnerabilities.confirmations, 1, 10, (confirmations) => rules({ confirmations }))}
          </div>
          <p className="text-sm font-medium">{t('inventory.vulns.scannerHealth')}</p>
          <div className="grid items-end gap-3 sm:grid-cols-2">
            {number(t('inventory.vulns.dropPercent'), form.vulnerabilities.scannerHealth.dropPercent, 1, 99, (dropPercent) => health({ dropPercent }))}
            {number(t('inventory.vulns.dropHosts'), form.vulnerabilities.scannerHealth.dropHosts, 1, 100000, (dropHosts) => health({ dropHosts }))}
            {number(t('inventory.vulns.healthHistory'), form.vulnerabilities.scannerHealth.history, 1, 20, (history) => health({ history }))}
            {number(t('inventory.vulns.durationFactor'), form.vulnerabilities.scannerHealth.durationFactor, 2, 20, (durationFactor) => health({ durationFactor }))}
          </div>
          <Factory part="vulnerabilities" onReset={onReset} />
        </Card>
      </>
    ),
    other: () => (
      <Card title={t('inventory.settingsTitle')}>
        <div className="grid gap-3 sm:grid-cols-2">
          {number(t('inventory.staleDays'), form.staleDays, 1, 3650, (staleDays) => change({ staleDays }))}
          {number(t('inventory.retentionDays'), form.retentionDays, 7, 3650, (retentionDays) => change({ retentionDays }), t('inventory.retentionHelp'))}
        </div>
        <Check label={t('inventory.includeIntuneOnly')} checked={form.includeIntuneOnly} onChange={(includeIntuneOnly) => change({ includeIntuneOnly })} />
        <Check label={t('inventory.includeDefenderOnly')} checked={form.includeDefenderOnly} onChange={(includeDefenderOnly) => change({ includeDefenderOnly })} />
        <Check label={t('inventory.workbookActions')} checked={form.workbook.actionSheets} onChange={(actionSheets) => change({ workbook: { ...form.workbook, actionSheets } })} />
        <Check label={t('inventory.workbookDebug')} checked={form.workbook.debug} onChange={(debug) => change({ workbook: { ...form.workbook, debug } })} />
      </Card>
    ),
  };
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      {/* Closed while it saves: what was typed meanwhile would be neither sent nor marked as pending. */}
      <fieldset disabled={save.isPending} className="min-w-0 space-y-4">{parts[section]()}</fieldset>
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <Button type="submit" busy={save.isPending} disabled={!changed}>{t('inventory.save')}</Button>
        <p role="status" className="text-sm">{save.isSuccess ? t('inventory.saved') : changed ? t('inventory.unsaved') : t('inventory.noChanges')}</p>
        <Problem error={save.error} />
      </div>
    </form>
  );
}

/** The message as it would go, and one short message to one address to try the mail settings. */
function MailTools({ changed }: { changed: boolean }) {
  const { t } = useTranslation();
  const [to, setTo] = useState('');
  const preview = useMutation({ mutationFn: () => api<{ subject: string; to: string[]; body: string }>('POST', '/api/inventory/report-runs/email-preview') });
  const test = useMutation({ mutationFn: () => api('POST', '/api/inventory/report-runs/test-email', { to }) });
  return (
    <Card title={t('inventory.runs.tryTitle')}>
      {changed && <p className="text-sm opacity-80">{t('inventory.runs.trySaved')}</p>}
      <Button variant="secondary" busy={preview.isPending} onClick={() => preview.mutate()}>{t('inventory.runs.preview')}</Button>
      {preview.data && <div className="rounded-md bg-slate-100 p-3 dark:bg-slate-800"><p className="text-sm font-medium">{preview.data.subject} → {preview.data.to.join(', ') || '—'}</p><pre className="text-sm break-words whitespace-pre-wrap">{preview.data.body}</pre></div>}
      <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field label={t('inventory.runs.testTo')} type="email" value={to} onChange={(event) => setTo(event.target.value)} />
        <Button variant="secondary" busy={test.isPending} disabled={!to} onClick={() => test.mutate()}>{t('inventory.runs.test')}</Button>
      </div>
      <Problem error={preview.error ?? test.error} />
      {test.isSuccess && <Notice tone="success">{t('inventory.runs.testAsked')}</Notice>}
    </Card>
  );
}

/** Which kind of device each scan task covers: by default the one most of its hosts are, or the one pinned here. */
function TaskScopes({ value, onChange }: { value: Record<string, Scope>; onChange: (next: Record<string, Scope>) => void }) {
  const { t } = useTranslation();
  const view = useQuery({ queryKey: ['inventory', 'coverage-tasks'], queryFn: () => api<Record<'scanners' | 'leftOut', { taskId: string; taskName: string; scope: Scope }[]>>('GET', '/api/inventory/vulnerabilities/coverage') });
  // Every task can be told its kind, scanned this month or not.
  const tasks = [...(view.data?.scanners ?? []), ...(view.data?.leftOut ?? [])];
  if (!tasks.length) return <Problem error={view.error} />;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-medium">{t('inventory.vulns.taskScopes')}</summary>
      <p className="py-2 opacity-80">{t('inventory.vulns.taskScopesHelp')}</p>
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
    </details>
  );
}

interface Tested { assetClass: string; subClass: string; matrixKey: string; evidence: string; expected: Gap[] }

/** What the saved rules do to one device, and the rules as a file to take to another installation. */
function Try({ onLoaded }: { onLoaded: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [probe, setProbe] = useState({ type: '', os: '', name: '' });
  const test = useMutation({ mutationFn: () => api<Tested>('POST', '/api/inventory/settings/test-classification', probe) });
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
    onSuccess: async () => { await queries.invalidateQueries({ queryKey: ['inventory'] }); onLoaded(); },
  });
  return (
    <>
      <Card title={t('inventory.defaults.testTitle')}>
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); test.mutate(); }}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t('inventory.defaults.deviceName')} value={probe.name} onChange={(event) => setProbe({ ...probe, name: event.target.value })} />
            <Field label={t('inventory.fields.type')} value={probe.type} onChange={(event) => setProbe({ ...probe, type: event.target.value })} />
            <Field label={t('inventory.fields.os')} value={probe.os} onChange={(event) => setProbe({ ...probe, os: event.target.value })} />
          </div>
          <Button type="submit" variant="secondary" busy={test.isPending}>{t('inventory.defaults.test')}</Button>
        </form>
        <Problem error={test.error} />
        {test.data && (
          <Notice tone="success">{t('inventory.defaults.result', {
            kind: t(`inventory.kinds.${test.data.matrixKey}`), expected: test.data.expected.length ? test.data.expected.map((column) => t(`inventory.columns.${column}`)).join(', ') : '—',
          })}</Notice>
        )}
      </Card>
      <Card title={t('inventory.defaults.fileTitle')}>
        <p className="text-sm opacity-80">{t('inventory.defaults.fileHelp')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" busy={exported.isPending} onClick={() => exported.mutate()}>{t('inventory.defaults.export')}</Button>
          <FileButton label={t('inventory.defaults.import')} accept=".json,application/json" disabled={imported.isPending} onFiles={([file]) => { if (file) imported.mutate(file); }} />
        </div>
        <Problem error={exported.error ?? imported.error} />
        {imported.isSuccess && <Notice tone="success">{t('inventory.defaults.imported')}</Notice>}
      </Card>
    </>
  );
}

export function SettingsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const [fresh, setFresh] = useState(0);
  const [section, setSection] = useState<Section>('expected');
  const settings = useQuery({ queryKey: ['inventory', 'settings'], queryFn: () => api<Settings>('GET', '/api/inventory/settings') });
  const inForm = (FORM_SECTIONS as readonly string[]).includes(section);
  const again = () => setFresh((count) => count + 1);
  return (
    <Page wide title={t('inventory.title')}>
      <Tabs permissions={permissions} current="/inventory/settings" />
      <Problem error={settings.error} />
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <SectionNav label={t('inventory.settings')} sections={SECTIONS.map((key) => ({ key, label: t(`inventory.sections.${key}`) }))} current={section} onChange={(key) => setSection(key as Section)} />
        <div className="min-w-0 flex-1 space-y-4">
          {/* Kept while another section is open, so that what was typed is not lost. */}
          {settings.data && <div className={inForm ? '' : 'hidden'}><Form key={fresh} initial={settings.data} section={inForm ? (section as FormSection) : 'other'} onReset={again} /></div>}
          {section === 'kinds' && <Try onLoaded={again} />}
          {section === 'systems' && <Connectors />}
          {section === 'uncovered' && <ExceptionRules />}
          {section === 'origin' && <OriginChoice />}
          {section === 'compliance' && <ComplianceSettings permissions={permissions} />}
          {section === 'states' && <StatesSettings />}
          {section === 'files' && <FileSpace />}
        </div>
      </div>
    </Page>
  );
}
