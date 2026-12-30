import { api, Boxes, Button, Card, Confirm, Field, Notice, Page, SectionNav, Select, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { type ReactNode, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AllowedGroup, MailboxStatus, Settings } from '../model.js';
import { GroupSearch, isReasoned, type Me, OuField, Problem, type Reasoned, ReasonFields, Tabs, useWhen } from './common.js';
import { Connections } from './health.js';

type Loaded = Settings & { hasCredential: boolean; hasGraphSecret: boolean };
const SECTIONS = ['health', 'changes', 'directory', 'cloud', 'exchange', 'groups', 'keeping'] as const;
type Section = (typeof SECTIONS)[number];

const Check = ({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) => (
  <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={checked} onChange={(event) => onChange(event.target.checked)} /> <span>{children}</span></label>
);

/** Every section shares this form, so that going from one to another loses nothing typed. */
function Form({ initial, section }: { initial: Loaded; section: Section }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [form, setForm] = useState({ ...initial, protectedGroups: initial.protectedGroups.join('\n') });
  const [saved, setSaved] = useState(false);
  const [credential, setCredential] = useState('');
  const [graph, setGraph] = useState('');
  const change = (changes: Partial<typeof form>) => { setSaved(false); setForm((current) => ({ ...current, ...changes })); };
  const secret = (set: (value: string) => void) => (event: { target: { value: string } }) => { setSaved(false); set(event.target.value); };
  const save = useMutation({
    mutationFn: async () => {
      await api('PUT', '/api/provisioning/settings', { ...form, protectedGroups: form.protectedGroups.split('\n').map((line) => line.trim()).filter(Boolean) });
      if (credential) await api('PUT', '/api/provisioning/secrets/credential', { value: credential });
      if (graph) await api('PUT', '/api/provisioning/secrets/graph', { value: graph });
    },
    onSuccess: () => { setSaved(true); setCredential(''); setGraph(''); void queries.invalidateQueries({ queryKey: ['provisioning'] }); },
  });
  const goingLive = form.mode === 'live' && initial.mode !== 'live';
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (!goingLive) save.mutate(); }}>
      {section === 'changes' && (
        <Boxes name="provisioning.changes">
          <Card title={t('provisioning.modeTitle')}>
            <Select label={t('provisioning.mode')} value={form.mode} onChange={(event) => change({ mode: event.target.value as Settings['mode'] })}>
              <option value="simulated">{t('provisioning.modes.simulated')}</option>
              <option value="live">{t('provisioning.modes.live')}</option>
            </Select>
            <p className="text-sm opacity-80">{t('provisioning.modeHelp')}</p>
          </Card>
          <Card title={t('provisioning.newAccounts')}>
            <Check checked={form.waitForLicense} onChange={(waitForLicense) => change({ waitForLicense })}>{t('provisioning.waitForLicense')}</Check>
            <Check checked={form.exchangeWrites} onChange={(exchangeWrites) => change({ exchangeWrites })}>{t('provisioning.exchangeWrites')}</Check>
            <p className="text-sm opacity-80">{t('provisioning.exchangeWritesHelp')}</p>
          </Card>
          <Card title={t('provisioning.membership')}>
            <Check checked={form.adMembershipWrites} onChange={(adMembershipWrites) => change({ adMembershipWrites })}>{t('provisioning.adMembershipWrites')}</Check>
            <Check checked={form.cloudMembershipWrites} onChange={(cloudMembershipWrites) => change({ cloudMembershipWrites })}>{t('provisioning.cloudMembershipWrites')}</Check>
            <p className="text-sm opacity-80">{t('provisioning.membershipWritesHelp')}</p>
          </Card>
          <Card title={t('provisioning.whoMayChange')}>
            <Field label={t('provisioning.operatorPattern')} hint={t('provisioning.operatorPatternHint')} placeholder="*admin" value={form.operatorPattern} onChange={(event) => change({ operatorPattern: event.target.value })} />
          </Card>
        </Boxes>
      )}
      {section === 'directory' && (
        <Boxes name="provisioning.directory">
          <Card title={t('provisioning.neededFirst')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('provisioning.upnSuffix')} placeholder="example.com" value={form.upnSuffix} onChange={(event) => change({ upnSuffix: event.target.value })} />
              <OuField label={t('provisioning.defaultOu')} hint={t('provisioning.defaultOuHint')} value={form.defaultOu} onChange={(defaultOu) => change({ defaultOu })} />
              <Field label={t('provisioning.company')} hint={t('provisioning.companyHint')} value={form.company} onChange={(event) => change({ company: event.target.value })} />
            </div>
          </Card>
          <Card title={t('provisioning.directory')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('provisioning.server')} hint={t('provisioning.serverHint')} value={form.server} onChange={(event) => change({ server: event.target.value })} />
              <Field label={t('provisioning.baseDn')} placeholder="DC=example,DC=com" value={form.baseDn} onChange={(event) => change({ baseDn: event.target.value })} />
              <Field label={t('provisioning.serviceAccount')} hint={t('provisioning.serviceAccountHint')} value={form.credentialUsername} onChange={(event) => change({ credentialUsername: event.target.value })} />
              <Field label={t('provisioning.servicePassword')} hint={initial.hasCredential ? t('provisioning.secretKept') : undefined} type="password" autoComplete="new-password" value={credential} onChange={secret(setCredential)} />
              <Field label={t('provisioning.powershell')} hint={t('provisioning.powershellHint')} value={form.powershellPath} onChange={(event) => change({ powershellPath: event.target.value })} />
            </div>
          </Card>
          <Card title={t('provisioning.protectedTitle')}>
            <TextArea label={t('provisioning.protectedGroups')} rows={3} value={form.protectedGroups} onChange={(event) => change({ protectedGroups: event.target.value })} />
            <p className="text-sm opacity-80">{t('provisioning.protectedHelp')}</p>
          </Card>
        </Boxes>
      )}
      {section === 'cloud' && (
        <Card title={t('provisioning.cloud')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('provisioning.tenantId')} value={form.graphTenantId} onChange={(event) => change({ graphTenantId: event.target.value })} />
            <Field label={t('provisioning.clientId')} value={form.graphClientId} onChange={(event) => change({ graphClientId: event.target.value })} />
            <Field label={t('provisioning.clientSecret')} hint={initial.hasGraphSecret ? t('provisioning.secretKept') : undefined} type="password" autoComplete="new-password" value={graph} onChange={secret(setGraph)} />
          </div>
        </Card>
      )}
      {section === 'exchange' && (
        <Card title={t('provisioning.exchange')}>
          <p className="text-sm opacity-80">{t('provisioning.exchangeHelp')}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('provisioning.exchangeAppId')} value={form.exchangeAppId} onChange={(event) => change({ exchangeAppId: event.target.value })} />
            <Field label={t('provisioning.exchangeOrganization')} placeholder="example.onmicrosoft.com" value={form.exchangeOrganization} onChange={(event) => change({ exchangeOrganization: event.target.value })} />
            <Field label={t('provisioning.exchangeThumbprint')} hint={t('provisioning.exchangeThumbprintHint')} value={form.exchangeThumbprint} onChange={(event) => change({ exchangeThumbprint: event.target.value.replace(/\s/g, '') })} />
          </div>
          <MailboxCache />
        </Card>
      )}
      {section === 'keeping' && (
        <Card title={t('provisioning.sections.keeping')}>
          <Field label={t('provisioning.retention')} type="number" min={12} max={240} value={form.retentionMonths} onChange={(event) => change({ retentionMonths: Number(event.target.value) })} />
        </Card>
      )}
      <Problem error={save.error} />
      {saved && <Notice tone="success">{t('provisioning.saved')}</Notice>}
      <div className="sticky bottom-0 border-t border-slate-200 bg-slate-50/95 py-3 dark:border-slate-800 dark:bg-slate-950/95">
        {goingLive
          ? <Confirm main trigger={t('provisioning.save')} title={t('provisioning.confirmLive')} confirm={t('provisioning.goLive')} cancel={t('provisioning.cancel')} busy={save.isPending} onConfirm={() => save.mutate()} />
          : <Button type="submit" busy={save.isPending}>{t('provisioning.save')}</Button>}
      </div>
    </form>
  );
}

