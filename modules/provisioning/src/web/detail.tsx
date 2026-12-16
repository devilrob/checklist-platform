import { api, Button, Card, Notice, Page, Table } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MESSAGE_CODES, type RequestDetail } from '../model.js';
import { Badge, Problem, when } from './common.js';

type Detail = RequestDetail & { passwordAvailable: boolean };

export function DetailPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const queries = useQueryClient();
  const [password, setPassword] = useState<string | null>(null);
  const detail = useQuery({
    queryKey: ['provisioning', 'detail', id],
    queryFn: () => api<Detail>('GET', `/api/provisioning/requests/${id}`),
    refetchInterval: (query) => (query.state.data && (query.state.data.status === 'creating' || query.state.data.open > 0) ? 5_000 : false),
  });
  const refresh = () => void queries.invalidateQueries({ queryKey: ['provisioning'] });
  const reveal = useMutation({ mutationFn: () => api<{ password: string }>('POST', `/api/provisioning/requests/${id}/password`), onSuccess: (body) => { setPassword(body.password); refresh(); } });
  const act = useMutation({ mutationFn: (input: { task: string; what: 'retry' | 'cancel' }) => api('POST', `/api/provisioning/tasks/${input.task}/${input.what}`), onSuccess: refresh });
  const row = detail.data;
  const canCreate = permissions.includes('provisioning.create');
  return (
    <Page title={row ? row.displayName : t('provisioning.title')}>
      <Problem error={detail.error ?? reveal.error ?? act.error} />
      {row && (
        <>
          <p><Badge state={row.status} label={t(`provisioning.statuses.${row.status}`)} />{' '}{row.simulated ? t('provisioning.simulatedTag') : t('provisioning.realTag')}</p>
          {row.simulated && <Notice tone="success">{t('provisioning.simulatedResult')}</Notice>}
          {row.status === 'creating' && <Notice tone="info">{t('provisioning.creatingNow')}</Notice>}
          {row.message && <Notice tone={row.status === 'failed' ? 'error' : 'info'}>{(MESSAGE_CODES as readonly string[]).includes(row.message) ? t(`provisioning.messages.${row.message}`) : row.message}</Notice>}
          <Card title={t('provisioning.account')}>
            <dl className="grid gap-1 sm:grid-cols-2">
              <dt>{t('provisioning.username')}</dt><dd>{row.sam}</dd>
              <dt>{t('provisioning.address')}</dt><dd>{row.upn}</dd>
              <dt>{t('provisioning.ou')}</dt><dd>{row.plan.targetOu || '—'}</dd>
              <dt>{t('provisioning.by')}</dt><dd>{row.actor} · {when(row.at, i18n.language)}</dd>
              {row.templateSam && (<><dt>{t('provisioning.copiedFrom')}</dt><dd>{row.templateSam}</dd></>)}
            </dl>
            {row.imported && <p className="text-sm opacity-80">{t('provisioning.importedNote')}</p>}
          </Card>
          {canCreate && row.passwordAvailable && !password && (
            <Card title={t('provisioning.password')}>
              <p>{t('provisioning.passwordHelp')}</p>
              <Button disabled={reveal.isPending} onClick={() => reveal.mutate()}>{t('provisioning.showPassword')}</Button>
            </Card>
          )}
          {password && (
            <Card title={t('provisioning.password')}>
              <code className="select-all text-lg">{password}</code>
              <p className="text-sm">{t('provisioning.passwordOnce')}</p>
            </Card>
          )}
          <Card title={t('provisioning.adGroups')}>
            {row.plan.adGroups.length === 0 && <p>{t('provisioning.none')}</p>}
            <ul className="list-disc pl-5">
              {row.plan.adGroups.map((dn) => {
                const failure = row.groups.errors.find((entry) => entry.group === dn);
                const done = row.groups.applied.includes(dn);
                return <li key={dn}>{dn} — {failure ? <span>{t('provisioning.notAdded')}: {failure.error}</span> : done ? t('provisioning.added') : row.status === 'creating' ? t('provisioning.waiting') : '—'}</li>;
              })}
            </ul>
          </Card>
          {row.tasks.length > 0 && (
            <Card title={t('provisioning.cloudGroups')}>
              <Table headings={[t('provisioning.group'), t('provisioning.status'), t('provisioning.tries'), t('provisioning.note'), '']}>
                {row.tasks.map((task) => (
                  <tr key={task.id}>
                    <td>{task.name}{task.right && ` (${t(`provisioning.mailboxRights.${task.right}`)})`}</td>
                    <td><Badge state={task.status} label={t(`provisioning.taskStatuses.${task.status}`)} /></td>
                    <td>{task.attempts}</td>
                    <td>{task.error ?? '—'}</td>
                    <td className="space-x-2">
                      {canCreate && task.status === 'failed' && <Button variant="secondary" onClick={() => act.mutate({ task: task.id, what: 'retry' })}>{t('provisioning.retry')}</Button>}
                      {canCreate && (task.status === 'failed' || task.status === 'waiting') && <Button variant="secondary" onClick={() => act.mutate({ task: task.id, what: 'cancel' })}>{t('provisioning.cancel')}</Button>}
                    </td>
                  </tr>
                ))}
              </Table>
            </Card>
          )}
        </>
      )}
    </Page>
  );
}
