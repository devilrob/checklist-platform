import { PASSWORD_MIN_LENGTH, ROLES, type UserRow } from '@platform/contracts';
import { api, Badge, Button, Card, Confirm, Field, Notice, Page, Select, Table } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';
import { SessionsCard } from './sessions.js';

export function AccountsPage() {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<UserRow[]>('GET', '/api/users') });
  const refresh = () => queries.invalidateQueries({ queryKey: ['users'] });
  const create = useMutation({ mutationFn: (values: Record<string, string>) => api('POST', '/api/users', values), onSuccess: refresh });
  const update = useMutation({ mutationFn: ({ id, ...changes }: { id: string; active?: boolean; role?: string }) => api('PATCH', `/api/users/${id}`, changes), onSettled: refresh });

  const clearTwoFactor = useMutation({ mutationFn: (id: string) => api('DELETE', `/api/auth/2fa/users/${id}`) });
  const reset = useMutation({
    mutationFn: ({ id, password }: Record<string, string>) => api('PATCH', `/api/users/${id}`, { password }),
    onSuccess: refresh,
  });

  return (
    <Page title={t('nav.accounts')}>
      <Card>
        <ErrorNotice error={users.error ?? update.error ?? clearTwoFactor.error} />
        <Table headings={[t('accounts.name'), t('auth.email'), t('accounts.role'), t('accounts.lastLogin'), t('accounts.status')]}>
          {users.data?.map((user) => (
            <tr key={user.id}>
              <td>{user.displayName}</td>
              <td>{user.email}</td>
              <td>
                <select
                  aria-label={`${t('accounts.role')}: ${user.displayName}`}
                  className="rounded-md border border-slate-300 bg-transparent p-1 dark:border-slate-700"
                  value={user.role}
                  onChange={(event) => update.mutate({ id: user.id, role: event.target.value })}
                >
                  {ROLES.map((role) => <option key={role} value={role}>{t(`accounts.${role}`)}</option>)}
                </select>
              </td>
              <td>{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString(i18n.language) : t('accounts.never')}</td>
              <td className="space-x-2 whitespace-nowrap">
                <Badge tone={user.active ? 'ok' : 'neutral'}>{t(user.active ? 'accounts.active' : 'accounts.disabled')}</Badge>
                <Confirm trigger={t('twoFactor.clear')} title={t('twoFactor.confirmClear', { name: user.displayName })} confirm={t('twoFactor.clear')} cancel={t('common.cancel')} onConfirm={() => clearTwoFactor.mutate(user.id)} />
                {user.active ? (
                  <Confirm
                    trigger={t('accounts.disable')}
                    title={t('accounts.confirmDisable', { name: user.displayName })}
                    confirm={t('accounts.disable')}
                    cancel={t('common.cancel')}
                    onConfirm={() => update.mutate({ id: user.id, active: false })}
                  />
                ) : (
                  <Button variant="secondary" onClick={() => update.mutate({ id: user.id, active: true })}>{t('accounts.enable')}</Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card title={t('accounts.reset')}>
        <form className="grid gap-3" onSubmit={onSubmit((values, form) => reset.mutate(values, { onSuccess: () => form.reset() }))}>
          <Select label={t('accounts.account')} name="id" required>
            {users.data?.map((user) => <option key={user.id} value={user.id}>{user.email}</option>)}
          </Select>
          <Field label={t('accounts.temporary')} hint={t('auth.hint')} name="password" type="password" required minLength={PASSWORD_MIN_LENGTH} autoComplete="new-password" />
          <div className="space-y-2">
            <ErrorNotice error={reset.error} />
            {reset.isSuccess && <Notice tone="success">{t('common.saved')}</Notice>}
            <Button type="submit" variant="secondary" disabled={reset.isPending}>{t('accounts.reset')}</Button>
          </div>
        </form>
      </Card>
      <Card title={t('accounts.add')}>
        <form
          className="grid gap-3"
          onSubmit={onSubmit((values, form) => create.mutate(values, { onSuccess: () => form.reset() }))}
        >
          <Field label={t('accounts.name')} name="displayName" required />
          <Field label={t('auth.email')} name="email" type="email" required autoComplete="off" />
          <Select label={t('accounts.role')} name="role" defaultValue="viewer">
            {ROLES.map((role) => <option key={role} value={role}>{t(`accounts.${role}`)}</option>)}
          </Select>
          <Field label={t('accounts.temporary')} hint={t('auth.hint')} name="password" type="password" required minLength={PASSWORD_MIN_LENGTH} autoComplete="new-password" />
          <div className="space-y-2">
            <ErrorNotice error={create.error} />
            <Button type="submit" disabled={create.isPending}>{t('accounts.create')}</Button>
          </div>
        </form>
      </Card>
      </div>
      <SessionsCard />
    </Page>
  );
}
