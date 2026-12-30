import { api, Boxes, Button, Card, Confirm, Field, FileButton, Notice, Page, SectionNav, Table, TextArea, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { checkTemplate, type Department, type ImportResult, render, SAMPLE, type Settings, type Template } from '../pin.js';
import { Problem, Tabs, useDepartments } from './common.js';
import { Letter } from './do.js';

const SECTIONS = ['departments', 'printers', 'email', 'file'] as const;

function useChange() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, body }: { method: 'POST' | 'PUT' | 'DELETE'; path: string; body?: object }) => api(method, `/api/printers/${path}`, body),
    onSettled: () => queries.invalidateQueries({ queryKey: ['printers'] }),
  });
}

function DepartmentRow({ item }: { item: Department }) {
  const { t } = useTranslation();
  const change = useChange();
  const [name, setName] = useState<string | null>(null);
  const rename = (event: FormEvent) => { event.preventDefault(); change.mutate({ method: 'PUT', path: `departments/${item.id}`, body: { name } }, { onSuccess: () => setName(null) }); };
  return (
    <li className="space-y-2 py-2">
      {name === null
        ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0"><strong className="block break-words">{item.name}</strong><span className="text-sm opacity-80">{t('printers.people', { count: item.users })}</span></span>
            <span className="flex gap-2">
              <Button variant="secondary" aria-label={`${t('printers.rename')}: ${item.name}`} onClick={() => setName(item.name)}>{t('printers.rename')}</Button>
              {item.users === 0 && <Confirm trigger={t('printers.delete')} title={t('printers.confirmDepartment', { name: item.name })} confirm={t('printers.delete')} cancel={t('printers.cancel')} onConfirm={() => change.mutate({ method: 'DELETE', path: `departments/${item.id}` })} />}
            </span>
          </div>
        )
        : (
          <form onSubmit={rename} className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 grow"><Field label={t('printers.name')} autoFocus required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></div>
            <Button type="submit" busy={change.isPending}>{t('printers.save')}</Button>
            <Button variant="secondary" onClick={() => setName(null)}>{t('printers.cancel')}</Button>
          </form>
        )}
      <Problem error={change.error} />
    </li>
  );
}

function Departments() {
  const { t } = useTranslation();
  const departments = useDepartments();
  const change = useChange();
  const [name, setName] = useState('');
  const add = (event: FormEvent) => { event.preventDefault(); change.mutate({ method: 'POST', path: 'departments', body: { name } }, { onSuccess: () => setName('') }); };
  return (
    <Card title={t('printers.departments')}>
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 grow"><Field label={t('printers.newDepartment')} value={name} required maxLength={120} onChange={(event) => setName(event.target.value)} /></div>
        <Button type="submit" busy={change.isPending}>{t('printers.add')}</Button>
      </form>
      <Problem error={departments.error ?? change.error} />
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">{departments.data?.map((item) => <DepartmentRow key={item.id} item={item} />)}</ul>
    </Card>
  );
}

function Printers({ initial }: { initial: Settings }) {
  const { t } = useTranslation();
  const change = useChange();
  const [value, setValue] = useState(initial);
  const edit = (changes: Partial<Settings>) => { change.reset(); setValue({ ...value, ...changes }); };
  const save = (event: FormEvent) => { event.preventDefault(); change.mutate({ method: 'PUT', path: 'settings', body: value }); };
  return (
    <Card title={t('printers.sections.printers')}>
      <form onSubmit={save} className="space-y-3">
        <Field label={t('printers.defaultDomain')} hint={t('printers.defaultDomainHint')} placeholder="example.com" value={value.defaultDomain} onChange={(event) => edit({ defaultDomain: event.target.value })} />
        <Field label={t('printers.permissionSet')} hint={t('printers.permissionSetHint')} required value={value.permissionSet} onChange={(event) => edit({ permissionSet: event.target.value })} />
        <Field label={t('printers.pinLength')} hint={t('printers.settingsHint')} type="number" min={4} max={8} required value={value.pinLength} onChange={(event) => edit({ pinLength: Number(event.target.value) })} />
        <Problem error={change.error} />
        {change.isSuccess && <Notice tone="success">{t('printers.saved')}</Notice>}
        <Button type="submit" busy={change.isPending}>{t('printers.save')}</Button>
      </form>
    </Card>
  );
}

const PLACEHOLDERS = ['first_name', 'last_name', 'full_name', 'email', 'department', 'domain', 'username', 'networkname', 'pin_code'];

