import { api, Button, Card, Notice, Page } from '@platform/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CheckAnswer, Health } from '../model.js';
import { ModeBanner, Problem, Tabs, when } from './common.js';

function Line({ label, ok, text }: { label: string; ok?: boolean | null; text: string }) {
  const { t } = useTranslation();
  // The state is always written; the mark only helps to find what needs attention.
  return (
    <li className="flex flex-wrap gap-2">
      <span className="font-medium">{label}:</span> <span>{text}</span>
      {ok === false && <span className="text-sm font-semibold text-amber-700 dark:text-amber-300">{t('provisioning.needsAttention')}</span>}
    </li>
  );
}

export function HealthPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  // After asking for the Exchange check, the page looks again until there is an answer other than the one it had.
  const [asked, setAsked] = useState<{ before: string | null } | null>(null);
  const waiting = (health?: Health) => asked !== null && (health?.exchange.check?.at ?? null) === asked.before;
  const health = useQuery({ queryKey: ['provisioning', 'health'], queryFn: () => api<Health>('GET', '/api/provisioning/health'), refetchInterval: (query) => (waiting(query.state.data) ? 5000 : false) });
  const check = useMutation({ mutationFn: () => api<CheckAnswer>('POST', '/api/provisioning/health/check') });
  const exchangeCheck = useMutation({ mutationFn: () => api('POST', '/api/provisioning/health/exchange-check'), onMutate: () => setAsked({ before: health.data?.exchange.check?.at ?? null }), onError: () => setAsked(null) });
  const data = health.data;
  const yes = (value: boolean) => t(value ? 'provisioning.yes' : 'provisioning.no');
  const on = (value: boolean) => t(value ? 'provisioning.switchedOn' : 'provisioning.switchedOff');
  const answered = (label: string, result: CheckAnswer['ad']) => <Line label={label} ok={result.status === 'failed' ? false : null} text={`${t(`provisioning.checkStatus.${result.status}`)}${result.message ? `: ${result.message}` : ''}`} />;
  const probe = data?.exchange.check;
  return (
    <Page title={t('provisioning.title')}>
      <Tabs permissions={permissions} current="/provisioning/health" />
      <Problem error={health.error} />
      {data && (
        <>
          <ModeBanner mode={data.mode} />
          <Card title={t('provisioning.connections')}>
            <ul className="space-y-1">
              <Line label="Active Directory" ok={data.directory.configured} text={data.directory.configured ? t('provisioning.configured') : t('provisioning.notConfigured')} />
              <Line label={t('provisioning.serviceAccount')} text={yes(data.directory.serviceAccount)} />
              <Line label="Microsoft Graph" text={data.cloud.configured ? t('provisioning.configured') : t('provisioning.notConfigured')} />
              <Line label="Exchange Online" text={data.exchange.configured ? t('provisioning.configured') : t('provisioning.notConfigured')} />
            </ul>
            <Button variant="secondary" disabled={check.isPending} onClick={() => check.mutate()}>{t('provisioning.tryConnections')}</Button>
            <Problem error={check.error} />
            {check.data && <ul className="space-y-1">{answered('Active Directory', check.data.ad)}{answered('Microsoft Graph', check.data.cloud)}</ul>}
          </Card>
          <Card title={t('provisioning.writeSwitches')}>
            <ul className="space-y-1">
              <Line label={t('provisioning.adMembershipWrites')} text={on(data.membershipWrites.ad)} />
              <Line label={t('provisioning.cloudMembershipWrites')} text={on(data.membershipWrites.cloud)} />
              <Line label={t('provisioning.exchangeWrites')} text={on(data.exchange.writes)} />
              <Line label={t('provisioning.privilegedTitle')} text={String(data.groups.privileged)} />
              <Line label={t('provisioning.protectedGroups')} text={String(data.groups.reserved)} />
            </ul>
          </Card>
          <Card title={t('provisioning.pendingWork')}>
            <ul className="space-y-1">
              <Line label={t('provisioning.accountsBeingCreated')} text={String(data.queue.creating)} />
              <Line label={t('provisioning.cloudWaiting')} text={data.queue.oldestWaiting ? `${data.queue.waiting} (${t('provisioning.since', { when: when(data.queue.oldestWaiting, i18n.language) })})` : String(data.queue.waiting)} />
              <Line label={t('provisioning.cloudFailed')} ok={data.queue.failed === 0} text={String(data.queue.failed)} />
            </ul>
          </Card>
          {data.exchange.configured && (
            <Card title="Exchange Online">
              <ul className="space-y-1">
                <Line label={t('provisioning.sharedMailboxes')} ok={data.exchange.mailboxes.status === 'ok' && !data.exchange.mailboxes.unread} text={`${data.exchange.mailboxes.count} · ${t(`provisioning.mailboxStatus.${data.exchange.mailboxes.status}`)}`} />
                {data.exchange.mailboxes.syncedAt && <Line label={t('provisioning.lastRead')} text={when(data.exchange.mailboxes.syncedAt, i18n.language)} />}
                {data.exchange.mailboxes.unread > 0 && <Line label={t('provisioning.unreadPermissions')} ok={false} text={String(data.exchange.mailboxes.unread)} />}
                {data.exchange.mailboxes.error && <Line label={t('provisioning.lastError')} ok={false} text={data.exchange.mailboxes.error} />}
              </ul>
              <Button variant="secondary" disabled={exchangeCheck.isPending || waiting(data)} onClick={() => exchangeCheck.mutate()}>{t('provisioning.checkExchange')}</Button>
              <Problem error={exchangeCheck.error} />
              {waiting(data) && <Notice tone="info">{t('provisioning.checkingExchange')}</Notice>}
              {probe && (
                <>
                  <p className="text-sm opacity-80">{t('provisioning.checkedAt', { when: when(probe.at, i18n.language) })}</p>
                  {probe.error && <Notice tone="error">{probe.error}</Notice>}
                  {probe.result && (
                    <ul className="space-y-1">
                      <Line label={t('provisioning.moduleVersion')} text={probe.result.moduleVersion || '—'} />
                      <Line label={t('provisioning.certificate')} ok={probe.result.certificate.found && probe.result.certificate.privateKey}
                        text={probe.result.certificate.found ? `${t('provisioning.expires', { when: when(probe.result.certificate.expiresAt, i18n.language) })}${probe.result.certificate.privateKey ? '' : ` · ${t('provisioning.noPrivateKey')}`}` : t('provisioning.certificateMissing')} />
                      <Line label={t('provisioning.readRecipients')} ok={probe.result.reads.recipient} text={yes(probe.result.reads.recipient)} />
                      <Line label={t('provisioning.readLists')} ok={probe.result.reads.distributionGroup} text={yes(probe.result.reads.distributionGroup)} />
                      <Line label={t('provisioning.readMailboxes')} ok={probe.result.reads.mailbox} text={yes(probe.result.reads.mailbox)} />
                      <Line label={t('provisioning.missingCommands')} ok={Object.values(probe.result.commands).every(Boolean)} text={Object.entries(probe.result.commands).filter(([, offered]) => !offered).map(([name]) => name).join(', ') || t('provisioning.none')} />
                      {probe.result.error && <Line label={t('provisioning.lastError')} ok={false} text={probe.result.error} />}
                    </ul>
                  )}
                </>
              )}
            </Card>
          )}
        </>
      )}
    </Page>
  );
}
