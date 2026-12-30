import { api, Button, Card, Field, Notice, Page, SidePanel, Table, Split } from '@platform/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChangeRow, Membership, ReviewAnswer } from '../model.js';
import { type Account, Badge, GroupSearch, isAccount, isReasoned, type Me, ModeBanner, type Offer, OperatorFields, type Person, PersonSearch, Problem, type Reasoned, ReasonFields, Tabs, useWhen } from './common.js';

interface Pending { membership: Membership; action: 'add' | 'remove' }

/** One change, beside the list it is about: what it does, why, and who confirms it. The answer stays here until it is closed. */
function ChangePanel({ pending, answer, onDone, onClose }: { pending: Pending; answer: ReviewAnswer; onDone: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const { membership, action } = pending;
  // One id per attempt: a second click or a retry after a lost answer finds the same change.
  const [id] = useState(() => crypto.randomUUID());
  const [reasoned, setReasoned] = useState<Reasoned>({ reason: '', password: '' });
  const [operator, setOperator] = useState<Account>({ username: '', password: '' });
  const needsOperator = answer.mode === 'live' && membership.source === 'ad';
  const apply = useMutation({
    mutationFn: () => api<ChangeRow>('POST', '/api/provisioning/membership/changes', {
      id, identity: answer.user.sam, mode: answer.mode, source: membership.source, action, resourceId: membership.resourceId, fingerprint: membership.fingerprint, ...reasoned, ...(needsOperator && { operator }),
    }),
    onSuccess: () => { setReasoned({ reason: '', password: '' }); setOperator({ username: '', password: '' }); void queries.invalidateQueries({ queryKey: ['provisioning', 'changes'] }); onDone(); },
  });
  const title = t(action === 'remove' ? 'provisioning.confirmRemove' : 'provisioning.confirmAdd', { group: membership.name, user: answer.user.displayName });
  const done = apply.data;
  return (
    <SidePanel label={title} icon="users" title={title} subtitle={t(`provisioning.places.${membership.source}`)} close={t('provisioning.close')} onClose={onClose}>
      {done ? (
        <Notice tone={done.status === 'applied' ? 'success' : done.status === 'simulated' ? 'info' : 'error'}>{t(`provisioning.changeStatuses.${done.status}`, { group: done.resourceName })}{done.message && ` (${t(`provisioning.changeMessages.${done.message}`, { defaultValue: done.message })})`}</Notice>
      ) : (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); apply.mutate(); }}>
          <Notice tone={answer.mode === 'live' ? 'info' : 'success'}>{t(answer.mode === 'live' ? 'provisioning.changeReal' : 'provisioning.changeSimulated')}</Notice>
          <ReasonFields value={reasoned} onChange={setReasoned} />
          {needsOperator && <OperatorFields help={t('provisioning.operatorChangeHelp')} value={operator} onChange={setOperator} />}
          <Problem error={apply.error} />
          <Button type="submit" busy={apply.isPending} disabled={!isReasoned(reasoned) || (needsOperator && !isAccount(operator))}>{t(action === 'remove' ? 'provisioning.removeNow' : 'provisioning.addNow')}</Button>
        </form>
      )}
    </SidePanel>
  );
}

function Rows({ rows, may, onRemove }: { rows: Membership[]; may: (source: Membership['source']) => boolean; onRemove: (membership: Membership) => void }) {
  const { t } = useTranslation();
  const some = rows.some((row) => row.removable && may(row.source));
  return (
    <Table headings={[t('provisioning.group'), t('provisioning.where'), t('provisioning.how'), ...(some ? [t('provisioning.whatToDo')] : [])]}>
      {rows.map((row) => (
        <tr key={`${row.source}${row.resourceId}`}>
          <td className="break-words"><span><span className="block font-medium">{row.name}</span><span className="block text-xs opacity-80">{t(`provisioning.groupTypes.${row.type}`, { defaultValue: row.type })}</span></span></td>
          <td>{t(`provisioning.places.${row.source}`)}</td>
          <td><span>{row.blocked ? t(`provisioning.blocked.${row.blocked}`) : t(`provisioning.relations.${row.relation}`)}{row.via.length > 0 && <span className="block text-sm opacity-80">{t('provisioning.through', { groups: row.via.join(', ') })}</span>}</span></td>
          {some && <td>{row.removable && may(row.source) && <Button variant="secondary" aria-label={`${t('provisioning.removeFrom')}: ${row.name}`} onClick={() => onRemove(row)}>{t('provisioning.removeFrom')}</Button>}</td>}
        </tr>
      ))}
    </Table>
  );
}

