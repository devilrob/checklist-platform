import { api, Button, Card, Field, Notice, Page, Select, TextArea } from '@platform/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type FieldSpec, type IncidentType, type Template, TYPES } from '../model.js';
import { addresses, Frame, Problem, Tabs } from './common.js';

interface Config {
  zone: string;
  defaults: { to: string[]; cc: string[]; bcc: string[] };
  publicUrlSet: boolean;
  specs: Record<IncidentType, FieldSpec[]>;
}
interface Preview { subject: string; html: string; missing: string[]; to: string[]; publicUrlMissing: boolean; templateName: string }

function Composer({ config, canManage }: { config: Config; canManage: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // The same id on every attempt, so a second click or a retry never makes a second notice.
  const id = useRef(crypto.randomUUID());
  const [type, setType] = useState<IncidentType>('outage');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [templateId, setTemplateId] = useState('');
  const [number, setNumber] = useState('');
  const [to, setTo] = useState(config.defaults.to.join('\n'));
  const [cc, setCc] = useState(config.defaults.cc.join('\n'));
  const [bcc, setBcc] = useState(config.defaults.bcc.join('\n'));
  const [sendAt, setSendAt] = useState('');
  const [tested, setTested] = useState('');
  const templates = useQuery({ queryKey: ['notifications', 'templates'], queryFn: () => api<Template[]>('GET', '/api/notifications/templates') });
  const body = () => ({ type, fields, number: number.trim() || undefined, templateId: templateId || undefined, to: addresses(to), cc: addresses(cc), bcc: addresses(bcc) });
  const preview = useMutation({ mutationFn: () => api<Preview>('POST', '/api/notifications/incidents/preview', body()) });
  const test = useMutation({ mutationFn: () => api<{ to: string }>('POST', '/api/notifications/incidents/test', body()), onSuccess: (result) => setTested(result.to) });
  const send = useMutation({
    mutationFn: () => api<{ id: string }>('POST', '/api/notifications/incidents', { ...body(), id: id.current, sendAt: sendAt || undefined }),
    onSuccess: (result) => void navigate({ to: '/notifications/$id', params: { id: result.id } }),
  });
  const change = (key: string, value: string) => setFields((current) => ({ ...current, [key]: value }));
  const label = (key: string) => t(`notifications.fields.${key}`);
  const renderSpec = (spec: FieldSpec) => {
    const common = { label: `${label(spec.key)}${spec.required ? ' *' : ''}`, value: fields[spec.key] ?? '', maxLength: spec.max, onChange: (event: { target: { value: string } }) => change(spec.key, event.target.value) };
    if (spec.kind === 'long' || spec.kind === 'html') return <TextArea key={spec.key} rows={5} {...common} />;
    if (spec.kind === 'when') return <Field key={spec.key} type="datetime-local" hint={t('notifications.inZone', { zone: config.zone })} {...common} />;
    return <Field key={spec.key} type={spec.kind === 'email' ? 'email' : 'text'} {...common} />;
  };
  const optionalFilled = Boolean(number) || config.specs[type].some((spec) => !spec.required && fields[spec.key]);
  const blocked = !config.publicUrlSet && (type === 'outage' || type === 'maintenance');
  const mine = templates.data?.filter((entry) => entry.type === type) ?? [];
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); send.mutate(); }}>
      {blocked && (
        <Notice tone="error">{t('notifications.errors.public_url_required')} {canManage ? <Link to="/notifications/settings" className="font-semibold underline">{t('notifications.openSettings')}</Link> : t('notifications.askAdmin')}</Notice>
      )}
      <Card>
        <Select label={t('notifications.kind')} value={type} onChange={(event) => { setType(event.target.value as IncidentType); setFields({}); setTemplateId(''); preview.reset(); }}>
          {TYPES.map((entry) => <option key={entry} value={entry}>{t(`notifications.types.${entry}`)}</option>)}
        </Select>
        <Select label={t('notifications.template')} value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
          <option value="">{t('notifications.defaultTemplate')}</option>
          {mine.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </Select>
      </Card>
      <Card title={t('notifications.content')}>
        {config.specs[type].filter((spec) => spec.required).map(renderSpec)}
        <details open={optionalFilled} className="space-y-3">
          <summary className="cursor-pointer text-sm font-medium">{t('notifications.moreDetails')}</summary>
          <div className="space-y-3 pt-3">
            <Field label={t('notifications.ownNumber')} hint={t('notifications.ownNumberHint')} maxLength={60} value={number} onChange={(event) => setNumber(event.target.value)} />
            {config.specs[type].filter((spec) => !spec.required).map(renderSpec)}
          </div>
        </details>
      </Card>
      <Card title={t('notifications.recipients')}>
        <TextArea label={t('notifications.toLabel')} rows={2} value={to} onChange={(event) => setTo(event.target.value)} />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextArea label="Cc" rows={2} value={cc} onChange={(event) => setCc(event.target.value)} />
          <TextArea label="Bcc" rows={2} value={bcc} onChange={(event) => setBcc(event.target.value)} />
        </div>
        <Field label={t('notifications.sendAt')} hint={t('notifications.sendAtHint', { zone: config.zone })} type="datetime-local" value={sendAt} onChange={(event) => setSendAt(event.target.value)} />
      </Card>
      <div className="sticky bottom-0 -mx-4 flex flex-wrap gap-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/95">
        <Button variant="secondary" disabled={preview.isPending} onClick={() => preview.mutate()}>{t('notifications.preview')}</Button>
        <Button variant="secondary" disabled={test.isPending} onClick={() => test.mutate()}>{t('notifications.sendTest')}</Button>
        <Button type="submit" disabled={send.isPending || blocked}>{sendAt ? t('notifications.schedule') : t('notifications.send')}</Button>
      </div>
      <Problem error={send.error ?? test.error ?? preview.error} />
      {tested && <Notice tone="success">{t('notifications.testSent', { to: tested })}</Notice>}
      {preview.data && (
        <Card title={preview.data.subject}>
          {preview.data.missing.length > 0 && <Notice tone="info">{t('notifications.stillMissing', { fields: preview.data.missing.map(label).join(', ') })}</Notice>}
          <p className="text-sm opacity-80">{t('notifications.willGoTo', { to: preview.data.to.join(', ') || '—' })}</p>
          <Frame html={preview.data.html} title={t('notifications.preview')} />
        </Card>
      )}
    </form>
  );
}

export function ComposePage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const config = useQuery({ queryKey: ['notifications', 'config'], queryFn: () => api<Config>('GET', '/api/notifications/config'), staleTime: Infinity });
  return (
    <Page title={t('notifications.title')}>
      <Tabs permissions={permissions} current="/notifications/new" />
      <Problem error={config.error} />
      {config.data && <Composer config={config.data} canManage={permissions.includes('notifications.manage')} />}
    </Page>
  );
}
