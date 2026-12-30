import { api, EmptyState, Icon, Notice, Page, SidePanel, Table, Split } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { DayDetail, DaySummary } from '../model.js';
import { Badge, dayName, fahrenheit, KIND_ICON, Problem, Tabs, useIssueText } from './common.js';
import { useOpen } from './device.js';

function DayPanel({ day, summary, onClose }: { day: string; summary?: DaySummary; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const text = useIssueText();
  const detail = useQuery({ queryKey: ['network', 'history', day], queryFn: () => api<DayDetail>('GET', `/api/network/history/${day}`) });
  const time = (at: string) => new Date(at).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit', timeZone: detail.data?.zone });
  const title = dayName(day, i18n.language);
  return (
    <SidePanel label={title} icon="calendar" title={title} {...(summary && { subtitle: t('network.checksMade', { count: summary.checks }) })} close={t('network.close')} onClose={onClose}>
      <Problem error={detail.error} />
      {summary && summary.unavailable > 0 && <Notice tone="info">{t('network.checksFailed', { count: summary.unavailable })}</Notice>}
      {detail.data?.problems.length === 0 && <p className="text-sm">{t('network.dayFine')}</p>}
      <ul className="space-y-3">
        {detail.data?.problems.map((item) => (
          <li key={`${item.area}:${item.deviceId ?? item.name}`} className="flex gap-3 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
            <Icon name={KIND_ICON[item.kind]} className="h-6 w-6 shrink-0" />
            <div className="min-w-0 space-y-1">
              <p className="flex flex-wrap items-center gap-2"><strong className="break-all">{item.name}</strong><Badge state={item.severity} label={t(`network.standing.${item.severity}`)} /></p>
              <p>{item.issues.map(text).join(' · ')}</p>
              <p className="opacity-80">{item.location && `${item.location} · `}{time(item.from) === time(item.to) ? time(item.from) : t('network.fromTo', { from: time(item.from), to: time(item.to) })} · {t('network.inChecks', { count: item.checks })}</p>
            </div>
          </li>
        ))}
      </ul>
    </SidePanel>
  );
}

export function HistoryPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const { open, show } = useOpen('/network/history');
  const days = useQuery({ queryKey: ['network', 'history'], queryFn: () => api<DaySummary[]>('GET', '/api/network/history') });
  const problems = (count: number, day: DaySummary) => <Badge state="warn" label={t('network.ofChecks', { count, total: day.checks })} />;
  const fine = <Badge state="ok" label={t('network.noProblems')} />;
  return (
    <Page wide title={t('network.title')}>
      <Tabs permissions={permissions} current="/network/history" />
      <Problem error={days.error} />
      {days.data?.length === 0 && <EmptyState text={t('network.noHistory')} />}
      {days.data && days.data.length > 0 && (
        <Split name="network-watch.history" open={Boolean(open)}>
          <section aria-label={t('network.history')} className="min-w-0 space-y-2 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm opacity-80">{t('network.historyHelp')}</p>
            <Table headings={[t('network.day'), t('network.areas.network'), t('network.areas.power'), t('network.maxTemperature')]}>
              {days.data.map((day) => (
                <tr key={day.day} className={day.day === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                  <td><button type="button" className="text-left font-semibold text-blue-700 underline dark:text-blue-300" aria-expanded={day.day === open} onClick={() => show(day.day)}>{dayName(day.day, i18n.language)}</button></td>
                  <td>{day.attention > 0 ? problems(day.attention, day) : day.unavailable > 0 ? <Badge state="unverified" label={t('network.notRead', { count: day.unavailable, total: day.checks })} /> : fine}</td>
                  <td>{day.powerProblems > 0 ? problems(day.powerProblems, day) : day.powerChecks > 0 ? fine : '—'}</td>
                  <td>{day.maxTemperature === null ? '—' : `${fahrenheit(day.maxTemperature)} °F`}</td>
                </tr>
              ))}
            </Table>
          </section>
          {/^\d{4}-\d{2}-\d{2}$/.test(open) && <DayPanel key={open} day={open} summary={days.data.find((day) => day.day === open)} onClose={() => show('')} />}
        </Split>
      )}
    </Page>
  );
}