/** What has been read from Exchange with the settings that are saved, and a button to read again. */
function MailboxCache() {
  const { t } = useTranslation();
  const when = useWhen();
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
      <p className="text-sm">{t(`provisioning.mailboxStatus.${running ? 'syncing' : status}`)}{syncedAt && ` ${t('provisioning.mailboxRead', { count: mailboxes, when: when(syncedAt) })}`}{unread > 0 && ` ${t('provisioning.mailboxUnread', { count: unread })}`}</p>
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
  const [reasoned, setReasoned] = useState<Reasoned>({ reason: '', password: '' });
  const list = draft ?? saved.data ?? [];
  const save = useMutation({
    mutationFn: () => api<AllowedGroup[]>('PUT', '/api/provisioning/privileged-groups', { groups: list.map((group) => group.dn), ...reasoned }),
    onSuccess: () => { setDraft(null); setReasoned({ reason: '', password: '' }); void queries.invalidateQueries({ queryKey: ['provisioning', 'privileged'] }); },
  });
  return (
    <Card title={t('provisioning.privilegedTitle')}>
      <p className="text-sm opacity-80">{t('provisioning.privilegedHelp')}</p>
      <Problem error={saved.error} />
      {list.length === 0 && <p>{t('provisioning.none')}</p>}
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {list.map((group) => <li key={group.dn} className="flex items-center justify-between gap-2 py-2"><span className="min-w-0 break-words" title={group.dn}>{group.cn}</span><Button variant="secondary" aria-label={`${t('provisioning.remove')}: ${group.cn}`} onClick={() => setDraft(list.filter((entry) => entry.dn !== group.dn))}>{t('provisioning.remove')}</Button></li>)}
      </ul>
      <GroupSearch label={t('provisioning.findGroup')} ad={(group) => ({ ...(list.some((entry) => entry.dn === group.dn) && { why: t('provisioning.alreadyChosen') }), onAdd: () => setDraft([...list, { dn: group.dn, cn: group.cn }]) })} />
      {draft && (
        <div className="space-y-3">
          <Notice tone="info">{t('provisioning.notSavedYet')}</Notice>
          <ReasonFields value={reasoned} onChange={setReasoned} />
          <Button busy={save.isPending} disabled={!isReasoned(reasoned)} onClick={() => save.mutate()}>{t('provisioning.save')}</Button>
        </div>
      )}
      <Problem error={save.error} />
      {save.isSuccess && !draft && <Notice tone="success">{t('provisioning.saved')}</Notice>}
    </Card>
  );
}

export function SettingsPage({ me }: { me: Me }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const asked = (useSearch({ strict: false }) as { section?: string }).section;
  const section = SECTIONS.find((key) => key === asked) ?? 'health';
  const settings = useQuery({ queryKey: ['provisioning', 'settings'], queryFn: () => api<Loaded>('GET', '/api/provisioning/settings'), staleTime: Infinity });
  return (
    <Page wide title={t('provisioning.title')}>
      <Tabs permissions={me.permissions} current="/provisioning/settings" />
      <Problem error={settings.error} />
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <SectionNav label={t('provisioning.settings')} sections={SECTIONS.map((key) => ({ key, label: t(`provisioning.sections.${key}`) }))} current={section} onChange={(key) => void navigate({ to: '/provisioning/settings', search: { section: key } as never, replace: true })} />
        <div className="min-w-0 max-w-5xl flex-1 space-y-4">
          {section === 'health' && <Connections />}
          {/* Hidden, never taken away: what was typed in them is still there on the way back. */}
          <div hidden={section !== 'groups'}><PrivilegedGroups /></div>
          {settings.data && <div hidden={section === 'health' || section === 'groups'}><Form initial={settings.data} section={section} /></div>}
        </div>
      </div>
    </Page>
  );
}
