import { type Me, PASSWORD_MIN_LENGTH, ROLES, type Role, type UserRow } from '@platform/contracts';
import { api, Badge, Button, Card, Confirm, EmptyState, Field, Notice, Page, Pill, SidePanel, TabBar, Table, useToast, Split } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';
import { useBranding } from './branding.js';
import { SessionsCard } from './sessions.js';

type Changes = { role?: Role; active?: boolean; password?: string; directory?: boolean };

function RoleChoice({ value, onChange }: { value: Role; onChange: (role: Role) => void }) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={t('accounts.role')} className="space-y-2">
      <div className="flex flex-wrap gap-2">{ROLES.map((role) => <Pill key={role} pressed={role === value} onClick={() => onChange(role)}>{t(`accounts.${role}`)}</Pill>)}</div>
      <p className="text-sm opacity-80">{t(`accounts.roleHelp.${value}`)}</p>
    </div>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"><h3 className="font-semibold">{title}</h3>{children}</section>
);

const TemporaryPassword = () => {
  const { t } = useTranslation();
  return <Field label={t('accounts.temporary')} hint={t('accounts.temporaryHint')} name="password" type="password" required minLength={PASSWORD_MIN_LENGTH} autoComplete="new-password" />;
};

/** One account: what it may do, how it signs in, and whether it is on. */
function AccountPanel({ user, directoryOn, onClose }: { user: UserRow; directoryOn: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const update = useMutation({
    mutationFn: (changes: Changes) => api('PATCH', `/api/users/${user.id}`, changes),
    onSuccess: () => { toast('success', t('common.saved')); void queries.invalidateQueries({ queryKey: ['users'] }); void queries.invalidateQueries({ queryKey: ['sessions'] }); },
  });
  const mine = queries.getQueryData<Me>(['me'])?.id === user.id;
  const remove = useMutation({
    mutationFn: () => api('DELETE', `/api/users/${user.id}`),
    onSuccess: () => { toast('success', t('accounts.removed')); onClose(); void queries.invalidateQueries({ queryKey: ['users'] }); void queries.invalidateQueries({ queryKey: ['sessions'] }); void queries.invalidateQueries({ queryKey: ['groups'] }); },
  });
  const clearTwoFactor = useMutation({ mutationFn: () => api('DELETE', `/api/auth/2fa/users/${user.id}`), onSuccess: () => toast('success', t('twoFactor.cleared')) });
  return (
    <SidePanel label={t('accounts.account')} icon="users" title={user.displayName} subtitle={user.email} close={t('common.close')} onClose={onClose}>
      <ErrorNotice error={update.error ?? remove.error ?? clearTwoFactor.error} />
      <Part title={t('accounts.role')}><RoleChoice value={user.role} onChange={(role) => { if (role !== user.role) update.mutate({ role }); }} /></Part>
      <Part title={t('accounts.signsIn')}>
        <p className="text-sm">{t(user.directory ? 'accounts.withDirectory' : 'accounts.withPassword')}</p>
        <form key={String(user.directory)} className="space-y-3" onSubmit={onSubmit((values, form) => update.mutate({ password: values.password!, ...(user.directory && { directory: false }) }, { onSuccess: () => form.reset() }))}>
          <TemporaryPassword />
          <Button type="submit" variant="secondary" busy={update.isPending}>{t(user.directory ? 'accounts.toPassword' : 'accounts.reset')}</Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {!user.directory && directoryOn && <Confirm main trigger={t('accounts.toDirectory')} title={t('accounts.confirmDirectory', { name: user.displayName })} confirm={t('accounts.toDirectory')} cancel={t('common.cancel')} onConfirm={() => update.mutate({ directory: true })} />}
          <Confirm trigger={t('twoFactor.clear')} title={t('twoFactor.confirmClear', { name: user.displayName })} confirm={t('twoFactor.clear')} cancel={t('common.cancel')} onConfirm={() => clearTwoFactor.mutate()} />
        </div>
      </Part>
      <Part title={t('accounts.status')}>
        <p><Badge tone={user.active ? 'ok' : 'neutral'}>{t(user.active ? 'accounts.active' : 'accounts.disabled')}</Badge></p>
        <div className="flex flex-wrap gap-2">
          {user.active
            ? <Confirm trigger={t('accounts.disable')} title={t('accounts.confirmDisable', { name: user.displayName })} confirm={t('accounts.disable')} cancel={t('common.cancel')} onConfirm={() => update.mutate({ active: false })} />
            : <Button variant="secondary" onClick={() => update.mutate({ active: true })}>{t('accounts.enable')}</Button>}
          {!mine && <Confirm trigger={t('accounts.remove')} title={t(user.directory ? 'accounts.confirmRemoveDirectory' : 'accounts.confirmRemove', { name: user.displayName, email: user.email })} confirm={t('accounts.remove')} cancel={t('common.cancel')} busy={remove.isPending} onConfirm={() => remove.mutate()} />}
        </div>
        {mine && <p className="text-sm opacity-80">{t('accounts.ownAccount')}</p>}
      </Part>
    </SidePanel>
  );
}

function NewAccount({ directoryOn, onClose, onCreated }: { directoryOn: boolean; onClose: () => void; onCreated: () => void }) {
  const { t } = useTranslation();
  const [role, setRole] = useState<Role>('viewer');
  const create = useMutation({ mutationFn: (values: Record<string, string>) => api('POST', '/api/users', { ...values, role }), onSuccess: onCreated });
  return (
    <SidePanel label={t('accounts.add')} icon="userPlus" title={t('accounts.add')} close={t('common.close')} onClose={onClose}>
      {directoryOn && <Notice tone="info">{t('accounts.directoryAlone')}</Notice>}
      <form className="space-y-4" onSubmit={onSubmit((values) => create.mutate(values))}>
        <Field label={t('accounts.name')} name="displayName" required />
        <Field label={t('auth.email')} name="email" type="email" required autoComplete="off" />
        <RoleChoice value={role} onChange={setRole} />
        <TemporaryPassword />
        <ErrorNotice error={create.error} />
        <Button type="submit" busy={create.isPending}>{t('accounts.create')}</Button>
      </form>
    </SidePanel>
  );
}

const VIEWS = ['all', 'active', 'disabled'] as const;

function People() {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const directoryOn = useBranding().data?.directory ?? false;
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<UserRow[]>('GET', '/api/users') });
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState<(typeof VIEWS)[number]>('all');
  const [search, setSearch] = useState('');
  const all = users.data ?? [];
  const inView = (user: UserRow, which: string) => which === 'all' || user.active === (which === 'active');
  const wanted = search.trim().toLowerCase();
  const shown = all.filter((user) => inView(user, view) && `${user.displayName} ${user.email}`.toLowerCase().includes(wanted));
  const current = all.find((user) => user.id === open);
  const close = () => setOpen(null);
  // Somebody who came in through the directory once keeps showing how, even with it off.
  const showsWay = directoryOn || all.some((user) => user.directory);
  return (
    <Split name="core.accounts" open={Boolean(open)}>
        <Card>
          <ErrorNotice error={users.error} />
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-60 flex-1"><Field label={t('accounts.search')} type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
            <Button onClick={() => setOpen('new')}>{t('accounts.add')}</Button>
          </div>
          <div className="flex flex-wrap gap-2">{VIEWS.map((key) => <Pill key={key} pressed={key === view} onClick={() => setView(key)}>{t(`accounts.view.${key}`)} ({all.filter((user) => inView(user, key)).length})</Pill>)}</div>
          {users.data && (shown.length === 0 ? <EmptyState text={t('accounts.nobody')} /> : (
            <Table headings={[t('accounts.name'), t('accounts.role'), ...(showsWay ? [t('accounts.signsIn')] : []), t('accounts.lastLogin'), t('accounts.status')]}>
              {shown.map((user) => (
                <tr key={user.id} className={user.id === open ? 'bg-blue-50 dark:bg-blue-950/50' : ''}>
                  <td>
                    <button type="button" className="text-left font-medium text-blue-800 underline dark:text-blue-300" onClick={() => setOpen(user.id)}>{user.displayName}</button>
                    <span className="block text-xs opacity-80">{user.email}</span>
                  </td>
                  <td>{t(`accounts.${user.role}`)}</td>
                  {showsWay && <td>{t(user.directory ? 'security.directory' : 'accounts.ownPassword')}</td>}
                  <td>{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) : t('accounts.never')}</td>
                  <td><Badge tone={user.active ? 'ok' : 'neutral'}>{t(user.active ? 'accounts.active' : 'accounts.disabled')}</Badge></td>
                </tr>
              ))}
            </Table>
          ))}
        </Card>
        {open === 'new' && <NewAccount directoryOn={directoryOn} onClose={close} onCreated={() => { void queries.invalidateQueries({ queryKey: ['users'] }); toast('success', t('accounts.created')); close(); }} />}
        {current && <AccountPanel key={current.id} user={current} directoryOn={directoryOn} onClose={close} />}
    </Split>
  );
}

const TABS = ['people', 'sessions'] as const;

export function AccountsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<(typeof TABS)[number]>('people');
  return (
    <Page wide title={t('nav.accounts')}>
      <TabBar
        label={t('nav.accounts')} current={tab} tabs={TABS.map((key) => ({ key, label: t(`accounts.tab.${key}`) }))}
        link={(entry, className, active) => <button key={entry.key} type="button" className={className} aria-current={active ? 'page' : undefined} onClick={() => setTab(entry.key as (typeof TABS)[number])}>{entry.label}</button>}
      />
      {tab === 'people' ? <People /> : <SessionsCard />}
    </Page>
  );
}
