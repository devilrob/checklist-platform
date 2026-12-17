import { api, Button, Card, Field, Notice, Page, Select, Table, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChangeRow, CloudView, Membership, ReviewAnswer } from '../model.js';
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
              <td>{t(`provisioning.relations.${row.relation}`)}{row.via.length > 0 && <span className="text-sm opacity-80"> {t('provisioning.through', { groups: row.via.join(', ') })}</span>}</td>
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
  const [cloudQuery, setCloudQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [show, setShow] = useState('all');
  const [operator, setOperator] = useState({ username: '', password: '' });
  const canChange = permissions.includes('provisioning.change');
  const look = useMutation({ mutationFn: (refresh: boolean) => api<ReviewAnswer>('POST', '/api/provisioning/membership/review', { identity: identity.trim(), refresh }), onSuccess: (body) => { setAnswer(body); setPending(null); found.reset(); foundCloud.reset(); people.reset(); } });
  const people = useMutation({ mutationFn: () => api<{ items: { sam: string; upn: string; displayName: string; department: string; title: string; enabled: boolean }[]; truncated: boolean }>('GET', `/api/provisioning/membership/people?q=${encodeURIComponent(identity.trim())}`) });
  const foundCloud = useMutation({ mutationFn: () => api<CloudView>('GET', `/api/provisioning/lookup/cloud-groups?q=${encodeURIComponent(cloudQuery.trim())}`) });
  const open = (sam: string) => { setIdentity(sam); setDone(null); setAnswer(null); setPending(null); setPassword(''); setOperator({ username: '', password: '' }); people.reset(); pick.mutate(sam); };
  const pick = useMutation({ mutationFn: (sam: string) => api<ReviewAnswer>('POST', '/api/provisioning/membership/review', { identity: sam, refresh: false }), onSuccess: (body) => { setAnswer(body); setPending(null); found.reset(); foundCloud.reset(); } });
  const found = useMutation({ mutationFn: () => api<{ dn: string; cn: string; copy: boolean }[]>('GET', `/api/provisioning/lookup/groups?q=${encodeURIComponent(query.trim())}`) });
  // One id per attempt: a second click or a retry after a lost answer finds the same change.
  const [attempt, setAttempt] = useState(() => crypto.randomUUID());
  const apply = useMutation({
    mutationFn: () => api<ChangeRow>('POST', '/api/provisioning/membership/changes', {
      id: attempt, identity: pending!.identity, mode: pending!.mode, source: pending!.membership.source, action: pending!.action, resourceId: pending!.membership.resourceId,
      fingerprint: pending!.membership.fingerprint, reason, password,
      ...(pending!.mode === 'live' && pending!.membership.source === 'ad' ? { operator } : {}),
    }),
    onSuccess: (row) => {
      setDone(row); setPending(null); setReason(''); setPassword(''); setOperator({ username: '', password: '' }); setAttempt(crypto.randomUUID());
      void queries.invalidateQueries({ queryKey: ['provisioning', 'changes'] });
      look.mutate(true);
    },
  });
  const begin = (next: Omit<Pending, 'identity' | 'mode'>) => { setPending({ ...next, identity: answer!.user.sam, mode: answer!.mode }); setReason(''); setPassword(''); setOperator({ username: '', password: '' }); setAttempt(crypto.randomUUID()); apply.reset(); };
  // In live mode a directory whose switch is off offers nothing to press.
  const may = (source: 'ad' | 'graph') => canChange && answer !== null && (answer.mode !== 'live' || (source === 'ad' ? answer.writes.ad : answer.writes.cloud));
  const shows: Record<string, (row: Membership) => boolean> = {
    all: () => true, direct: (row) => row.relation === 'direct', inherited: (row) => row.relation === 'inherited',
    protected: (row) => row.blocked !== null, removable: (row) => row.removable,
  };
  const match = (row: Membership) => row.name.toLowerCase().includes(filter.trim().toLowerCase()) && (shows[show] ?? shows.all!)(row);
  const everything = [...(answer?.ad ?? []), ...(answer?.cloud ?? [])];
  const heldIds = new Set((answer?.cloud ?? []).map((entry) => entry.resourceId.toLowerCase()));
  const needsOperator = pending !== null && pending.mode === 'live' && pending.membership.source === 'ad';
  const state = (value: boolean | null) => t(value === null ? 'provisioning.unknownState' : value ? 'provisioning.enabledState' : 'provisioning.disabledState');
  const newMembership = (source: 'ad' | 'graph', resourceId: string, name: string, type: string): Membership => ({ resourceId, name, source, type, relation: 'direct', removable: true, blocked: null, via: [], fingerprint: '' });
  const heldDns = new Set((answer?.ad ?? []).map((entry) => entry.resourceId.toLowerCase()));
  return (
    <>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); setDone(null); look.mutate(false); }}>
        <Field label={t('provisioning.templateUser')} value={identity} onChange={(event) => { setIdentity(event.target.value); setPending(null); }} />
        <Button type="submit" disabled={!identity.trim() || look.isPending}>{t('provisioning.lookUp')}</Button>
        <Button type="button" variant="secondary" disabled={identity.trim().length < 2 || people.isPending} onClick={() => people.mutate()}>{t('provisioning.searchByName')}</Button>
      </form>
      <Problem error={look.error ?? people.error ?? pick.error} />
      {people.data && (
        <Card title={t('provisioning.peopleFound')}>
          {people.data.items.length === 0 && <p>{t('provisioning.none')}</p>}
          <ul className="space-y-1">
            {people.data.items.map((person) => (
              <li key={person.sam} className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" onClick={() => open(person.sam)}>{person.displayName || person.sam}</Button>
                <span className="text-sm opacity-80">{[person.upn, person.department, person.title, person.enabled ? '' : t('provisioning.disabledState')].filter(Boolean).join(' · ')}</span>
              </li>
            ))}
          </ul>
          {people.data.truncated && <p className="text-sm opacity-80">{t('provisioning.moreMatches')}</p>}
        </Card>
      )}
      {done && <Notice tone={done.status === 'applied' ? 'success' : done.status === 'simulated' ? 'info' : 'error'}>{t(`provisioning.changeStatuses.${done.status}`, { group: done.resourceName })}{done.message && ` (${t(`provisioning.changeMessages.${done.message}`, { defaultValue: done.message })})`}</Notice>}
      {answer && (
        <>
          <Notice tone={answer.mode === 'live' ? 'info' : 'success'}>{t(answer.mode === 'live' ? 'provisioning.liveBanner' : 'provisioning.simulatedBanner')}</Notice>
          <p className="flex flex-wrap items-center gap-3">
            <strong>{answer.user.displayName}</strong> <span>{answer.user.upn}</span>
            <span className="text-sm opacity-80">{t('provisioning.readAt', { when: when(answer.readAt, i18n.language) })}</span>
            <Button variant="secondary" disabled={look.isPending} onClick={() => { setDone(null); look.mutate(true); }}>{t('provisioning.readAgain')}</Button>
          </p>
          <p className="text-sm">
            {t('provisioning.accountAd')}: {state(answer.account.enabled)}
            {answer.cloud && <> · {t('provisioning.accountCloud')}: {state(answer.account.cloudEnabled)} · {answer.account.licenses === null ? t('provisioning.licensesUnknown') : t('provisioning.licenses', { count: answer.account.licenses })}</>}
          </p>
          {answer.exchange.status !== 'off' && <Notice tone={answer.exchange.status === 'ready' ? 'success' : 'info'}>{t(`provisioning.exchangeState.${answer.exchange.status}`)}</Notice>}
          {answer.mode === 'live' && canChange && (!answer.writes.ad || !answer.writes.cloud) && <Notice tone="info">{t('provisioning.writesOff', { where: [!answer.writes.ad && 'Active Directory', !answer.writes.cloud && 'Microsoft 365'].filter(Boolean).join(', ') })}</Notice>}
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t('provisioning.filter')} value={filter} onChange={(event) => setFilter(event.target.value)} />
            <Select label={t('provisioning.showOnly')} value={show} onChange={(event) => setShow(event.target.value)}>
              {Object.keys(shows).map((key) => <option key={key} value={key}>{t(`provisioning.showKinds.${key}`)}</option>)}
            </Select>
            <span className="text-sm opacity-80">{t('provisioning.summary', { total: everything.length, direct: everything.filter((row) => row.relation === 'direct').length, removable: everything.filter((row) => row.removable).length })}</span>
          </div>
          <Table_ title={t('provisioning.adGroups')} rows={answer.ad.filter(match)} canChange={may('ad')} onRemove={(membership) => begin({ membership, action: 'remove' })} />
          {answer.cloud ? <Table_ title={t('provisioning.cloudGroups')} rows={answer.cloud.filter(match)} canChange={may('graph')} onRemove={(membership) => begin({ membership, action: 'remove' })} />
            : <Notice tone="info">{t(`provisioning.cloudNotes.${answer.cloudNote}`)}</Notice>}
          <Card title={t('provisioning.sharedMailboxes')}>
            <p className="text-sm opacity-80">{t('provisioning.mailboxesReadOnly')}</p>
            {answer.mailboxes.status !== 'ok' && <Notice tone="info">{t(`provisioning.mailboxStatus.${answer.mailboxes.status}`)}</Notice>}
            {answer.mailboxes.items.length > 0 && (
              <ul className="space-y-1">
                {answer.mailboxes.items.map((box) => <li key={box.smtp}>{box.name} <span className="text-sm opacity-80">{box.smtp} · {box.rights.map((right) => t(`provisioning.mailboxRights.${right}`)).join(', ')}</span></li>)}
              </ul>
            )}
            {answer.mailboxes.items.length === 0 && answer.mailboxes.status === 'ok' && !answer.mailboxes.unread && <p>{t('provisioning.none')}</p>}
            {answer.mailboxes.unread > 0 && <Notice tone="info">{t('provisioning.mailboxUnread', { count: answer.mailboxes.unread })}</Notice>}
            {answer.mailboxes.syncedAt && <p className="text-sm opacity-80">{t('provisioning.mailboxAsOf', { when: when(answer.mailboxes.syncedAt, i18n.language) })}</p>}
          </Card>
          {may('ad') && (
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
                      : entry.copy ? <Button variant="secondary" onClick={() => begin({ action: 'add', membership: newMembership('ad', entry.dn, entry.cn, 'AdSecurityGroup') })}>{t('provisioning.add')}</Button>
                        : <span className="text-sm opacity-80">{t('provisioning.why.privileged')}</span>}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {may('graph') && answer.cloud && (
            <Card title={t('provisioning.addToCloudGroup')}>
              <div className="flex flex-wrap items-end gap-2">
                <Field label={t('provisioning.findGroup')} value={cloudQuery} onChange={(event) => setCloudQuery(event.target.value)} />
                <Button variant="secondary" disabled={cloudQuery.trim().length < 2 || foundCloud.isPending} onClick={() => foundCloud.mutate()}>{t('provisioning.search')}</Button>
              </div>
              <Problem error={foundCloud.error} />
              {foundCloud.data && foundCloud.data.status !== 'ok' && <Notice tone="info">{t('provisioning.cloudNotes.unavailable')}</Notice>}
              <ul className="space-y-1">
                {(foundCloud.data?.groups ?? []).map((entry) => (
                  <li key={entry.id} className="flex items-center gap-2">
                    <span>{entry.name}</span>
                    {heldIds.has(entry.id.toLowerCase()) ? <span className="text-sm opacity-80">{t('provisioning.alreadyIn')}</span>
                      : (entry.type === 'M365Group' || entry.type === 'CloudSecurityGroup') && !entry.why ? <Button variant="secondary" onClick={() => begin({ action: 'add', membership: newMembership('graph', entry.id, entry.name, entry.type) })}>{t('provisioning.add')}</Button>
                        : <span className="text-sm opacity-80">{t('provisioning.notAddableHere')}</span>}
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
          {needsOperator && (
            <div className="space-y-2">
              <p className="text-sm opacity-80">{t('provisioning.operatorChangeHelp')}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('provisioning.operatorUser')} autoComplete="off" value={operator.username} onChange={(event) => setOperator({ ...operator, username: event.target.value })} />
                <Field label={t('provisioning.operatorPassword')} type="password" autoComplete="off" value={operator.password} onChange={(event) => setOperator({ ...operator, password: event.target.value })} />
              </div>
            </div>
          )}
          <Problem error={apply.error} />
          <div className="flex gap-2">
            <Button disabled={reason.trim().length < 10 || !password || (needsOperator && (!operator.username.trim() || !operator.password)) || apply.isPending} onClick={() => apply.mutate()}>{t(pending.action === 'remove' ? 'provisioning.removeNow' : 'provisioning.addNow')}</Button>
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
