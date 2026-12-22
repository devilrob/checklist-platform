import { api, Button, Card, Field, Notice, Page, SectionNav, Select, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AllowedGroup, MailboxStatus, Settings } from '../model.js';
import { Problem, Tabs } from './common.js';

type Loaded = Settings & { hasCredential: boolean; hasGraphSecret: boolean };

function Form({ initial, section }: { initial: Loaded; section: string }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState({ ...initial, protectedGroups: initial.protectedGroups.join('\n') });
  const [saved, setSaved] = useState(false);
  const [credential, setCredential] = useState('');
  const [graph, setGraph] = useState('');
  const change = (changes: Partial<typeof form>) => { setSaved(false); setForm((current) => ({ ...current, ...changes })); };
  const save = useMutation({
    mutationFn: async () => {
      await api('PUT', '/api/provisioning/settings', { ...form, protectedGroups: form.protectedGroups.split('\n').map((line) => line.trim()).filter(Boolean) });
      if (credential) await api('PUT', '/api/provisioning/secrets/credential', { value: credential });
      if (graph) await api('PUT', '/api/provisioning/secrets/graph', { value: graph });
    },
    onSuccess: () => { setSaved(true); setCredential(''); setGraph(''); void queries.invalidateQueries({ queryKey: ['provisioning'] }); },
  });
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      {section === 'directory' && (
        <>
      <Card title={t('provisioning.modeTitle')}>
        <Select label={t('provisioning.mode')} value={form.mode} onChange={(event) => change({ mode: event.target.value as Settings['mode'] })}>
          <option value="simulated">{t('provisioning.modes.simulated')}</option>
          <option value="live">{t('provisioning.modes.live')}</option>
        </Select>
        <p className="text-sm opacity-80">{t('provisioning.modeHelp')}</p>
      </Card>
      <Card title={t('provisioning.directory')}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('provisioning.server')} hint={t('provisioning.serverHint')} value={form.server} onChange={(event) => change({ server: event.target.value })} />
          <Field label={t('provisioning.baseDn')} value={form.baseDn} onChange={(event) => change({ baseDn: event.target.value })} />
          <Field label={t('provisioning.defaultOu')} value={form.defaultOu} onChange={(event) => change({ defaultOu: event.target.value })} />
          <Field label={t('provisioning.upnSuffix')} placeholder="example.com" value={form.upnSuffix} onChange={(event) => change({ upnSuffix: event.target.value })} />
          <Field label={t('provisioning.company')} value={form.company} onChange={(event) => change({ company: event.target.value })} />
          <Field label={t('provisioning.powershell')} hint={t('provisioning.powershellHint')} value={form.powershellPath} onChange={(event) => change({ powershellPath: event.target.value })} />
          <Field label={t('provisioning.serviceAccount')} hint={t('provisioning.serviceAccountHint')} value={form.credentialUsername} onChange={(event) => change({ credentialUsername: event.target.value })} />
          <Field label={t('provisioning.servicePassword')} hint={initial.hasCredential ? t('provisioning.secretKept') : undefined} type="password" autoComplete="new-password" value={credential} onChange={(event) => setCredential(event.target.value)} />
        </div>
        <TextArea label={t('provisioning.protectedGroups')} rows={3} value={form.protectedGroups} onChange={(event) => change({ protectedGroups: event.target.value })} />
        <p className="text-sm opacity-80">{t('provisioning.protectedHelp')}</p>
      </Card>
        </>
      )}
      {section === 'cloud' && (
        <>
      <Card title={t('provisioning.cloud')}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('provisioning.tenantId')} value={form.graphTenantId} onChange={(event) => change({ graphTenantId: event.target.value })} />
          <Field label={t('provisioning.clientId')} value={form.graphClientId} onChange={(event) => change({ graphClientId: event.target.value })} />
          <Field label={t('provisioning.clientSecret')} hint={initial.hasGraphSecret ? t('provisioning.secretKept') : undefined} type="password" autoComplete="new-password" value={graph} onChange={(event) => setGraph(event.target.value)} />
        </div>
      </Card>
        </>
      )}
      {section === 'exchange' && (
        <>
      <Card title={t('provisioning.exchange')}>
        <p className="text-sm opacity-80">{t('provisioning.exchangeHelp')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('provisioning.exchangeAppId')} value={form.exchangeAppId} onChange={(event) => change({ exchangeAppId: event.target.value })} />
          <Field label={t('provisioning.exchangeOrganization')} placeholder="example.onmicrosoft.com" value={form.exchangeOrganization} onChange={(event) => change({ exchangeOrganization: event.target.value })} />
          <Field label={t('provisioning.exchangeThumbprint')} hint={t('provisioning.exchangeThumbprintHint')} value={form.exchangeThumbprint} onChange={(event) => change({ exchangeThumbprint: event.target.value.replace(/\s/g, '') })} />
        </div>
        <Field label={t('provisioning.operatorPattern')} hint={t('provisioning.operatorPatternHint')} placeholder="*admin" value={form.operatorPattern} onChange={(event) => change({ operatorPattern: event.target.value })} />
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.waitForLicense} onChange={(event) => change({ waitForLicense: event.target.checked })} /> {t('provisioning.waitForLicense')}</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.exchangeWrites} onChange={(event) => change({ exchangeWrites: event.target.checked })} /> {t('provisioning.exchangeWrites')}</label>
        <p className="text-sm opacity-80">{t('provisioning.exchangeWritesHelp')}</p>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.adMembershipWrites} onChange={(event) => change({ adMembershipWrites: event.target.checked })} /> {t('provisioning.adMembershipWrites')}</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.cloudMembershipWrites} onChange={(event) => change({ cloudMembershipWrites: event.target.checked })} /> {t('provisioning.cloudMembershipWrites')}</label>
        <p className="text-sm opacity-80">{t('provisioning.membershipWritesHelp')}</p>
        <MailboxCache />
      </Card>
        </>
      )}
      {section === 'keeping' && (
        <>
      <Card title={t('provisioning.keeping')}>
        <Field label={t('provisioning.retention')} type="number" min={12} max={240} value={form.retentionMonths} onChange={(event) => change({ retentionMonths: Number(event.target.value) })} />
      </Card>
        </>
      )}
      <Problem error={save.error} />
      {saved && <Notice tone="success">{t('provisioning.saved')}</Notice>}
      <div className="sticky bottom-0 border-t border-slate-200 bg-slate-50/95 py-3 dark:border-slate-800 dark:bg-slate-950/95">
        <Button type="submit" disabled={save.isPending}>{t('provisioning.save')}</Button>
      </div>
    </form>
  );
}