function PersonGroups({ answer, permissions, reading, onRead, onOther }: { answer: ReviewAnswer; permissions: string[]; reading: boolean; onRead: () => void; onOther: () => void }) {
  const { t } = useTranslation();
  const when = useWhen();
  const [filter, setFilter] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const begin = (next: Pending) => { opener.current = document.activeElement as HTMLElement | null; setPending(next); };
  const close = () => { setPending(null); opener.current?.focus(); };
  const canChange = permissions.includes('provisioning.change');
  // With real changes on, a directory whose switch is off offers nothing to press.
  const may = (source: Membership['source']) => canChange && (answer.mode !== 'live' || (source === 'ad' ? answer.writes.ad : answer.writes.cloud));
  const all = [...answer.ad, ...(answer.cloud ?? [])];
  const shown = all.filter((row) => row.name.toLowerCase().includes(filter.trim().toLowerCase()));
  const open = shown.filter((row) => row.removable);
  const fixed = shown.filter((row) => !row.removable);
  const held = new Set(all.map((entry) => entry.resourceId.toLowerCase()));
  const state = (value: boolean | null) => t(value === null ? 'provisioning.unknownState' : value ? 'provisioning.enabledState' : 'provisioning.disabledState');
  const give = (source: Membership['source'], resourceId: string, name: string, type: string, why?: string): Offer => ({
    ...(held.has(resourceId.toLowerCase()) ? { why: t('provisioning.alreadyIn') } : why && { why }),
    onAdd: () => begin({ action: 'add', membership: { resourceId, name, source, type, relation: 'direct', removable: true, blocked: null, via: [], fingerprint: '' } }),
  });
  const off = [!answer.writes.ad && 'Active Directory', !answer.writes.cloud && 'Microsoft 365'].filter(Boolean).join(', ');
  const { mailboxes, account } = answer;
  return (
    <Split name="provisioning.membership" open={Boolean(pending)}>
      <div className="min-w-0 space-y-4">
        <ModeBanner mode={answer.mode} />
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold break-words">{answer.user.displayName}</h2>
              <p className="text-sm break-words opacity-80">{answer.user.sam} · {answer.user.upn}</p>
            </div>
            <span className="flex flex-wrap gap-2">
              <Button variant="secondary" busy={reading} onClick={onRead}>{t('provisioning.readAgain')}</Button>
              <Button variant="secondary" onClick={onOther}>{t('provisioning.anotherPerson')}</Button>
            </span>
          </div>
          <p className="flex flex-wrap gap-2 text-sm">
            <Badge state={account.enabled === false ? 'failed' : 'none'} label={`Active Directory: ${state(account.enabled)}`} />
            {answer.cloud && <Badge state={account.cloudEnabled === false ? 'failed' : 'none'} label={`Microsoft 365: ${state(account.cloudEnabled)}`} />}
            {answer.cloud && <Badge state={account.licenses === 0 ? 'waiting' : 'none'} label={account.licenses === null ? t('provisioning.licensesUnknown') : t('provisioning.licenses', { count: account.licenses })} />}
          </p>
          <p className="text-sm opacity-80">{t('provisioning.readAt', { when: when(answer.readAt) })}</p>
          {answer.cloudNote && <Notice tone="info">{t(`provisioning.cloudNotes.${answer.cloudNote}`)}</Notice>}
          {answer.exchange.status !== 'off' && answer.exchange.status !== 'ready' && <Notice tone="info">{t(`provisioning.exchangeState.${answer.exchange.status}`)}</Notice>}
          {answer.mode === 'live' && canChange && off && <Notice tone="info">{t('provisioning.writesOff', { where: off })}</Notice>}
        </Card>
        {(may('ad') || (may('graph') && answer.cloud)) && (
          <Card title={t('provisioning.addToGroup')}>
            <GroupSearch
              label={t('provisioning.findGroup')}
              {...(may('ad') && { ad: (group) => give('ad', group.dn, group.cn, 'AdSecurityGroup', group.copy ? undefined : t('provisioning.why.privileged')) })}
              {...(may('graph') && answer.cloud && { cloud: (group) => give('graph', group.id, group.name, group.type, (group.type === 'M365Group' || group.type === 'CloudSecurityGroup') && !group.why ? undefined : t('provisioning.notAddableHere')) })}
            />
          </Card>
        )}
        <Card title={t('provisioning.theirGroups', { count: all.length })}>
          <Field label={t('provisioning.filter')} type="search" value={filter} onChange={(event) => setFilter(event.target.value)} />
          <h3 className="font-semibold">{t('provisioning.changeable', { count: open.length })}</h3>
          {open.length > 0 ? <Rows rows={open} may={may} onRemove={(membership) => begin({ membership, action: 'remove' })} /> : <p className="text-sm">{t('provisioning.none')}</p>}
          {fixed.length > 0 && (
            <details open={filter.trim() !== '' && open.length === 0}>
              <summary className="cursor-pointer font-semibold">{t('provisioning.unchangeable', { count: fixed.length })}</summary>
              <div className="pt-2"><Rows rows={fixed} may={() => false} onRemove={() => undefined} /></div>
            </details>
          )}
        </Card>
        {mailboxes.status !== 'off' && (
          <Card title={t('provisioning.sharedMailboxes')}>
            <p className="text-sm opacity-80">{t('provisioning.mailboxesReadOnly')} {mailboxes.syncedAt && t('provisioning.mailboxAsOf', { when: when(mailboxes.syncedAt) })}</p>
            {mailboxes.status !== 'ok' && <Notice tone="info">{t(`provisioning.mailboxStatus.${mailboxes.status}`)}</Notice>}
            {mailboxes.unread > 0 && <Notice tone="info">{t('provisioning.mailboxUnread', { count: mailboxes.unread })}</Notice>}
            {/* Only a complete read proves that there are none. */}
            {mailboxes.items.length === 0 && mailboxes.status === 'ok' && !mailboxes.unread && <p className="text-sm">{t('provisioning.none')}</p>}
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {mailboxes.items.map((box) => <li key={box.smtp} className="py-2 break-words">{box.name} <span className="block text-sm opacity-80">{box.smtp} · {box.rights.map((right) => t(`provisioning.mailboxRights.${right}`)).join(', ')}</span></li>)}
            </ul>
          </Card>
        )}
      </div>
      {pending && <ChangePanel key={`${pending.action}${pending.membership.source}${pending.membership.resourceId}`} pending={pending} answer={answer} onDone={onRead} onClose={close} />}
    </Split>
  );
}

