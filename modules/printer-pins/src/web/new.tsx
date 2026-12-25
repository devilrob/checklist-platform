import { api, Button, Field, Notice, Page, Select, Step, TextArea } from '@platform/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { baseUsername, type Config, STATUSES, type UserInput } from '../pin.js';
import { MailMissing, Problem, Tabs, useConfig, useDepartments } from './common.js';

const ANOTHER = 'another';

function Form({ config }: { config: Config }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const navigate = useNavigate();
  const departments = useDepartments();
  const [value, setValue] = useState<UserInput>({ firstName: '', lastName: '', email: '', departmentId: '', domain: config.defaultDomain, status: 'active', notes: '' });
  const change = (changes: Partial<UserInput>) => setValue((current) => ({ ...current, ...changes }));
  const [department, setDepartment] = useState('');
  const [send, setSend] = useState(true);
  // With no departments yet there is nothing to choose: the first one is written here.
  const another = value.departmentId === ANOTHER || departments.data?.length === 0;
  const active = value.status === 'active';
  const create = useMutation({
    mutationFn: async () => {
      let { departmentId } = value;
      if (another) {
        departmentId = (await api<{ id: string }>('POST', '/api/printers/departments', { name: department })).id;
        // Kept at once, so that trying again after an error does not make it twice.
        change({ departmentId });
        await queries.invalidateQueries({ queryKey: ['printers', 'departments'] });
      }
      return api<{ id: string }>('POST', '/api/printers/users', { ...value, departmentId, send: send && active && config.mail });
    },
    onSuccess: ({ id }) => {
      void queries.invalidateQueries({ queryKey: ['printers'] });
      void navigate({ to: '/printers/people', search: { open: id } as never });
    },
  });
  const submit = (event: FormEvent) => { event.preventDefault(); create.mutate(); };
  const text = (key: 'firstName' | 'lastName' | 'email' | 'domain', type = 'text') => <Field label={t(`printers.${key}`)} type={type} required autoComplete="off" value={value[key]} onChange={(event) => change({ [key]: event.target.value })} />;
  const named = value.firstName.trim() || value.lastName.trim();
  return (
    <form onSubmit={submit} className="max-w-4xl space-y-4">
      <Step number={1} title={t('printers.whoIsIt')}>
        <div className="grid gap-3 sm:grid-cols-2">
          {text('firstName')}{text('lastName')}{text('email', 'email')}
          {departments.data && departments.data.length > 0 && (
            <Select label={t('printers.department')} required value={value.departmentId} onChange={(event) => change({ departmentId: event.target.value })}>
              <option value="">{t('printers.none')}</option>
              {departments.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              <option value={ANOTHER}>{t('printers.anotherDepartment')}</option>
            </Select>
          )}
          {another && <Field label={t('printers.newDepartment')} required maxLength={120} value={department} onChange={(event) => setDepartment(event.target.value)} />}
        </div>
        <details open={!config.defaultDomain}>
          <summary className="cursor-pointer text-sm font-medium">{t('printers.moreDetails')}</summary>
          <div className="grid gap-3 pt-3 sm:grid-cols-2">
            {text('domain')}
            <Select label={t('printers.status')} value={value.status} onChange={(event) => change({ status: event.target.value as UserInput['status'] })}>
              {STATUSES.map((item) => <option key={item} value={item}>{t(`printers.statuses.${item}`)}</option>)}
            </Select>
          </div>
          <div className="pt-3"><TextArea label={t('printers.notes')} rows={2} maxLength={2000} value={value.notes} onChange={(event) => change({ notes: event.target.value })} /></div>
        </details>
        {named && <p className="text-sm">{t('printers.willBe')} <strong className="break-all">{value.domain && `${value.domain.toLowerCase()}\\`}{baseUsername(value.firstName, value.lastName)}</strong>. {t('printers.willBeHint')}</p>}
      </Step>
      <Step number={2} title={t('printers.itsPin')}>
        <p className="text-sm">{t('printers.itsPinText')}</p>
        {active
          ? <><MailMissing /><label className="flex items-center gap-2"><input type="checkbox" disabled={!config.mail} checked={send && config.mail} onChange={(event) => setSend(event.target.checked)} /> {t('printers.sendNow')}</label></>
          : <Notice tone="info">{t('printers.inactiveNew')}</Notice>}
        <Problem error={create.error} />
        <Button type="submit" busy={create.isPending}>{t('printers.create')}</Button>
      </Step>
    </form>
  );
}

export function NewPage() {
  const { t } = useTranslation();
  const config = useConfig();
  return (
    <Page wide title={t('printers.title')}>
      <Tabs current="/printers/new" />
      <Problem error={config.error} />
      {config.data && <Form config={config.data} />}
    </Page>
  );
}
