import { api, Button, Card, Confirm, Field, Notice, Page, Select, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type HistoryRow, type PrinterUser, type SendResult, type Settings, STATUSES, type UserInput } from '../pin.js';
import { Problem, Sending, useDepartments } from './common.js';

type StoredPerson = PrinterUser & { history: HistoryRow[] };

/** Hidden until asked for; every look and copy is recorded by the server. */
function Pin({ user }: { user: PrinterUser }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [pin, setPin] = useState('');
  const [copied, setCopied] = useState(false);
  const [sendNew, setSendNew] = useState(true);
  const reveal = useMutation({
    mutationFn: async (purpose: 'show' | 'copy' | 'credentials') => {
      const { pin: value } = await api<{ pin: string }>('POST', `/api/printers/users/${user.id}/pin`, { purpose });
      if (purpose === 'show') setPin(value);
      else {
        await navigator.clipboard.writeText(purpose === 'copy' ? value : `${user.firstName} ${user.lastName}`.trim() + `\n${user.domain}\\${user.username}\nPIN: ${value}\n${user.email}`);
        setCopied(true);
      }
    },
    onSettled: () => queries.invalidateQueries({ queryKey: ['printers'] }),
  });
  const regenerate = useMutation({
    mutationFn: () => api<{ email: SendResult | null }>('POST', `/api/printers/users/${user.id}/pin/regenerate`, { send: sendNew }),
    onSuccess: () => setPin(''),
    onSettled: () => queries.invalidateQueries({ queryKey: ['printers'] }),
  });
  const send = useMutation({ mutationFn: () => api<SendResult>('POST', '/api/printers/bulk/send', { ids: [user.id] }) });

  return (
    <Card title={t('printers.pin')}>
      <p className="font-mono text-2xl" data-testid="pin">{pin || '••••'}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => (pin ? setPin('') : reveal.mutate('show'))}>{t(pin ? 'printers.hide' : 'printers.show')}</Button>
        <Button variant="secondary" onClick={() => reveal.mutate('copy')}>{t('printers.copy')}</Button>
        <Button variant="secondary" onClick={() => reveal.mutate('credentials')}>{t('printers.copyAll')}</Button>
        {user.status === 'active' && (
          <Confirm trigger={t('printers.send')} title={t('printers.confirmSend', { count: 1 })} confirm={t('printers.send')} cancel={t('printers.cancel')} onConfirm={() => send.mutate()} />
        )}
        <Confirm trigger={t('printers.regenerate')} title={t('printers.confirmRegenerate')} confirm={t('printers.regenerate')} cancel={t('printers.cancel')} onConfirm={() => regenerate.mutate()} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={sendNew} onChange={(e) => setSendNew(e.target.checked)} />
          {t('printers.sendNow')}
        </label>
      </div>
      {copied && <Notice tone="success">{t('printers.copied')}</Notice>}
      {regenerate.isSuccess && <Notice tone="success">{t('printers.regenerated')}</Notice>}
      {regenerate.data?.email && <Sending result={regenerate.data.email} />}
      {send.data && <Sending result={send.data} />}
      <Problem error={reveal.error ?? regenerate.error ?? send.error} />
    </Card>
  );
}

