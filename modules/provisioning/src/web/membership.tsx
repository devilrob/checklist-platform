import { api, Button, Card, Field, Notice, Page, Table, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChangeRow, Membership, ReviewAnswer } from '../model.js';
import { Badge, Problem, Tabs, when } from './common.js';

interface Pending { membership: Membership; action: 'add' | 'remove'; identity: string; mode: 'simulated' | 'live' }

function Table_({ title, rows, canChange, onRemove }: { title: string; rows: Membership[]; canChange: boolean; onRemove: (membership: Membership) => void }) {
  const { t } = useTranslation();
  return (
    <Card title={title}>
      {rows.length === 0 && <p>{t('provisioning.none')}</p>}
      {rows.length > 0 && (
        <Table headings={[t('provisioning.group'), t('provisioning.how'), t('provisioning.kind'), t('provisioning.canRemove'), '']}>
          {rows.map((row) => (
            <tr key={row.resourceId}>
              <td>{row.name}</td>
              <td>{t(`provisioning.relations.${row.relation}`)}</td>
              <td>{t(`provisioning.groupTypes.${row.type}`, { defaultValue: row.type })}</td>
              <td>{row.removable ? t('provisioning.yes') : t(`provisioning.blocked.${row.blocked}`)}</td>
              <td>{canChange && row.removable && <Button variant="secondary" onClick={() => onRemove(row)}>{t('provisioning.removeFrom')}</Button>}</td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

function Review({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const [identity, setIdentity] = useState('');
  const [answer, setAnswer] = useState<ReviewAnswer | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [done, setDone] = useState<ChangeRow | null>(null);
  const [query, setQuery] = useState('');
  const canChange = permissions.includes('provisioning.change');
  const look = useMutation({ mutationFn: (refresh: boolean) => api<ReviewAnswer>('POST', '/api/provisioning/membership/review', { identity: identity.trim(), refresh }), onSuccess: (body) => { setAnswer(body); setPending(null); found.reset(); } });
  const found = useMutation({ mutationFn: () => api<{ dn: string; cn: string; copy: boolean }[]>('GET', `/api/provisioning/lookup/groups?q=${encodeURIComponent(query.trim())}`) });
  // One id per attempt: a second click or a retry after a lost answer finds the same change.
  const [attempt, setAttempt] = useState(() => crypto.randomUUID());
  const apply = useMutation({
    mutationFn: () => api<ChangeRow>('POST', '/api/provisioning/membership/changes', {
      id: attempt, identity: pending!.identity, mode: pending!.mode, source: pending!.membership.source, action: pending!.action, resourceId: pending!.membership.resourceId,
      fingerprint: pending!.membership.fingerprint, reason, password,
    }),
    onSuccess: (row) => {
      setDone(row); setPending(null); setReason(''); setPassword(''); setAttempt(crypto.randomUUID());
      void queries.invalidateQueries({ queryKey: ['provisioning', 'changes'] });
      look.mutate(true);
    },
  });
  const begin = (next: Omit<Pending, 'identity' | 'mode'>) => { setPending({ ...next, identity: answer!.user.sam, mode: answer!.mode }); setReason(''); setPassword(''); setAttempt(crypto.randomUUID()); apply.reset(); };
  const heldDns = new Set((answer?.ad ?? []).map((entry) => entry.resourceId.toLowerCase()));
  return (
    <>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); setDone(null); look.mutate(false); }}>
        <Field label={t('provisioning.templateUser')} value={identity} onChange={(event) => { setIdentity(event.target.value); setPending(null); }} />
        <Button type="submit" disabled={!identity.trim() || look.isPending}>{t('provisioning.lookUp')}</Button>
      </form>
      <Problem error={look.error} />
      {done && <Notice tone={done.status === 'applied' ? 'success' : done.status === 'simulated' ? 'info' : 'error'}>{t(`provisioning.changeStatuses.${done.status}`, { group: done.resourceName })}{done.message && ` (${t(`provisioning.changeMessages.${done.message}`, { defaultValue: done.message })})`}</Notice>}
      {answer && (
        <>
          <Notice tone={answer.mode === 'live' ? 'info' : 'success'}>{t(answer.mode === 'live' ? 'provisioning.liveBanner' : 'provisioning.simulatedBanner')}</Notice>
          <p className="flex flex-wrap items-center gap-3">
            <strong>{answer.user.displayName}</strong> <span>{answer.user.upn}</span>
            <span className="text-sm opacity-80">{t('provisioning.readAt', { when: when(answer.readAt, i18n.language) })}</span>
            <Button variant="secondary" disabled={look.isPending} onClick={() => { setDone(null); look.mutate(true); }}>{t('provisioning.readAgain')}</Button>
          </p>
          <Table_ title={t('provisioning.adGroups')} rows={answer.ad} canChange={canChange} onRemove={(membership) => begin({ membership, action: 'remove' })} />
          {answer.cloud ? <Table_ title={t('provisioning.cloudGroups')} rows={answer.cloud} canChange={canChange} onRemove={(membership) => begin({ membership, action: 'remove' })} />
            : <Notice tone="info">{t(`provisioning.cloudNotes.${answer.cloudNote}`)}</Notice>}
          {canChange && (
            <Card title={t('provisioning.addToGroup')}>
              <div className="flex flex-wrap items-end gap-2">
                <Field label={t('provisioning.findGroup')} value={query} onChange={(event) => setQuery(event.target.value)} />
                <Button variant="secondary" disabled={query.trim().length < 2 || found.isPending} onClick={() => found.mutate()}>{t('provisioning.search')}</Button>
              </div>
              <Problem error={found.error} />
              <ul className="space-y-1">
                {(found.data ?? []).map((entry) => (
                  <li key={entry.dn} className="flex items-center gap-2">
                    <span>{entry.cn}</span>
                    {heldDns.has(entry.dn.toLowerCase()) ? <span className="text-sm opacity-80">{t('provisioning.alreadyIn')}</span>
                      : entry.copy ? <Button variant="secondary" onClick={() => begin({ action: 'add', membership: { resourceId: entry.dn, name: entry.cn, source: 'ad', type: 'AdSecurityGroup', relation: 'direct', removable: true, blocked: null, fingerprint: '' } })}>{t('provisioning.add')}</Button>
                        : <span className="text-sm opacity-80">{t('provisioning.why.privileged')}</span>}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
      {pending && (
        <Card title={t(pending.action === 'remove' ? 'provisioning.confirmRemove' : 'provisioning.confirmAdd', { group: pending.membership.name, user: answer?.user.displayName })}>
          <p>{t(answer?.mode === 'live' ? 'provisioning.changeReal' : 'provisioning.changeSimulated')}</p>
          <TextArea label={t('provisioning.reason')} rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
          <Field label={t('provisioning.yourPassword')} hint={t('provisioning.yourPasswordHint')} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          <Problem error={apply.error} />
          <div className="flex gap-2">
            <Button disabled={reason.trim().length < 10 || !password || apply.isPending} onClick={() => apply.mutate()}>{t(pending.action === 'remove' ? 'provisioning.removeNow' : 'provisioning.addNow')}</Button>
            <Button variant="secondary" onClick={() => setPending(null)}>{t('provisioning.cancel')}</Button>
          </div>
        </Card>
      )}
    </>
  );
}

function History() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const list = useQuery({ queryKey: ['provisioning', 'changes', page], queryFn: () => api<{ items: ChangeRow[]; total: number; pageSize: number }>('GET', `/api/provisioning/membership/changes?page=${page}`) });
  const last = Math.max(1, Math.ceil((list.data?.total ?? 0) / (list.data?.pageSize ?? 1)));
  return (
    <Card title={t('provisioning.changeHistory')}>
      <Problem error={list.error} />
      {list.data && list.data.items.length === 0 && <p>{t('provisioning.noChanges')}</p>}
      {list.data && list.data.items.length > 0 && (
        <>
          <Table headings={[t('provisioning.date'), t('provisioning.user'), t('provisioning.group'), t('provisioning.action'), t('provisioning.status'), t('provisioning.by'), t('provisioning.reason')]}>
            {list.data.items.map((row) => (
              <tr key={row.id}>
                <td>{when(row.at, i18n.language)}</td><td>{row.identity}</td><td>{row.resourceName}</td><td>{t(`provisioning.actions.${row.action}`)}</td>
                <td><Badge state={row.status === 'applied' ? 'created' : row.status === 'failed' ? 'failed' : 'partial'} label={t(`provisioning.changeLabels.${row.status}`)} /></td>
                <td>{row.actor}</td><td>{row.reason}</td>
              </tr>
            ))}
          </Table>
          <div className="flex items-center gap-3">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('provisioning.previous')}</Button>
            <span className="text-sm">{page} / {last}</span>
            <Button variant="secondary" disabled={page >= last} onClick={() => setPage(page + 1)}>{t('provisioning.next')}</Button>
          </div>
        </>
      )}
    </Card>
  );
}

export function MembershipPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  return (
    <Page title={t('provisioning.title')}>
      <Tabs permissions={permissions} current="/provisioning/membership" />
      <Review permissions={permissions} />
      <History />
    </Page>
  );
}
