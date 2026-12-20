import type { UserRow } from '@platform/contracts';
import { api, Badge, Button, Card, Confirm, Field, Page, Select } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';

interface Group { id: string; name: string; system: boolean; role: string | null; directoryGroup: string | null; permissions: string[]; members: number }
interface Member { id: string; email: string; displayName: string }

const area = (permission: string) => permission.split('.')[0] ?? permission;

function Editor({ group, catalog, onDone }: { group: Group; catalog: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [picked, setPicked] = useState(new Set(group.permissions));
  const [userId, setUserId] = useState('');
  const [directoryGroup, setDirectoryGroup] = useState(group.directoryGroup ?? '');
  const members = useQuery({ queryKey: ['group-members', group.id], queryFn: () => api<Member[]>('GET', `/api/groups/${group.id}/members`) });
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<UserRow[]>('GET', '/api/users') });
  const refresh = () => { void queries.invalidateQueries({ queryKey: ['groups'] }); void queries.invalidateQueries({ queryKey: ['group-members', group.id] }); };
  const save = useMutation({ mutationFn: () => api('PATCH', `/api/groups/${group.id}`, { permissions: [...picked], directoryGroup: directoryGroup.trim() || null }), onSuccess: refresh });
  const add = useMutation({ mutationFn: () => api('POST', `/api/groups/${group.id}/members`, { userId }), onSuccess: () => { setUserId(''); refresh(); } });
  const drop = useMutation({ mutationFn: (id: string) => api('DELETE', `/api/groups/${group.id}/members/${id}`), onSuccess: refresh });
  const remove = useMutation({ mutationFn: () => api('DELETE', `/api/groups/${group.id}`), onSuccess: () => { refresh(); onDone(); } });
  const areas = [...new Set(catalog.map(area))];
  const free = (users.data ?? []).filter((user) => !(members.data ?? []).some((member) => member.id === user.id));
  return (
    <Card title={group.name}>
      <ErrorNotice error={save.error ?? add.error ?? drop.error ?? remove.error} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {areas.map((name) => (
          <fieldset key={name} className="space-y-1">
            <legend className="font-semibold">{name}</legend>
            {catalog.filter((permission) => area(permission) === name).map((permission) => (
              <label key={permission} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={picked.has(permission)} onChange={(event) => { const next = new Set(picked); if (event.target.checked) next.add(permission); else next.delete(permission); setPicked(next); }} />
                {permission}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      <Field label={t('groups.directoryGroup')} hint={t('groups.directoryHint')} value={directoryGroup} onChange={(event) => setDirectoryGroup(event.target.value)} placeholder="CN=Operations,OU=Groups,DC=example,DC=com" />
      <div className="flex gap-2">
        <Button onClick={() => save.mutate()} disabled={save.isPending}>{t('groups.save')}</Button>
        {!group.system && <Confirm trigger={t('groups.delete')} title={t('groups.confirmDelete', { name: group.name })} confirm={t('groups.delete')} cancel={t('common.cancel')} onConfirm={() => remove.mutate()} />}
        <Button variant="secondary" onClick={onDone}>{t('common.cancel')}</Button>
      </div>
      <h3 className="font-semibold">{t('groups.members')}</h3>
      <ul className="space-y-1">
        {members.data?.map((member) => (
          <li key={member.id} className="flex items-center gap-2">{member.displayName} ({member.email}) <Button variant="secondary" onClick={() => drop.mutate(member.id)}>{t('groups.remove')}</Button></li>
        ))}
      </ul>
      <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); if (userId) add.mutate(); }}>
        <Select label={t('groups.addMember')} value={userId} onChange={(event) => setUserId(event.target.value)}>
          <option value="">—</option>
          {free.map((user) => <option key={user.id} value={user.id}>{user.displayName} ({user.email})</option>)}
        </Select>
        <Button type="submit" disabled={!userId || add.isPending}>{t('groups.add')}</Button>
      </form>
    </Card>
  );
}

export function GroupsPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [open, setOpen] = useState<string | null>(null);
  const groups = useQuery({ queryKey: ['groups'], queryFn: () => api<Group[]>('GET', '/api/groups') });
  const catalog = useQuery({ queryKey: ['groups', 'catalog'], queryFn: () => api<{ permissions: string[] }>('GET', '/api/groups/catalog') });
  const create = useMutation({ mutationFn: (values: Record<string, string>) => api('POST', '/api/groups', { name: values.name, permissions: [] }), onSuccess: () => void queries.invalidateQueries({ queryKey: ['groups'] }) });
  const current = groups.data?.find((group) => group.id === open);
  return (
    <Page title={t('nav.groups')}>
      <p className="text-sm opacity-80">{t('groups.help')}</p>
      <ErrorNotice error={groups.error ?? create.error} />
      <Card>
        <table className="w-full text-left">
          <thead><tr><th scope="col">{t('groups.name')}</th><th scope="col">{t('groups.permissions')}</th><th scope="col">{t('groups.members')}</th><th scope="col" /></tr></thead>
          <tbody>
            {groups.data?.map((group) => (
              <tr key={group.id}>
                <td>{group.name} {group.system && <Badge>{t('groups.system')}</Badge>}</td>
                <td>{group.permissions.length}</td>
                <td>{group.members}</td>
                <td><Button variant="secondary" onClick={() => setOpen(group.id)}>{t('groups.edit')}</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {current && catalog.data && <Editor key={current.id} group={current} catalog={catalog.data.permissions} onDone={() => setOpen(null)} />}
      <Card title={t('groups.new')}>
        <form className="flex items-end gap-2" onSubmit={onSubmit((values, form) => create.mutate(values, { onSuccess: () => form.reset() }))}>
          <Field label={t('groups.name')} name="name" required minLength={2} maxLength={60} />
          <Button type="submit" disabled={create.isPending}>{t('groups.create')}</Button>
        </form>
      </Card>
    </Page>
  );
}