/** What has been read from Exchange with the settings that are saved, and a button to read again. */
function MailboxCache() {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  // A read that was just asked for may not have started yet: keep looking for a moment.
  const askedAt = useRef(0);
  const state = useQuery({
    queryKey: ['provisioning', 'mailboxes'], queryFn: () => api<MailboxStatus>('GET', '/api/provisioning/mailboxes/status'),
    refetchInterval: (query) => (query.state.data?.running ? 5000 : Date.now() - askedAt.current < 20_000 ? 2000 : false),
  });
  const sync = useMutation({ mutationFn: () => api('POST', '/api/provisioning/mailboxes/sync'), onSuccess: () => { askedAt.current = Date.now(); void queries.invalidateQueries({ queryKey: ['provisioning', 'mailboxes'] }); } });
  if (!state.data?.configured) return <p className="text-sm opacity-80">{t('provisioning.exchangeSaveFirst')}</p>;
  const { running, status, syncedAt, mailboxes, unread, error } = state.data;
  return (
    <div className="space-y-2">
      <p className="text-sm">{t(`provisioning.mailboxStatus.${running ? 'syncing' : status}`)}{syncedAt && ` ${t('provisioning.mailboxRead', { count: mailboxes, when: new Date(syncedAt).toLocaleString(i18n.language) })}`}{unread > 0 && ` ${t('provisioning.mailboxUnread', { count: unread })}`}</p>
      {error && <Notice tone="error">{error}</Notice>}
      <Problem error={sync.error} />
      <Button type="button" variant="secondary" disabled={sync.isPending || running} onClick={() => sync.mutate()}>{t('provisioning.mailboxSync')}</Button>
    </div>
  );
}

