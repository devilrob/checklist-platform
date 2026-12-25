import { api, ApiError, Button, Confirm, Field, Notice, Select, StepItem, StepList, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type HistoryRow, MASKED_PIN, type PrinterUser, STATUSES, type UserInput } from '../pin.js';
import { MailMissing, nameOf, Problem, useConfig, useDepartments, useMailError, useWhen } from './common.js';
import { FileButton, MarkButton, Outcome, SendButton, useWork } from './do.js';
import { Changed, useEvent } from './history.js';

export type StoredPerson = PrinterUser & { history: HistoryRow[] };
export const usePerson = (id: string) => useQuery({ queryKey: ['printers', 'user', id], queryFn: () => api<StoredPerson>('GET', `/api/printers/users/${id}`), refetchInterval: (query) => (query.state.data?.mail === 'sending' ? 3_000 : false) });

/** A PIN that was asked for goes away by itself. */
const SHOWN_FOR = 30_000;

/** Hidden until asked for; every look and copy is recorded by the server. */
function Pin({ user }: { user: PrinterUser }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [pin, setPin] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!pin) return undefined;
    const timer = setTimeout(() => setPin(''), SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [pin]);
  const reveal = useMutation({
    mutationFn: async (purpose: 'show' | 'copy' | 'credentials') => {
      setCopied(false);
      const { pin: value } = await api<{ pin: string }>('POST', `/api/printers/users/${user.id}/pin`, { purpose });
      if (purpose === 'show') return setPin(value);
      // Without a secure address the browser has no clipboard at all.
      await Promise.resolve().then(() => navigator.clipboard.writeText(purpose === 'copy' ? value : `${nameOf(user)}\n${user.domain}\\${user.username}\nPIN: ${value}\n${user.email}`)).catch(() => { throw new ApiError(0, 'clipboard'); });
      setCopied(true);
    },
    onSettled: () => queries.invalidateQueries({ queryKey: ['printers', 'user', user.id] }),
  });
  const regenerate = useMutation({
    mutationFn: () => api('POST', `/api/printers/users/${user.id}/pin/regenerate`, { send: false }),
    onSuccess: () => { setPin(''); setCopied(false); },
    onSettled: () => queries.invalidateQueries({ queryKey: ['printers'] }),
  });
  return (
    <>
      <p className="basis-full font-mono text-2xl" data-testid="pin">{pin || MASKED_PIN}</p>
      <Button variant="secondary" busy={reveal.isPending} onClick={() => (pin ? setPin('') : reveal.mutate('show'))}>{t(pin ? 'printers.hide' : 'printers.show')}</Button>
      <Button variant="secondary" disabled={reveal.isPending} onClick={() => reveal.mutate('copy')}>{t('printers.copy')}</Button>
      <Button variant="secondary" disabled={reveal.isPending} onClick={() => reveal.mutate('credentials')}>{t('printers.copyAll')}</Button>
      <Confirm trigger={t('printers.regenerate')} title={t('printers.confirmRegenerate')} confirm={t('printers.regenerate')} cancel={t('printers.cancel')} busy={regenerate.isPending} onConfirm={() => regenerate.mutate()} />
      {copied && <Notice tone="success">{t('printers.copied')}</Notice>}
      {regenerate.isSuccess && <Notice tone="success">{t('printers.regenerated')}</Notice>}
      <Problem error={reveal.error ?? regenerate.error} />
    </>
  );
}

