import { api, Badge, Card, Confirm, Table, useToast } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';

interface Open { id: string; email: string; name: string; createdAt: string; lastSeenAt: string; userAgent: string | null; current: boolean }

const BROWSERS: [RegExp, string][] = [[/Edg\//, 'Edge'], [/OPR\//, 'Opera'], [/Firefox\//, 'Firefox'], [/Chrome\//, 'Chrome'], [/Safari\//, 'Safari']];
const SYSTEMS: [RegExp, string][] = [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Macintosh/, 'Mac'], [/Linux/, 'Linux']];

/** What a browser says of itself, as a person would: "Edge, Windows". */
export function deviceName(agent: string | null): string | null {
  const parts = [BROWSERS, SYSTEMS].map((list) => list.find(([sign]) => sign.test(agent ?? ''))?.[1]).filter(Boolean);
  return parts.length ? parts.join(', ') : null;
}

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
            <td><span className="font-medium">{row.name}</span><span className="block text-xs opacity-80">{row.email}</span></td>
            <td title={row.userAgent ?? undefined}>{deviceName(row.userAgent) ?? t('sessions.unknown')}</td>
            <td>{new Date(row.createdAt).toLocaleString(i18n.language)}</td>
            <td>{new Date(row.lastSeenAt).toLocaleString(i18n.language)}</td>
            <td>{row.current ? <Badge tone="ok">{t('sessions.you')}</Badge> : <Confirm trigger={t('sessions.close')} title={t('sessions.confirm', { name: row.name })} confirm={t('sessions.close')} cancel={t('common.cancel')} onConfirm={() => close.mutate(row.id)} />}</td>
          </tr>
        ))}
      </Table>
      <p className="text-sm opacity-80">{t('sessions.help')}</p>
      <Confirm trigger={t('sessions.closeOthers')} title={t('sessions.confirmAll')} confirm={t('sessions.closeOthers')} cancel={t('common.cancel')} onConfirm={() => closeAll.mutate()} />
    </Card>
  );
}
