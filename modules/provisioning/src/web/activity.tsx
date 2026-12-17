import { api, Button, Card, Field, Page, Select, Table } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ActivityList, ActivityView } from '../model.js';
import { Problem, Tabs, when } from './common.js';

/** The parts of an entry worth reading at a glance, in this order. */
const SHOWN = ['sam', 'identity', 'group', 'groups', 'action', 'outcome', 'reason', 'account'] as const;
const describe = (detail: Record<string, unknown>) =>
  SHOWN.flatMap((key) => {
    const value = detail[key];
    return value === undefined || value === '' ? [] : [Array.isArray(value) ? value.join(', ') : String(value)];
  }).join(' · ') + (detail.simulated === true ? ' · (sim)' : '');

export function ActivityPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const [view, setView] = useState<ActivityView>('people');
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [result, setResult] = useState('');
  const list = useQuery({ queryKey: ['provisioning', 'activity', view, page, text, result], queryFn: () => api<ActivityList>('GET', `/api/provisioning/activity?view=${view}&q=${encodeURIComponent(text)}&result=${result}&page=${page}`) });
  const last = Math.max(1, Math.ceil((list.data?.total ?? 0) / (list.data?.pageSize ?? 1)));
  const counts = (values: Record<string, number>, prefix: string) => Object.entries(values).map(([status, total]) => `${t(`provisioning.${prefix}.${status}`, { defaultValue: status })}: ${total}`).join(' · ') || t('provisioning.none');
  return (
    <Page title={t('provisioning.title')}>
      <Tabs permissions={permissions} current="/provisioning/activity" />
      <Problem error={list.error} />
      {list.data && (
        <Card title={t('provisioning.lastDays', { count: list.data.summary.days })}>
          <p>{t('provisioning.accountsSummary')}: {counts(list.data.summary.requests, 'statuses')}</p>
          <p>{t('provisioning.changesSummary')}: {counts(list.data.summary.changes, 'changeLabels')}</p>
          {list.data.summary.lastPerson && <p>{t('provisioning.lastPerson', { actor: list.data.summary.lastPerson.actor, when: when(list.data.summary.lastPerson.at, i18n.language) })}</p>}
        </Card>
      )}
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('provisioning.activity')}>
        {(['people', 'automatic', 'all'] as const).map((entry) => (
          <Button key={entry} variant={entry === view ? 'primary' : 'secondary'} aria-pressed={entry === view} onClick={() => { setView(entry); setPage(1); }}>{t(`provisioning.activityViews.${entry}`)}</Button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="sm:col-span-2"><Field label={t('provisioning.activitySearch')} type="search" value={text} onChange={(event) => { setText(event.target.value); setPage(1); }} /></div>
        <Select label={t('provisioning.activityResult')} value={result} onChange={(event) => { setResult(event.target.value); setPage(1); }}>
          {['', 'ok', 'failed'].map((entry) => <option key={entry} value={entry}>{t(`provisioning.activityResults.${entry || 'any'}`)}</option>)}
        </Select>
      </div>
      <Card title={t('provisioning.activity')}>
        {list.data && list.data.items.length === 0 && <p>{t('provisioning.none')}</p>}
        {list.data && list.data.items.length > 0 && (
          <>
            <Table headings={[t('provisioning.date'), t('provisioning.by'), t('provisioning.action'), t('provisioning.detailColumn')]}>
              {list.data.items.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap">{when(row.at, i18n.language)}</td><td>{row.actor}</td>
                  <td>{t(`provisioning.events.${row.action.replace('provisioning.', '').replaceAll('.', '_')}`, { defaultValue: row.action })}</td>
                  <td className="break-all">{describe(row.detail)}</td>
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
    </Page>
  );
}