function Form({ user, defaultDomain }: { user: StoredPerson | null; defaultDomain: string }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const navigate = useNavigate();
  const departments = useDepartments().data ?? [];
  const [value, setValue] = useState<UserInput>(() => user ?? {
    firstName: '', lastName: '', email: '', departmentId: '', domain: defaultDomain, status: 'active', notes: '',
  });
  const [send, setSend] = useState(true);
  const save = useMutation({
    mutationFn: () => {
      const { firstName, lastName, email, departmentId, domain, status, notes } = value;
      const fields = { firstName, lastName, email, departmentId, domain, status, notes };
      return user
        ? api<{ id?: string }>('PUT', `/api/printers/users/${user.id}`, { ...fields, version: user.version })
        : api<{ id?: string }>('POST', '/api/printers/users', { ...fields, send: send && status === 'active' });
    },
    onSuccess: async (result) => {
      await queries.invalidateQueries({ queryKey: ['printers'] });
      if (!user) await navigate({ to: `/printers/${result.id}` });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  const text = (key: 'firstName' | 'lastName' | 'email' | 'domain', required: boolean, type = 'text') => (
    <Field label={t(`printers.${key}`)} type={type} required={required} value={value[key]} onChange={(e) => setValue({ ...value, [key]: e.target.value })} />
  );

  return (
    <Card>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {text('firstName', true)}
          {text('lastName', !user || user.lastName !== '')}
          {text('email', true, 'email')}
          {text('domain', true)}
          <Select label={t('printers.department')} required value={value.departmentId} onChange={(e) => setValue({ ...value, departmentId: e.target.value })}>
            <option value="">{t('printers.none')}</option>
            {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
          <Select label={t('printers.status')} value={value.status} onChange={(e) => setValue({ ...value, status: e.target.value as UserInput['status'] })}>
            {STATUSES.map((item) => <option key={item} value={item}>{t(`printers.statuses.${item}`)}</option>)}
          </Select>
        </div>
        <TextArea label={t('printers.notes')} rows={2} maxLength={2000} value={value.notes} onChange={(e) => setValue({ ...value, notes: e.target.value })} />
        {user
          ? <p className="text-sm">{t('printers.username')}: <strong>{user.domain}\{user.username}</strong>. {t('printers.usernameHint')}</p>
          : value.status === 'active' && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={send} onChange={(e) => setSend(e.target.checked)} />
              {t('printers.sendNow')}
            </label>
          )}
        <Problem error={save.error} />
        {user && save.isSuccess && <Notice tone="success">{t('printers.saved')}</Notice>}
        <Button type="submit" disabled={save.isPending}>{t(user ? 'printers.save' : 'printers.create')}</Button>
      </form>
    </Card>
  );
}

export function PersonPage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams({ strict: false }) as { id?: string };
  const queries = useQueryClient();
  const navigate = useNavigate();
  const record = useQuery({ queryKey: ['printers', 'user', id], enabled: !!id, queryFn: () => api<StoredPerson>('GET', `/api/printers/users/${id}`) });
  const settings = useQuery({ queryKey: ['printers', 'settings'], enabled: !id, queryFn: () => api<Settings>('GET', '/api/printers/settings') });
  const remove = useMutation({
    mutationFn: () => api('DELETE', `/api/printers/users/${id}`),
    onSuccess: async () => {
      await navigate({ to: '/printers' });
      queries.removeQueries({ queryKey: ['printers', 'user', id] });
    },
  });
  const user = record.data;
  const when = (value: string | null) => (value ? new Date(value).toLocaleString(i18n.language) : t('printers.never'));

  return (
    <Page title={user ? `${user.firstName} ${user.lastName}` : t('printers.new')}>
      <Link to="/printers" className="text-sm underline">{t('printers.back')}</Link>
      <Problem error={record.error ?? remove.error} />
      {!id && settings.data && <Form user={null} defaultDomain={settings.data.defaultDomain} />}
      {user && (
        <>
          <Pin user={user} />
          {/* A new version of the record starts the form over with what is stored. */}
          <Form key={user.version} user={user} defaultDomain="" />
          <p className="text-sm">
            {t('printers.lastEmailed')}: {when(user.lastEmailedAt)} · {t('printers.lastExported')}: {when(user.lastExportedAt)}
          </p>
          <Confirm trigger={t('printers.delete')} title={t('printers.confirmDelete', { count: 1 })} confirm={t('printers.delete')} cancel={t('printers.cancel')} onConfirm={() => remove.mutate()} />
          <Card title={t('printers.history')}>
            <ul className="space-y-1 text-sm">
              {user.history.map((event, index) => (
                <li key={index}>{new Date(event.at).toLocaleString(i18n.language)} · {event.actor} · {event.action}</li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </Page>
  );
}
