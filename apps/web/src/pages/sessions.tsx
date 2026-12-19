import { api, Card, Confirm, Table, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';

interface Open { id: string; email: string; name: string; createdAt: string; lastSeenAt: string; userAgent: string | null; current: boolean }

/** Who is signed in right now; one session can be closed, or all but your own. */
export function SessionsCard() {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const toast = useToast();
  const open = useQuery({ queryKey: ['sessions'], queryFn: () => api<Open[]>('GET', '/api/system/sessions') });
  const refresh = () => void queries.invalidateQueries({ queryKey: ['sessions'] });
  const close = useMutation({ mutationFn: (id: string) => api('DELETE', `/api/system/sessions/${id}`), onSuccess: () => { refresh(); toast('success', t('sessions.closed')); } });
  const closeAll = useMutation({ mutationFn: () => api<{ closed: number }>('POST', '/api/system/sessions/revoke-all'), onSuccess: (result) => { refresh(); toast('success', t('sessions.closedMany', { count: result.closed })); } });
  return (
    <Card title={t('sessions.title')}>
      <ErrorNotice error={open.error ?? close.error ?? closeAll.error} />
      <Table headings={[t('accounts.name'), t('sessions.device'), t('sessions.since'), t('sessions.lastSeen'), '']}>
        {open.data?.map((row) => (
          <tr key={row.id}>
            <td>{row.name} <small>{row.email}</small></td>
            <td>{row.userAgent ?? '—'}</td>
            <td>{new Date(row.createdAt).toLocaleString(i18n.language)}</td>
            <td>{new Date(row.lastSeenAt).toLocaleString(i18n.language)}</td>
            <td>{row.current ? t('sessions.you') : <Confirm trigger={t('sessions.close')} title={t('sessions.confirm', { name: row.name })} confirm={t('sessions.close')} cancel={t('common.cancel')} onConfirm={() => close.mutate(row.id)} />}</td>
          </tr>
        ))}
      </Table>
      <Confirm trigger={t('sessions.closeOthers')} title={t('sessions.confirmAll')} confirm={t('sessions.closeOthers')} cancel={t('common.cancel')} onConfirm={() => closeAll.mutate()} />
    </Card>
  );
}
