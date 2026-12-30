import type { UserRow } from '@platform/contracts';
import { api, Badge, Button, Card, Confirm, Field, Page, Select, SidePanel, Table, useToast, Split } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';

interface Group { id: string; name: string; system: boolean; role: string | null; directoryGroups: string[]; permissions: string[]; members: number }
interface Member { id: string; email: string; displayName: string }

/** The part of the application a permission is about; what belongs to no module is about the application itself. */
const CORE = ['users', 'groups', 'settings', 'audit', 'system'];
const areaOf = (permission: string) => { const [area = ''] = permission.split('.'); return CORE.includes(area) ? 'core' : area; };

function useGroupNames() {
  const { t } = useTranslation();
  return {
    group: (group: Group) => (group.system && group.role ? t(`groups.builtIn.${group.role}`) : group.name),
    area: (area: string) => t(`groups.area.${area}`, { defaultValue: area }),
    can: (permission: string) => t(`groups.can.${permission.replaceAll('.', '_')}`, { defaultValue: permission }),
  };
}

function Permissions({ group, catalog, onSaved }: { group: Group; catalog: string[]; onSaved: () => void }) {
  const { t } = useTranslation();
  const names = useGroupNames();
  const [picked, setPicked] = useState(new Set(group.permissions));
  const save = useMutation({ mutationFn: () => api('PATCH', `/api/groups/${group.id}`, { permissions: [...picked] }), onSuccess: onSaved });
  const set = (permissions: string[], on: boolean) => { const next = new Set(picked); for (const permission of permissions) if (on) next.add(permission); else next.delete(permission); setPicked(next); };
  const changed = picked.size !== group.permissions.length || group.permissions.some((permission) => !picked.has(permission));
  return (
    <section aria-label={t('groups.permissions')} className="space-y-3">
      <h3 className="font-semibold">{t('groups.permissions')}</h3>
      {[...new Set(catalog.map(areaOf))].sort((one, other) => names.area(one).localeCompare(names.area(other))).map((area) => {
        const own = catalog.filter((permission) => areaOf(permission) === area);
        const all = own.every((permission) => picked.has(permission));
        return (
          <fieldset key={area} className="space-y-1.5 rounded-md border border-slate-200 p-3 dark:border-slate-800">
            <legend className="px-1 text-sm font-semibold">{names.area(area)}</legend>
            {own.map((permission) => (
              <label key={permission} className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={picked.has(permission)} onChange={(event) => set([permission], event.target.checked)} />{names.can(permission)}
              </label>
            ))}
            {own.length > 1 && <button type="button" className="text-sm text-blue-800 underline dark:text-blue-300" onClick={() => set(own, !all)}>{t(all ? 'groups.none' : 'groups.all')}<span className="sr-only">: {names.area(area)}</span></button>}
          </fieldset>
        );
      })}
      <ErrorNotice error={save.error} />
      <div className="sticky bottom-0 -mx-5 border-t border-slate-200 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900"><Button disabled={!changed} busy={save.isPending} onClick={() => save.mutate()}>{t('groups.save')}</Button></div>
    </section>
  );
}

function Members({ group, onChanged }: { group: Group; onChanged: () => void }) {
  const { t } = useTranslation();
  const [userId, setUserId] = useState('');
  const members = useQuery({ queryKey: ['group-members', group.id], queryFn: () => api<Member[]>('GET', `/api/groups/${group.id}/members`) });
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<UserRow[]>('GET', '/api/users') });
  const add = useMutation({ mutationFn: () => api('POST', `/api/groups/${group.id}/members`, { userId }), onSuccess: () => { setUserId(''); onChanged(); } });
  const drop = useMutation({ mutationFn: (id: string) => api('DELETE', `/api/groups/${group.id}/members/${id}`), onSuccess: onChanged });
  const free = (users.data ?? []).filter((user) => !(members.data ?? []).some((member) => member.id === user.id));
  return (
    <section aria-label={t('groups.members')} className="space-y-3">
      <h3 className="font-semibold">{t('groups.members')} ({members.data?.length ?? group.members})</h3>
      <ErrorNotice error={members.error ?? add.error ?? drop.error} />
      <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
        {members.data?.map((member) => (
          <li key={member.id} className="flex items-center gap-2 py-2">
            <span className="min-w-0 flex-1"><span className="block font-medium">{member.displayName}</span><span className="block truncate text-xs opacity-80">{member.email}</span></span>
            <Button variant="secondary" aria-label={`${t('groups.remove')}: ${member.displayName}`} onClick={() => drop.mutate(member.id)}>{t('groups.remove')}</Button>
          </li>
        ))}
      </ul>
      {free.length > 0 && (
        <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); if (userId) add.mutate(); }}>
          <div className="min-w-0 flex-1">
            <Select label={t('groups.addMember')} value={userId} onChange={(event) => setUserId(event.target.value)}>
              <option value="">{t('groups.choose')}</option>
              {free.map((user) => <option key={user.id} value={user.id}>{user.displayName} ({user.email})</option>)}
            </Select>
          </div>
          <Button type="submit" variant="secondary" disabled={!userId} busy={add.isPending}>{t('groups.add')}</Button>
        </form>
      )}
      {group.directoryGroups.length > 0 && <p className="text-sm break-words opacity-80">{t('groups.fromDirectory', { groups: group.directoryGroups.join('; ') })}</p>}
    </section>
  );
}