function Email({ draft, published }: { draft: Template; published: Template }) {
  const { t } = useTranslation();
  const change = useChange();
  const [value, setValue] = useState(draft);
  const edit = (changes: Partial<Template>) => { change.reset(); setValue({ ...value, ...changes }); };
  const differs = value.subject !== published.subject || value.body !== published.body;
  const { unknown, withoutPin } = checkTemplate(value);
  const drawn = render(value, SAMPLE);
  const empty = !value.subject.trim() || !value.body.trim();
  return (
    <Boxes name="printers.template" className="grid items-start gap-4 xl:grid-cols-2">
      <Card title={t('printers.template')}>
        <Field label={t('printers.subject')} value={value.subject} maxLength={300} onChange={(event) => edit({ subject: event.target.value })} />
        <TextArea label={t('printers.body')} rows={12} maxLength={10_000} value={value.body} onChange={(event) => edit({ body: event.target.value })} />
        <div className="space-y-1">
          <p className="text-sm">{t('printers.insert')}</p>
          <div className="flex flex-wrap gap-1.5">
            {PLACEHOLDERS.map((name) => <button key={name} type="button" className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" onClick={() => edit({ body: `${value.body}{{${name}}}` })}>{t(`printers.placeholders.${name}`)}</button>)}
          </div>
        </div>
        {unknown.length > 0 && <Notice tone="error">{t('printers.unknownWords', { words: unknown.map((name) => `{{${name}}}`).join(', '), interpolation: { escapeValue: false, skipOnVariables: true } })}</Notice>}
        {withoutPin && <Notice tone="error">{t('printers.withoutPin')}</Notice>}
        {differs && <Notice tone="info">{t('printers.unpublished')}</Notice>}
        <Problem error={change.error} />
        {change.isSuccess && <Notice tone="success">{t(change.variables.method === 'POST' ? 'printers.published' : 'printers.saved')}</Notice>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={!differs || empty || withoutPin} busy={change.isPending} onClick={() => change.mutate({ method: 'POST', path: 'template/publish', body: value })}>{t('printers.publish')}</Button>
          <Button variant="secondary" disabled={empty || change.isPending} onClick={() => change.mutate({ method: 'PUT', path: 'template/draft', body: value })}>{t('printers.saveDraft')}</Button>
        </div>
      </Card>
      <Card title={t('printers.howItReads')}>
        <p className="text-sm opacity-80">{t('printers.sampleHint')}</p>
        <Letter to={SAMPLE.email} subject={drawn.subject} body={drawn.body} />
      </Card>
    </Boxes>
  );
}

function FromFile() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [domain, setDomain] = useState('');
  const [department, setDepartment] = useState('');
  const [known, setKnown] = useState(true);
  const run = useMutation({
    mutationFn: () => upload<ImportResult>(`/api/printers/import?${new URLSearchParams({ ...(domain.trim() && { domain: domain.trim() }), department, known: known ? '1' : '' })}`, file!),
    onSuccess: () => setFile(null),
    onSettled: () => queries.invalidateQueries({ queryKey: ['printers'] }),
  });
  return (
    <Card title={t('printers.sections.file')}>
      <p className="text-sm opacity-80">{t('printers.importHint')}</p>
      <div className="flex flex-wrap items-center gap-3">
        <FileButton label={t('printers.importFile')} accept=".csv,.json,.zip" onFiles={(files) => { run.reset(); setFile(files[0]!); }} />
        {file && <span className="min-w-0 text-sm break-words">{file.name}</span>}
      </div>
      <Field label={t('printers.importDomain')} value={domain} onChange={(event) => setDomain(event.target.value)} />
      <Field label={t('printers.importDepartment')} value={department} onChange={(event) => setDepartment(event.target.value)} />
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={known} onChange={(event) => setKnown(event.target.checked)} /> <span>{t('printers.importKnown')}</span></label>
      <Button disabled={!file} busy={run.isPending} onClick={() => run.mutate()}>{t('printers.importRun')}</Button>
      <Problem error={run.error} />
      {run.data && <Notice tone={run.data.refused.length ? 'info' : 'success'}>{t('printers.importResult', { created: run.data.created, rows: run.data.rows })}</Notice>}
      {run.data && run.data.refused.length > 0 && (
        <section aria-label={t('printers.importSkipped')} className="space-y-2">
          <h3 className="font-semibold">{t('printers.importSkipped')}</h3>
          <Table headings={[t('printers.row'), t('printers.username'), t('printers.reason')]}>
            {run.data.refused.map((item) => <tr key={item.row}><td>{item.row}</td><td>{item.username ?? ''}</td><td>{t(`printers.reasons.${item.reason}`, { defaultValue: item.reason })}</td></tr>)}
          </Table>
        </section>
      )}
    </Card>
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const asked = (useSearch({ strict: false }) as { section?: string }).section;
  const section = SECTIONS.find((entry) => entry === asked) ?? 'departments';
  const settings = useQuery({ queryKey: ['printers', 'settings'], queryFn: () => api<Settings>('GET', '/api/printers/settings') });
  const template = useQuery({ queryKey: ['printers', 'template'], queryFn: () => api<{ published: Template; draft: Template }>('GET', '/api/printers/template') });
  return (
    <Page wide title={t('printers.title')}>
      <Tabs current="/printers/settings" />
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <SectionNav label={t('printers.tabs.settings')} current={section} sections={SECTIONS.map((key) => ({ key, label: t(`printers.sections.${key}`) }))} onChange={(next) => void navigate({ to: '/printers/settings', search: { section: next } as never, replace: true })} />
        <div className="min-w-0 max-w-5xl flex-1">
          <Problem error={settings.error ?? template.error} />
          {/* All stay in place, so that looking at another section loses nothing typed. */}
          <div hidden={section !== 'departments'}><Departments /></div>
          <div hidden={section !== 'printers'}>{settings.data && <Printers initial={settings.data} />}</div>
          <div hidden={section !== 'email'}>{template.data && <Email draft={template.data.draft} published={template.data.published} />}</div>
          <div hidden={section !== 'file'}><FromFile /></div>
        </div>
      </div>
    </Page>
  );
}