/** Which privileged groups may be given when creating a user. Saved apart from the rest, with a reason and the password again. */
function PrivilegedGroups() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const saved = useQuery({ queryKey: ['provisioning', 'privileged'], queryFn: () => api<AllowedGroup[]>('GET', '/api/provisioning/privileged-groups') });
  const [draft, setDraft] = useState<AllowedGroup[] | null>(null);
  const [query, setQuery] = useState('');
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const list = draft ?? saved.data ?? [];
  const search = useMutation({ mutationFn: () => api<AllowedGroup[]>('GET', `/api/provisioning/lookup/groups?q=${encodeURIComponent(query.trim())}`) });
  const save = useMutation({
    mutationFn: () => api<AllowedGroup[]>('PUT', '/api/provisioning/privileged-groups', { groups: list.map((group) => group.dn), reason, password }),
    onSuccess: () => { setDraft(null); setReason(''); setPassword(''); void queries.invalidateQueries({ queryKey: ['provisioning', 'privileged'] }); },
  });
  return (
    <Card title={t('provisioning.privilegedTitle')}>
      <p className="text-sm opacity-80">{t('provisioning.privilegedHelp')}</p>
      {list.length === 0 && <p>{t('provisioning.none')}</p>}
      <ul className="space-y-1">
        {list.map((group) => <li key={group.dn} className="flex items-center gap-2"><span>{group.cn}</span><Button type="button" variant="secondary" onClick={() => setDraft(list.filter((entry) => entry.dn !== group.dn))}>{t('provisioning.remove')}</Button></li>)}
      </ul>
      <div className="flex flex-wrap items-end gap-2">
        <Field label={t('provisioning.findGroup')} value={query} onChange={(event) => setQuery(event.target.value)} />
        <Button type="button" variant="secondary" disabled={query.trim().length < 2 || search.isPending} onClick={() => search.mutate()}>{t('provisioning.search')}</Button>
      </div>
      <Problem error={search.error} />
      <ul className="space-y-1">
        {search.data?.map((group) => <li key={group.dn} className="flex items-center gap-2"><span>{group.cn}</span><Button type="button" variant="secondary" disabled={list.some((entry) => entry.dn === group.dn)} onClick={() => setDraft([...list, { dn: group.dn, cn: group.cn }])}>{t('provisioning.add')}</Button></li>)}
      </ul>
      {draft && (
        <div className="space-y-2">
          <Field label={t('provisioning.reason')} hint={t('provisioning.reasonHint')} value={reason} onChange={(event) => setReason(event.target.value)} />
          <Field label={t('provisioning.yourPassword')} hint={t('provisioning.yourPasswordHint')} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          <Button type="button" disabled={reason.trim().length < 10 || !password || save.isPending} onClick={() => save.mutate()}>{t('provisioning.save')}</Button>
        </div>
      )}
      <Problem error={save.error} />
    </Card>
  );
}

const SECTIONS = ['directory', 'cloud', 'exchange', 'keeping', 'groups'] as const;

export function SettingsPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const [section, setSection] = useState<(typeof SECTIONS)[number]>('directory');
  const settings = useQuery({ queryKey: ['provisioning', 'settings'], queryFn: () => api<Loaded>('GET', '/api/provisioning/settings'), staleTime: Infinity });
  return (
    <Page title={t('provisioning.title')}>
      <Tabs permissions={permissions} current="/provisioning/settings" />
      <Problem error={settings.error} />
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <SectionNav label={t('provisioning.settings')} sections={SECTIONS.map((key) => ({ key, label: t(`provisioning.sections.${key}`) }))} current={section} onChange={(key) => setSection(key as (typeof SECTIONS)[number])} />
        <div className="min-w-0 flex-1 space-y-4">
          {settings.data && section !== 'groups' && <Form initial={settings.data} section={section} />}
          {settings.data && section === 'groups' && <PrivilegedGroups />}
        </div>
      </div>
    </Page>
  );
}
