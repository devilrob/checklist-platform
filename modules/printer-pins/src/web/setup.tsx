import { api, Button, Card, Confirm, Field, Notice, Page, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Department, Settings, Template, TrashRow } from '../pin.js';
import { Problem, useDepartments } from './common.js';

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
  const [name, setName] = useState(item.name);
  return (
    <li className="space-y-1">
      <div className="flex flex-wrap items-end gap-2">
        <div className="grow"><Field label={`${item.name} (${t('printers.people', { count: item.users })})`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></div>
        {name.trim() && name !== item.name && (
          <Button variant="secondary" onClick={() => change.mutate({ method: 'PUT', path: `departments/${item.id}`, body: { name } })}>{t('printers.rename')}</Button>
        )}
        {item.users === 0 && (
          <Confirm trigger={t('printers.delete')} title={t('printers.confirmDepartment')} confirm={t('printers.delete')} cancel={t('printers.cancel')}
            onConfirm={() => change.mutate({ method: 'DELETE', path: `departments/${item.id}` })} />
        )}
      </div>
      <Problem error={change.error} />
    </li>
  );
}

function Departments() {
  const { t } = useTranslation();
  const departments = useDepartments().data ?? [];
  const change = useChange();
  const [name, setName] = useState('');
  const add = (event: FormEvent) => {
    event.preventDefault();
    change.mutate({ method: 'POST', path: 'departments', body: { name } }, { onSuccess: () => setName('') });
  };
  return (
    <Card title={t('printers.departments')}>
      <ul className="space-y-2">{departments.map((item) => <DepartmentRow key={item.id} item={item} />)}</ul>
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <div className="grow"><Field label={`${t('printers.add')}: ${t('printers.department')}`} value={name} required maxLength={120} onChange={(e) => setName(e.target.value)} /></div>
        <Button type="submit">{t('printers.add')}</Button>
      </form>
      <Problem error={change.error} />
    </Card>
  );
}

function SettingsForm({ initial }: { initial: Settings }) {
  const { t } = useTranslation();
  const change = useChange();
  const [value, setValue] = useState(initial);
  const save = (event: FormEvent) => {
    event.preventDefault();
    change.mutate({ method: 'PUT', path: 'settings', body: value });
  };
  return (
    <Card title={t('printers.settings')}>
      <form onSubmit={save} className="space-y-3">
        <Field label={t('printers.defaultDomain')} value={value.defaultDomain} onChange={(e) => setValue({ ...value, defaultDomain: e.target.value })} />
        <Field label={t('printers.permissionSet')} required value={value.permissionSet} onChange={(e) => setValue({ ...value, permissionSet: e.target.value })} />
        <Field label={t('printers.pinLength')} hint={t('printers.settingsHint')} type="number" min={4} max={8} required value={value.pinLength}
          onChange={(e) => setValue({ ...value, pinLength: Number(e.target.value) })} />
        <Problem error={change.error} />
        {change.isSuccess && <Notice tone="success">{t('printers.saved')}</Notice>}
        <Button type="submit">{t('printers.save')}</Button>
      </form>
    </Card>
  );
}

const PLACEHOLDERS = '{{first_name}} {{last_name}} {{full_name}} {{email}} {{department}} {{domain}} {{username}} {{networkname}} {{pin_code}}';

function TemplateForm({ draft, published }: { draft: Template; published: Template }) {
  const { t } = useTranslation();
  const change = useChange();
  const [value, setValue] = useState(draft);
  const preview = useMutation({ mutationFn: () => api<Template>('POST', '/api/printers/template/preview', value) });
  const differs = value.subject !== published.subject || value.body !== published.body;
  return (
    <Card title={t('printers.template')}>
      <p className="text-sm">{t('printers.draftHint')}</p>
      <Field label={t('printers.subject')} value={value.subject} maxLength={300} onChange={(e) => setValue({ ...value, subject: e.target.value })} />
      <TextArea label={t('printers.body')} rows={10} maxLength={10_000} value={value.body} onChange={(e) => setValue({ ...value, body: e.target.value })} />
      <p className="text-xs break-words">{t('printers.placeholders', { names: PLACEHOLDERS, interpolation: { escapeValue: false, skipOnVariables: true } })}</p>
      {differs && <Notice tone="info">{t('printers.unpublished')}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => preview.mutate()}>{t('printers.preview')}</Button>
        <Button variant="secondary" onClick={() => change.mutate({ method: 'PUT', path: 'template/draft', body: value })}>{t('printers.saveDraft')}</Button>
        <Button disabled={!differs} onClick={() => change.mutate({ method: 'POST', path: 'template/publish', body: value })}>{t('printers.publish')}</Button>
      </div>
      <Problem error={change.error ?? preview.error} />
      {preview.data && (
        <div className="rounded-md border border-slate-200 p-3 text-sm dark:border-slate-800">
          <p className="font-semibold">{preview.data.subject}</p>
          <p className="whitespace-pre-wrap">{preview.data.body}</p>
        </div>
      )}
    </Card>
  );
}

function Trash() {
  const { t, i18n } = useTranslation();
  const change = useChange();
  const trash = useQuery({ queryKey: ['printers', 'trash'], queryFn: () => api<TrashRow[]>('GET', '/api/printers/trash') });
  return (
    <Card title={t('printers.trash')}>
      <Problem error={change.error} />
      <ul className="space-y-2 text-sm">
        {trash.data?.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>{row.name} · {row.email} · {t('printers.deletedBy', { date: new Date(row.deletedAt).toLocaleDateString(i18n.language), who: row.deletedBy })}</span>
            <span className="flex gap-2">
              <Button variant="secondary" onClick={() => change.mutate({ method: 'POST', path: `trash/${row.id}/restore` })}>{t('printers.recover')}</Button>
              <Confirm trigger={t('printers.purge')} title={t('printers.confirmPurge')} confirm={t('printers.purge')} cancel={t('printers.cancel')}
                onConfirm={() => change.mutate({ method: 'DELETE', path: `trash/${row.id}` })} />
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function SetupPage() {
  const { t } = useTranslation();
  const settings = useQuery({ queryKey: ['printers', 'settings'], queryFn: () => api<Settings>('GET', '/api/printers/settings') });
  const template = useQuery({ queryKey: ['printers', 'template'], queryFn: () => api<{ published: Template; draft: Template }>('GET', '/api/printers/template') });
  return (
    <Page title={t('printers.setup')}>
      <Link to="/printers" className="text-sm underline">{t('printers.back')}</Link>
      <Departments />
      {settings.data && <SettingsForm initial={settings.data} />}
      {template.data && <TemplateForm draft={template.data.draft} published={template.data.published} />}
      <Trash />
    </Page>
  );
}