export function MembershipPage({ me }: { me: Me }) {
  const { t } = useTranslation();
  const [person, setPerson] = useState<Person | null>(null);
  const look = useMutation({ mutationFn: ({ sam, refresh }: { sam: string; refresh: boolean }) => api<ReviewAnswer>('POST', '/api/provisioning/membership/review', { identity: sam, refresh }) });
  const [answer, setAnswer] = useState<ReviewAnswer | null>(null);
  const read = (sam: string, refresh: boolean) => look.mutate({ sam, refresh }, { onSuccess: setAnswer });
  return (
    <Page wide title={t('provisioning.title')}>
      <Tabs permissions={me.permissions} current="/provisioning/membership" />
      {!person && (
        <Card title={t('provisioning.whoseGroups')}>
          <PersonSearch path="/api/provisioning/membership/people" label={t('provisioning.findPerson')} onPick={(picked) => { setPerson(picked); setAnswer(null); read(picked.sam, false); }} />
          <Link to="/provisioning/history" search={{ view: 'changes' } as never} className="text-sm font-medium underline">{t('provisioning.seeChanges')}</Link>
        </Card>
      )}
      <Problem error={look.error} />
      {person && !answer && (
        <Card title={person.displayName || person.sam}>
          {look.isPending && <p role="status">{t('provisioning.reading')}</p>}
          <span className="flex flex-wrap gap-2">
            {look.error && <Button onClick={() => read(person.sam, true)}>{t('provisioning.tryAgain')}</Button>}
            <Button variant="secondary" onClick={() => { setPerson(null); look.reset(); }}>{t('provisioning.anotherPerson')}</Button>
          </span>
        </Card>
      )}
      {person && answer && <PersonGroups key={person.sam} answer={answer} permissions={me.permissions} reading={look.isPending} onRead={() => read(person.sam, true)} onOther={() => { setPerson(null); setAnswer(null); look.reset(); }} />}
    </Page>
  );
}
