import { api, Badge, Button, Card, Confirm, Field, Notice, Pill, Select, Step, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';

interface Directory {
  enabled: boolean; controller: string; port: number | null; security: 'ldaps' | 'starttls' | 'none'; certificateName: string; baseDn: string; bindUser: string; caCertificate: string | null; bindPasswordSet: boolean;
}
interface Link { dn: string; groupId: string }
interface Person { displayName: string; email: string; groups: string[]; local: boolean }
type Failed = { ok: false; reason: string };
type Tested = Failed | { ok: true; baseDn: string; links: number; person: Person | null; missing: { why: 'nobody' | 'several' | 'elsewhere'; at: string } | null };
type Found = Failed | { ok: true; groups: { dn: string; name: string; description: string }[] };

/** The name at the start of a directory address, which is what people know it by. */
const nameOf = (dn: string) => /^[^=]+=((?:\\.|[^,\\])+)/.exec(dn)?.[1]?.replace(/\\(.)/g, '$1') ?? dn;

function Connection({ current }: { current: Directory }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [security, setSecurity] = useState(current.security);
  const save = useMutation({
    mutationFn: async (values: Record<string, string>) => {
      await api('PUT', '/api/directory-login', {
        enabled: current.enabled, controller: values.controller, port: values.port ? Number(values.port) : null, security, certificateName: values.certificateName,
        baseDn: values.baseDn, bindUser: values.bindUser, caCertificate: values.caCertificate?.trim() || null, ...(values.bindPassword && { bindPassword: values.bindPassword }),
      });
      return api<Tested>('POST', '/api/directory-login/test', {});
    },
    onSuccess: () => void queries.invalidateQueries({ queryKey: ['directory-login'] }),
  });
  return (
    <form className="space-y-3" onSubmit={onSubmit((values) => save.mutate(values))}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={t('directory.controller')} placeholder="dc1.example.com" name="controller" required defaultValue={current.controller} />
        <Field label={t('directory.baseDn')} placeholder="DC=example,DC=com" hint={t('directory.baseDnHint')} name="baseDn" required defaultValue={current.baseDn} />
        <Field label={t('directory.bindUser')} placeholder="service@example.com" hint={t('directory.bindUserHint')} name="bindUser" required defaultValue={current.bindUser} />
        <Field label={t('directory.bindPassword')} hint={current.bindPasswordSet ? t('directory.kept') : undefined} required={!current.bindPasswordSet} name="bindPassword" type="password" autoComplete="new-password" />
      </div>
      <div role="group" aria-labelledby="directory-security" className="space-y-2">
        <p id="directory-security" className="text-sm font-medium">{t('directory.security')}</p>
        <div className="flex flex-wrap gap-2">
          {(['ldaps', 'starttls', 'none'] as const).map((key) => <Pill key={key} pressed={security === key} onClick={() => setSecurity(key)}>{t(`directory.secure.${key}`)}</Pill>)}
        </div>
      </div>
      {security === 'none' && <Notice tone="error">{t('directory.plainWarning')}</Notice>}
      <details open={Boolean(current.caCertificate || current.certificateName || current.port)} className="rounded-md border border-slate-200 p-3 dark:border-slate-800">
        <summary className="cursor-pointer text-sm font-medium">{t('directory.more')}</summary>
        <div className="grid gap-3 pt-3 md:grid-cols-2">
          <Field label={t('directory.port')} hint={t('directory.portHint', { port: security === 'ldaps' ? 636 : 389 })} name="port" type="number" min={1} max={65535} defaultValue={current.port ?? ''} />
          <Field label={t('directory.certificateName')} hint={t('directory.certificateNameHint')} name="certificateName" defaultValue={current.certificateName} />
          <div className="md:col-span-2"><TextArea label={t('directory.certificate')} hint={t('directory.certificateHint')} name="caCertificate" rows={5} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900" placeholder="-----BEGIN CERTIFICATE-----" defaultValue={current.caCertificate ?? ''} /></div>
        </div>
      </details>
      <ErrorNotice error={save.error} />
      {save.data && <Notice tone={save.data.ok ? 'success' : 'error'}>{save.data.ok ? t('directory.testOk') : `${t('directory.savedBut')} ${t(`directory.reason.${save.data.reason}`)}`}</Notice>}
      <Button type="submit" busy={save.isPending}>{t('directory.saveTest')}</Button>
    </form>
  );
}

function Groups() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const links = useQuery({ queryKey: ['directory-login', 'groups'], queryFn: () => api<Link[]>('GET', '/api/directory-login/groups') });
  const groups = useQuery({ queryKey: ['groups'], queryFn: () => api<{ id: string; name: string; system: boolean; role: string | null }[]>('GET', '/api/groups') });
  const save = useMutation({ mutationFn: (next: Link[]) => api('PUT', '/api/directory-login/groups', { links: next }), onSuccess: () => { void queries.invalidateQueries({ queryKey: ['directory-login'] }); void queries.invalidateQueries({ queryKey: ['groups'] }); } });
  const search = useMutation({ mutationFn: (text: string) => api<Found>('POST', '/api/directory-login/groups/search', { text }) });
  const list = links.data ?? [];
  const named = (group: { name: string; role: string | null }) => (group.role ? t(`groups.builtIn.${group.role}`) : group.name);
  // The least it can give: more is chosen on purpose.
  const least = groups.data?.find((group) => group.role === 'viewer')?.id ?? groups.data?.[0]?.id;
  const add = (dn: string) => { if (least) save.mutate([...list, { dn, groupId: least }]); };
  return (
    <div className="space-y-3">
      <p className="text-sm">{t('directory.groupsHelp')}</p>
      <ErrorNotice error={links.error ?? groups.error ?? save.error ?? search.error} />
      {links.data && list.length === 0 && <Notice tone="info">{t('directory.noGroups')}</Notice>}
      {list.length > 0 && (
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {list.map((link, index) => (
            <li key={`${link.dn} ${link.groupId}`} className="flex flex-wrap items-end gap-3 py-3">
              <div className="min-w-0 flex-1 basis-60"><p className="font-semibold break-words">{nameOf(link.dn)}</p><p className="text-xs break-all opacity-80">{link.dn}</p></div>
              <div className="w-full sm:w-56">
                <Select label={t('directory.gives')} value={link.groupId} disabled={save.isPending} onChange={(event) => save.mutate(list.map((entry, at) => (at === index ? { ...entry, groupId: event.target.value } : entry)))}>
                  {groups.data?.map((group) => <option key={group.id} value={group.id}>{named(group)}</option>)}
                </Select>
              </div>
              <Confirm trigger={t('directory.removeGroup')} title={t('directory.confirmRemoveGroup', { name: nameOf(link.dn) })} confirm={t('directory.removeGroup')} cancel={t('common.cancel')} onConfirm={() => save.mutate(list.filter((_, at) => at !== index))} />
            </li>
          ))}
        </ul>
      )}
      <form className="flex flex-wrap items-end gap-2" onSubmit={onSubmit((values) => { const text = values.text!.trim(); if (/^\w+=.+,/.test(text)) add(text); else search.mutate(text); })}>
        <div className="min-w-0 flex-1 basis-60"><Field label={t('directory.findGroup')} hint={t('directory.findGroupHint')} name="text" required minLength={2} /></div>
        <Button type="submit" variant="secondary" className="mb-5" busy={search.isPending}>{t('directory.find')}</Button>
      </form>
      {search.data && !search.data.ok && <Notice tone="error">{t(`directory.reason.${search.data.reason}`)}</Notice>}
      {search.data?.ok && search.data.groups.length === 0 && <p className="text-sm">{t('directory.noneFound')}</p>}
      {search.data?.ok && search.data.groups.length > 0 && (
        <ul aria-label={t('directory.found')} className="divide-y divide-slate-200 rounded-md border border-slate-200 px-3 dark:divide-slate-800 dark:border-slate-800">
          {search.data.groups.map((group) => {
            const taken = list.some((link) => link.dn.toLowerCase() === group.dn.toLowerCase());
            return (
              <li key={group.dn} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1"><p className="font-medium break-words">{group.name}</p><p className="text-xs break-all opacity-80">{group.description || group.dn}</p></div>
                {taken ? <Badge tone="ok">{t('directory.added')}</Badge> : <Button variant="secondary" disabled={save.isPending} aria-label={t('directory.addNamed', { name: group.name })} onClick={() => add(group.dn)}>{t('directory.add')}</Button>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Try() {
  const { t } = useTranslation();
  const test = useMutation({ mutationFn: (username: string) => api<Tested>('POST', '/api/directory-login/test', { username }) });
  const answer = test.data;
  const person = answer?.ok ? answer.person : null;
  return (
    <div className="space-y-3">
      <p className="text-sm">{t('directory.tryHelp')}</p>
      <form className="flex flex-wrap items-end gap-2" onSubmit={onSubmit((values) => test.mutate(values.username!))}>
        <div className="min-w-0 flex-1 basis-60"><Field label={t('directory.who')} name="username" required autoComplete="off" /></div>
        <Button type="submit" variant="secondary" busy={test.isPending}>{t('directory.try')}</Button>
      </form>
      <ErrorNotice error={test.error} />
      {answer && !answer.ok && <Notice tone="error">{t(`directory.reason.${answer.reason}`)}</Notice>}
      {answer?.ok && answer.missing && <Notice tone="error">{t(`directory.missing.${answer.missing.why}`, { at: answer.missing.at })}</Notice>}
      {person && (
        <Notice tone={person.groups.length && !person.local ? 'success' : 'error'}>
          <strong>{person.displayName}</strong> ({person.email}): {person.local ? t('directory.isLocal') : person.groups.length ? t('directory.getsIn', { groups: person.groups.join(', ') }) : t('directory.inNoGroup')}
        </Notice>
      )}
    </div>
  );
}

/** For who manages groups but not the settings: who may come in, without the connection. */
export function DirectoryGroups() {
  const { t } = useTranslation();
  return <Card title={t('directory.step.groups')}><Groups /></Card>;
}

/** Sign-in with the company directory, in the order it is set up: where it is, who may come in, and a try before anyone needs it. */
export function DirectorySection({ canGroups }: { canGroups: boolean }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const settings = useQuery({ queryKey: ['directory-login', 'settings'], queryFn: () => api<Directory>('GET', '/api/directory-login') });
  const current = settings.data;
  const turn = useMutation({
    mutationFn: (enabled: boolean) => api('PUT', '/api/directory-login', { ...current, enabled }),
    onSuccess: () => { void queries.invalidateQueries({ queryKey: ['directory-login'] }); void queries.invalidateQueries({ queryKey: ['branding'] }); },
  });
  if (!current) return <ErrorNotice error={settings.error} />;
  const ready = Boolean(current.controller && current.baseDn && current.bindUser && current.bindPasswordSet);
  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0 flex-1 basis-72 space-y-1">
          <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold">{t('directory.title')} <Badge tone={current.enabled ? 'ok' : 'neutral'}>{t(current.enabled ? 'directory.on' : 'directory.off')}</Badge></h2>
          <p className="text-sm opacity-90">{t('directory.help')}</p>
        </div>
        {current.enabled
          ? <Confirm trigger={t('directory.turnOff')} title={t('directory.confirmOff')} confirm={t('directory.turnOff')} cancel={t('common.cancel')} busy={turn.isPending} onConfirm={() => turn.mutate(false)} />
          : <Button disabled={!ready} busy={turn.isPending} onClick={() => turn.mutate(true)}>{t('directory.turnOn')}</Button>}
      </section>
      <ErrorNotice error={turn.error} />
      <Step number={1} title={t('directory.step.connection')}><Connection current={current} /></Step>
      {canGroups && <Step number={2} title={t('directory.step.groups')}><Groups /></Step>}
      <Step number={canGroups ? 3 : 2} title={t('directory.step.try')}><Try /></Step>
    </div>
  );
}