function DataForm({ user }: { user: StoredPerson }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const departments = useDepartments().data ?? [];
  const { firstName, lastName, email, departmentId, domain, status, notes } = user;
  const [value, setValue] = useState<UserInput>({ firstName, lastName, email, departmentId, domain, status, notes });
  const save = useMutation({ mutationFn: () => api('PUT', `/api/printers/users/${user.id}`, { ...value, version: user.version }), onSuccess: () => queries.invalidateQueries({ queryKey: ['printers'] }) });
  const submit = (event: FormEvent) => { event.preventDefault(); save.mutate(); };
  const text = (key: 'firstName' | 'lastName' | 'email' | 'domain', required = true, type = 'text') => <Field label={t(`printers.${key}`)} type={type} required={required} value={value[key]} onChange={(event) => setValue({ ...value, [key]: event.target.value })} />;
  return (
    <form onSubmit={submit} className="space-y-3 pt-3">
      {text('firstName')}{text('lastName', user.lastName !== '')}{text('email', true, 'email')}
      <Select label={t('printers.department')} required value={value.departmentId} onChange={(event) => setValue({ ...value, departmentId: event.target.value })}>
        {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </Select>
      <Select label={t('printers.status')} value={value.status} onChange={(event) => setValue({ ...value, status: event.target.value as UserInput['status'] })}>
        {STATUSES.map((item) => <option key={item} value={item}>{t(`printers.statuses.${item}`)}</option>)}
      </Select>
      {text('domain')}
      <TextArea label={t('printers.notes')} rows={2} maxLength={2000} value={value.notes} onChange={(event) => setValue({ ...value, notes: event.target.value })} />
      <p className="text-sm opacity-80">{t('printers.usernameHint')}</p>
      <Problem error={save.error} />
      <Button type="submit" busy={save.isPending}>{t('printers.save')}</Button>
    </form>
  );
}

/** One person: the PIN, the printers and the person as steps, then their data and what was done. */
export function PersonWork({ user, onDeleted }: { user: StoredPerson; onDeleted: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const when = useWhen();
  const event = useEvent();
  const reason = useMailError();
  const work = useWork();
  const mail = useConfig().data?.mail ?? true;
  const remove = useMutation({ mutationFn: () => api('DELETE', `/api/printers/users/${user.id}`), onSuccess: () => { onDeleted(); void queries.invalidateQueries({ queryKey: ['printers'] }); } });
  // Shown until the next visit, although saving draws the form again.
  const [version] = useState(user.version);
  const selection = { ids: [user.id] };
  const active = user.status === 'active';
  const printers = !active ? 'later' : user.loadedAt ? 'done' : 'now';
  const told = !active ? 'later' : user.mail === 'failed' ? 'attention' : user.toldAt ? 'done' : 'now';
  return (
    <>
      <StepList stacked label={t('printers.whatIsLeft')}>
        <StepItem number={1} state="done" stateLabel={t('printers.states.done')} title={t('printers.pin')} text={`${user.domain}\\${user.username}`}><Pin user={user} /></StepItem>
        <StepItem number={2} state={printers} stateLabel={t(`printers.states.${printers}`)} title={t('printers.step.printers')}
          text={!active ? t('printers.inactivePrinters') : user.loadedAt ? t('printers.loadedOn', { when: when(user.loadedAt) }) : t(user.lastExportedAt ? 'printers.loadAgain' : 'printers.loadFirst')}>
          {active && <FileButton work={work} selection={selection} count={1} />}
          {printers === 'now' && <MarkButton work={work} selection={selection} count={1} what="printers" />}
        </StepItem>
        <StepItem number={3} state={told} stateLabel={t(`printers.states.${told}`)} title={t('printers.step.person')}
          text={!active ? t('printers.inactivePerson') : user.mail === 'sending' ? t('printers.mailSending') : user.mail === 'failed' ? `${t('printers.mailFailed')}: ${reason(user.mailError)}` : user.toldAt ? t('printers.toldOn', { when: when(user.toldAt) }) : t('printers.tellFirst')}>
          {active && user.mail !== 'sending' && <SendButton work={work} selection={selection} count={1} disabled={!mail} {...(user.toldAt && { label: t('printers.sendAgain') })} />}
          {active && !user.toldAt && user.mail !== 'sending' && <MarkButton work={work} selection={selection} count={1} what="person" />}
          {active && !user.toldAt && <div className="basis-full"><MailMissing /></div>}
        </StepItem>
      </StepList>
      <Outcome work={work} />
      {user.version > version && <Notice tone="success">{t('printers.saved')}</Notice>}
      <details>
        <summary className="cursor-pointer font-semibold">{t('printers.data')}</summary>
        {/* A new version of the record starts the form over with what is stored. */}
        <DataForm key={user.version} user={user} />
      </details>
      <details>
        <summary className="cursor-pointer font-semibold">{t('printers.history')}</summary>
        <ul className="space-y-2 pt-3 text-sm">
          {user.history.filter((row) => row.action !== 'printer.pins.queued').map((row, index) => <li key={index}><strong className="block">{event(row.action)}</strong><Changed detail={row.detail} /><span className="block break-words opacity-80">{when(row.at)} · {row.actor}</span></li>)}
        </ul>
      </details>
      <Problem error={remove.error} />
      <Confirm trigger={t('printers.delete')} title={t('printers.confirmDelete', { count: 1 })} confirm={t('printers.delete')} cancel={t('printers.cancel')} busy={remove.isPending} onConfirm={() => remove.mutate()} />
    </>
  );
}