export function GroupsPage() {
  const { t } = useTranslation();
  const names = useGroupNames();
  const queries = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState<string | null>(null);
  const groups = useQuery({ queryKey: ['groups'], queryFn: () => api<Group[]>('GET', '/api/groups') });
  const catalog = useQuery({ queryKey: ['groups', 'catalog'], queryFn: () => api<{ permissions: string[] }>('GET', '/api/groups/catalog') });
  const refresh = () => { void queries.invalidateQueries({ queryKey: ['groups'] }); void queries.invalidateQueries({ queryKey: ['group-members'] }); void queries.invalidateQueries({ queryKey: ['me'] }); };
  const saved = () => { refresh(); toast('success', t('common.saved')); };
  const create = useMutation({ mutationFn: (values: Record<string, string>) => api<{ id: string }>('POST', '/api/groups', { name: values.name, permissions: [] }), onSuccess: ({ id }) => { refresh(); setOpen(id); } });
  const remove = useMutation({ mutationFn: (id: string) => api('DELETE', `/api/groups/${id}`), onSuccess: () => { setOpen(null); saved(); } });
  const current = groups.data?.find((group) => group.id === open);
  const close = () => setOpen(null);
  return (
    <Page wide title={t('nav.groups')} actions={<Button onClick={() => { create.reset(); setOpen('new'); }}>{t('groups.new')}</Button>}>
      <p className="max-w-4xl text-sm opacity-80">{t('groups.help')}</p>
      <ErrorNotice error={groups.error ?? catalog.error} />
      <Split name="core.groups" open={Boolean(current || open === 'new')}>
        <Card>
          <Table headings={[t('groups.name'), t('groups.reaches'), t('groups.members')]}>
            {groups.data?.map((group) => (
              <tr key={group.id} className={group.id === open ? 'bg-blue-50 dark:bg-blue-950/50' : ''}>
                <td><button type="button" className="text-left font-medium text-blue-800 underline dark:text-blue-300" onClick={() => setOpen(group.id)}>{names.group(group)}</button> {group.system && <Badge>{t('groups.system')}</Badge>}</td>
                <td>{group.permissions.length === 0 ? t('groups.nothing') : group.permissions.length === catalog.data?.permissions.length ? t('groups.everything') : [...new Set(group.permissions.map(areaOf))].map(names.area).sort().join(', ')}</td>
                <td>{group.members}</td>
              </tr>
            ))}
          </Table>
        </Card>
        {open === 'new' && (
          <SidePanel label={t('groups.new')} icon="users" title={t('groups.new')} close={t('common.close')} onClose={close}>
            <form className="space-y-4" onSubmit={onSubmit((values) => create.mutate(values))}>
              <Field label={t('groups.name')} hint={t('groups.newHint')} name="name" required minLength={2} maxLength={60} />
              <ErrorNotice error={create.error} />
              <Button type="submit" busy={create.isPending}>{t('groups.create')}</Button>
            </form>
          </SidePanel>
        )}
        {current && catalog.data && (
          <SidePanel key={current.id} label={t('groups.group')} icon="users" title={names.group(current)} close={t('common.close')} onClose={close}>
            <Members group={current} onChanged={refresh} />
            <Permissions group={current} catalog={catalog.data.permissions} onSaved={saved} />
            <ErrorNotice error={remove.error} />
            {!current.system && <Confirm trigger={t('groups.delete')} title={t('groups.confirmDelete', { name: current.name })} confirm={t('groups.delete')} cancel={t('common.cancel')} onConfirm={() => remove.mutate(current.id)} />}
          </SidePanel>
        )}
      </Split>
    </Page>
  );
}
