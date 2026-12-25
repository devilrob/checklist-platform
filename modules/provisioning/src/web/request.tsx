import { api, Button, Card, Confirm, Notice, StepItem, StepList, type StepState } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { nameOf, pathOf } from '../choose.js';
import { MESSAGE_CODES, type RequestDetail, TASK_CODES, type TaskRow } from '../model.js';
import { Badge, type Me, Problem, useWhen } from './common.js';
import { draftFrom, keepDraft } from './draft.js';

export const useRequest = (id: string) => useQuery({
  queryKey: ['provisioning', 'detail', id], queryFn: () => api<RequestDetail>('GET', `/api/provisioning/requests/${id}`),
  refetchInterval: (query) => (query.state.data?.status === 'creating' ? 3_000 : query.state.data?.open ? 15_000 : false),
});

const known = (codes: readonly string[], text: string) => codes.includes(text);

/** A group or a mailbox permission in Microsoft 365: how it is, why, and when it is tried again. */
function CloudTasks({ row, canCreate }: { row: RequestDetail; canCreate: boolean }) {
  const { t } = useTranslation();
  const when = useWhen();
  const queries = useQueryClient();
  const act = useMutation({
    mutationFn: async ({ tasks, what }: { tasks: TaskRow[]; what: 'retry' | 'cancel' }) => { for (const task of tasks) await api('POST', `/api/provisioning/tasks/${task.id}/${what}`); },
    onSettled: () => queries.invalidateQueries({ queryKey: ['provisioning'] }),
  });
  const failed = row.tasks.filter((task) => task.status === 'failed');
  const note = (task: TaskRow) => [
    task.error && (known(TASK_CODES, task.error) ? t(`provisioning.taskErrors.${task.error}`) : task.error),
    task.nextAt && task.attempts > 0 && t('provisioning.triedAgain', { when: when(task.nextAt) }),
  ].filter(Boolean).join(' ');
  return (
    <Card title={t('provisioning.cloudGroups')}>
      <Problem error={act.error} />
      {canCreate && failed.length > 1 && <Button variant="secondary" busy={act.isPending} onClick={() => act.mutate({ tasks: failed, what: 'retry' })}>{t('provisioning.retryAll', { count: failed.length })}</Button>}
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {row.tasks.map((task) => (
          <li key={task.id} className="space-y-2 py-2">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 break-words">{task.name}{task.right && ` (${t(`provisioning.mailboxRights.${task.right}`)})`}</span>
              <Badge state={task.status} label={t(`provisioning.taskStatuses.${task.status}`)} />
            </span>
            {note(task) && <span className="block text-sm break-words opacity-80">{note(task)}</span>}
            {canCreate && (task.status === 'failed' || task.status === 'waiting') && (
              <span className="flex flex-wrap gap-2">
                {task.status === 'failed' && <Button variant="secondary" disabled={act.isPending} aria-label={`${t('provisioning.retry')}: ${task.name}`} onClick={() => act.mutate({ tasks: [task], what: 'retry' })}>{t('provisioning.retry')}</Button>}
                <Confirm trigger={t('provisioning.doNotGive')} title={t('provisioning.confirmDoNotGive', { group: task.name })} confirm={t('provisioning.doNotGive')} cancel={t('provisioning.cancel')} disabled={act.isPending} onConfirm={() => act.mutate({ tasks: [task], what: 'cancel' })} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function AdGroups({ row }: { row: RequestDetail }) {
  const { t } = useTranslation();
  const state = (dn: string): [string, string] => {
    if (row.groups.errors.some((entry) => entry.group === dn)) return ['failed', t('provisioning.notAdded')];
    if (row.groups.applied.includes(dn)) return ['applied', t('provisioning.taskStatuses.applied')];
    if (row.simulated) return ['simulated', t('provisioning.taskStatuses.simulated')];
    // V7 kept which groups were asked for, not how each one went.
    if (row.imported) return ['none', '—'];
    return row.status === 'creating' ? ['waiting', t('provisioning.taskStatuses.waiting')] : ['none', t('provisioning.notAdded')];
  };
  return (
    <Card title={t('provisioning.adGroups')}>
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {row.plan.adGroups.map((dn) => {
          const [tone, label] = state(dn);
          const failure = row.groups.errors.find((entry) => entry.group === dn);
          return (
            <li key={dn} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0 break-words" title={dn}>{nameOf(dn)}{failure && <span className="block text-sm opacity-80">{failure.error}</span>}</span>
              <Badge state={tone} label={label} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Facts({ row }: { row: RequestDetail }) {
  const { t } = useTranslation();
  const when = useWhen();
  const { plan } = row;
  const facts: [string, ReactNode][] = [
    [t('provisioning.username'), row.sam], [t('provisioning.address'), row.upn], [t('provisioning.ou'), plan.targetOu ? <span title={plan.targetOu}>{pathOf(plan.targetOu)}</span> : ''],
    [t('provisioning.department'), plan.department], [t('provisioning.office'), plan.office], [t('provisioning.jobTitle'), plan.title], [t('provisioning.company'), plan.company], [t('provisioning.description'), plan.description],
    [t('provisioning.copiedFrom'), row.templateSam], [t('provisioning.by'), `${row.actor}, ${when(row.at)}`], [t('provisioning.settledBy'), row.settledBy && `${row.settledBy}, ${when(row.settledAt)}`],
  ];
  return (
    <Card title={t('provisioning.account')}>
      <dl className="space-y-2 text-sm">
        {facts.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="opacity-80">{label}</dt><dd className="font-medium break-words">{value}</dd></div>)}
      </dl>
      {row.imported && <p className="text-sm opacity-80">{t('provisioning.importedNote')}</p>}
    </Card>
  );
}

/** What was made for the person, in the order it happens; each step says what to do when it did not go well. */
function Steps({ row, me, stacked }: { row: RequestDetail; me: Me; stacked: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [password, setPassword] = useState<string | null>(null);
  const refresh = () => void queries.invalidateQueries({ queryKey: ['provisioning'] });
  const reveal = useMutation({ mutationFn: () => api<{ password: string }>('POST', `/api/provisioning/requests/${row.id}/password`), onSuccess: (body) => { setPassword(body.password); refresh(); } });
  const settle = useMutation({ mutationFn: () => api('POST', `/api/provisioning/requests/${row.id}/settle`), onSuccess: refresh });
  const canCreate = me.permissions.includes('provisioning.create');
  const has = (what: RequestDetail['attention'][number]) => row.attention.includes(what);
  const exists = row.status === 'created' || row.status === 'partial';
  const count = (status: TaskRow['status']) => row.tasks.filter((task) => task.status === status).length;
  // What a person decided not to give is not missing.
  const wanted = row.tasks.length - count('cancelled');
  const later: [StepState, string] = ['later', t(row.status === 'failed' ? 'provisioning.accountMissing' : 'provisioning.afterAccount')];
  const message = row.message && row.message !== 'groups_missing' ? (known(MESSAGE_CODES, row.message) ? t(`provisioning.messages.${row.message}`) : row.message) : '';
  const account: [StepState, string] = row.status === 'creating' ? ['now', t('provisioning.creatingNow')] : row.status === 'failed' ? [has('failed') ? 'attention' : 'later', message] : ['done', message || t('provisioning.accountExists', { user: row.sam })];
  const groups: [StepState, string] = !exists ? later : !row.plan.adGroups.length ? ['done', t('provisioning.noneAsked')]
    : [has('groups_missing') ? 'attention' : 'done', `${t('provisioning.someAdded', { done: row.groups.applied.length, total: row.plan.adGroups.length })}${has('groups_missing') ? ` ${t('provisioning.addMissing')}` : ''}`];
  const cloud: [StepState, string] = !exists ? later : !row.tasks.length ? ['done', t('provisioning.noneAsked')]
    : [has('cloud_failed') || has('cloud_paused') ? 'attention' : row.open > 0 ? 'now' : 'done',
      `${t('provisioning.someAdded', { done: count('applied'), total: wanted })} ${has('cloud_paused') ? t('provisioning.cloudPaused') : has('cloud_failed') ? t('provisioning.cloudFailedHelp') : row.open > 0 ? t('provisioning.cloudWaits') : ''}`.trim()];
  const key: [StepState, string] = password ? ['now', t('provisioning.passwordOnce')] : !exists ? later : row.passwordAvailable ? ['attention', t(canCreate ? 'provisioning.passwordHelp' : 'provisioning.passwordWaits')] : ['done', t('provisioning.passwordNone')];
  const toSettle = has('failed') || has('groups_missing') || has('cloud_failed');
  return (
    <>
      <Problem error={reveal.error ?? settle.error} />
      <StepList stacked={stacked} label={t('provisioning.howItGoes')}>
        <StepItem number={1} state={account[0]} stateLabel={t(`provisioning.steps.${account[0]}`)} title={t('provisioning.account')} text={account[1]}>
          {row.status === 'failed' && canCreate && <Button variant="secondary" onClick={() => { keepDraft(me.id, draftFrom(row)); void navigate({ to: '/provisioning/new' }); }}>{t('provisioning.createAgain')}</Button>}
        </StepItem>
        <StepItem number={2} state={groups[0]} stateLabel={t(`provisioning.steps.${groups[0]}`)} title={t('provisioning.adGroups')} text={groups[1]} />
        <StepItem number={3} state={cloud[0]} stateLabel={t(`provisioning.steps.${cloud[0]}`)} title="Microsoft 365" text={cloud[1]} />
        <StepItem number={4} state={key[0]} stateLabel={t(`provisioning.steps.${key[0]}`)} title={t('provisioning.password')} text={key[1]}>
          {password ? <code className="text-lg break-all select-all">{password}</code>
            : row.passwordAvailable && canCreate && <Confirm main trigger={t('provisioning.showPassword')} title={t('provisioning.confirmShow')} confirm={t('provisioning.showPassword')} cancel={t('provisioning.cancel')} busy={reveal.isPending} onConfirm={() => reveal.mutate()} />}
        </StepItem>
      </StepList>
      {canCreate && toSettle && (
        <div className="flex flex-wrap items-center gap-3">
          <Confirm main trigger={t('provisioning.settle')} title={t('provisioning.confirmSettle')} confirm={t('provisioning.settle')} cancel={t('provisioning.cancel')} busy={settle.isPending} onConfirm={() => settle.mutate()} />
          <span className="text-sm opacity-80">{t('provisioning.settleHelp')}</span>
        </div>
      )}
    </>
  );
}

/** One new person: how each part went and what is left to do. `stacked` is for a narrow place, such as beside a list. */
export function RequestWork({ id, me, stacked = false }: { id: string; me: Me; stacked?: boolean }) {
  const { t } = useTranslation();
  const request = useRequest(id);
  const row = request.data;
  if (!row) return <Problem error={request.error} />;
  return (
    <section aria-label={row.displayName} className="space-y-4">
      {!stacked && <h2 className="text-xl font-semibold">{row.displayName}</h2>}
      <Problem error={request.error} />
      {row.simulated ? <Notice tone="success">{t(row.status === 'creating' ? 'provisioning.creatingNow' : row.status === 'failed' ? 'provisioning.simulationFailed' : 'provisioning.simulatedResult')}{row.status === 'failed' && row.message && ` ${known(MESSAGE_CODES, row.message) ? t(`provisioning.messages.${row.message}`) : row.message}`}</Notice>
        : !row.imported && <Steps row={row} me={me} stacked={stacked} />}
      <div className={stacked ? 'space-y-4' : 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]'}>
        <div className="min-w-0 space-y-4">
          {row.tasks.length > 0 && <CloudTasks row={row} canCreate={me.permissions.includes('provisioning.create')} />}
          {row.plan.adGroups.length > 0 && <AdGroups row={row} />}
          {row.tasks.length === 0 && row.plan.adGroups.length === 0 && !stacked && <p className="text-sm">{t('provisioning.noneAsked')}</p>}
        </div>
        <Facts row={row} />
      </div>
    </section>
  );
}
