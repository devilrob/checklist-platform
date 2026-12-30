import { api, Boxes, Button, Card, EmptyState, Field, FilterFold, Page, Select, Table } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Compliance, DayState, PlanDay, Range } from '../model.js';
import { Badge, dayName, Problem, Tabs, useWaiting } from './common.js';

const CELL: Record<DayState, string> = {
  complete: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200',
  partial: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  missed: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  pending: 'bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-slate-200',
  none: 'text-slate-500 dark:text-slate-500',
};
const MARK: Record<DayState, string> = { complete: '✓', partial: '½', missed: '✗', pending: '…', none: '' };

function shift(month: string, amount: number): string {
  const [year = 0, number = 1] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + amount, 1)).toISOString().slice(0, 7);
}

/** Past this many days without an inspection a closet stands out; the home page counts the same ones. */
const STALE_DAYS = 30;
const percentOf = (entry: { planned: number; done: number }) => (entry.planned ? `${Math.round((entry.done / entry.planned) * 100)} %` : '—');

/** Planned against done over any period, with its trend; the spreadsheet is the same numbers. */
function Period() {
  const { t } = useTranslation();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [bucket, setBucket] = useState('week');
  const query = new URLSearchParams({ ...(from && { from }), ...(to && { to }), bucket }).toString();
  const data = useQuery({ queryKey: ['inspections', 'range', query], queryFn: () => api<Range>('GET', `/api/inspections/compliance/range?${query}`), placeholderData: keepPreviousData });
  return (
    <FilterFold label={t('inspections.period')} active={0}>
      <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-4">
        <Field label={t('inspections.from')} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        <Field label={t('inspections.to')} type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        <Select label={t('inspections.groupBy')} value={bucket} onChange={(event) => setBucket(event.target.value)}>
          {['day', 'week', 'month'].map((entry) => <option key={entry} value={entry}>{t(`inspections.bucket.${entry}`)}</option>)}
        </Select>
        <a className="self-end pb-2 text-sm underline" href={`/api/inspections/compliance/range?${query}&format=csv`}>{t('inspections.export')}</a>
      </div>
      <Problem error={data.error} />
      {data.data && (
        <>
          <p className="text-lg font-semibold">{percentOf(data.data)} <span className="text-sm font-normal">{t('inspections.last30', { done: data.data.done, expected: data.data.planned })}</span></p>
          <div className="space-y-1" role="list" aria-label={t('inspections.trend')}>
            {data.data.trend.map((entry) => (
              <div key={entry.period} role="listitem" className="flex items-center gap-2 text-sm">
                <span className="w-24">{entry.period}</span>
                <span className="h-3 rounded bg-brand" style={{ width: `${entry.planned ? Math.max(2, Math.round((entry.done / entry.planned) * 60)) : 2}%` }} />
                <span>{percentOf(entry)} ({entry.done}/{entry.planned})</span>
              </div>
            ))}
          </div>
          {data.data.closets.length > 0 && (
            <Table headings={[t('inspections.closet'), t('inspections.planned'), t('inspections.doneCol'), '%']}>
              {data.data.closets.map((closet) => <tr key={closet.id}><td>{closet.code}</td><td>{closet.planned}</td><td>{closet.done}</td><td>{percentOf(closet)}</td></tr>)}
            </Table>
          )}
        </>
      )}
      </div>
    </FilterFold>
  );
}

export function CompliancePage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const [month, setMonth] = useState('');
  const data = useQuery({
    queryKey: ['inspections', 'compliance', month],
    queryFn: () => api<Compliance>('GET', `/api/inspections/compliance${month ? `?month=${month}` : ''}`),
    placeholderData: keepPreviousData,
  });
  // What the rotation asks for in the next two weeks.
  const plan = useQuery({ queryKey: ['inspections', 'plan'], queryFn: () => api<PlanDay[]>('GET', '/api/inspections/plan') });
  const waiting = useWaiting();
  const shown = data.data?.month ?? month;
  const heading = shown ? new Date(`${shown}-01T12:00:00`).toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' }) : '';
  const percent = data.data && data.data.expected > 0 ? `${Math.round((data.data.done / data.data.expected) * 100)} %` : '—';
  // Never inspected first, then the longest wait.
  const closets = [...(data.data?.closets ?? [])].sort((a, b) => (b.daysSince ?? Infinity) - (a.daysSince ?? Infinity) || a.code.localeCompare(b.code));
  const coming = (plan.data ?? []).filter((day) => day.proposals.length);
  const inHistory = 'text-blue-700 underline dark:text-blue-300';

  return (
    <Page wide title={t('inspections.title')}>
      <Tabs permissions={permissions} current="/inspections/compliance" />
      <Problem error={data.error ?? plan.error} />
      {data.data && data.data.expected === 0 && closets.length === 0 && <EmptyState text={t('inspections.noClosets')} />}
      {data.data && (data.data.expected > 0 || closets.length > 0) && (
        <>
          <Boxes name="inspections.compliance" className="grid items-start gap-4 lg:grid-cols-2">
            <Boxes name="inspections.compliance.calendar" className="space-y-4">
              <Card>
                <div className="flex items-center justify-between gap-3">
                  <Button variant="secondary" onClick={() => setMonth(shift(shown, -1))}>{t('inspections.previous')}</Button>
                  <h2 className="text-center font-semibold capitalize">{heading}</h2>
                  <Button variant="secondary" onClick={() => setMonth(shift(shown, 1))}>{t('inspections.next')}</Button>
                </div>
                <p className="text-sm"><strong className="text-lg">{percent}</strong> · {t('inspections.last30Title')}: {t('inspections.last30', { done: data.data.done, expected: data.data.expected })}</p>
                <ol className="grid grid-cols-7 gap-1 text-center text-sm">
                  {(t('inspections.weekdays', { returnObjects: true }) as string[]).map((name) => <li key={name} className="text-xs font-medium opacity-80">{name}</li>)}
                  {Array.from({ length: new Date(`${shown}-01T12:00:00Z`).getUTCDay() }, (_, blank) => <li key={`blank-${blank}`} aria-hidden />)}
                  {Object.entries(data.data.days).map(([day, state]) => {
                    const mark = <span className="block" aria-label={t(`inspections.dayState.${state}`)}>{MARK[state] || '\u00a0'}</span>;
                    return (
                      <li key={day} className={`rounded p-1 ${CELL[state]} ${day === data.data.today ? 'outline-2 outline-brand' : ''}`} title={`${day}: ${t(`inspections.dayState.${state}`)}`}>
                        {state === 'complete' || state === 'partial'
                          ? <Link to="/inspections/history" search={{ from: day, to: day } as never} className="block font-semibold underline">{Number(day.slice(8))}{mark}</Link>
                          : <><span>{Number(day.slice(8))}</span>{mark}</>}
                      </li>
                    );
                  })}
                </ol>
                <p className="flex flex-wrap gap-x-4 text-xs opacity-80">{(['complete', 'partial', 'missed', 'pending'] as const).map((state) => <span key={state}>{MARK[state]} {t(`inspections.dayState.${state}`)}</span>)}</p>
                <p className="text-xs opacity-80">{t('inspections.calendarHelp')}</p>
              </Card>
              {coming.length > 0 && (
                <Card title={t('inspections.coming')}>
                  <ul className="space-y-1 text-sm">
                    {coming.slice(0, 7).map((day) => (
                      <li key={day.date} className="flex flex-wrap justify-between gap-2"><span>{dayName(day.date, i18n.language)}</span><strong>{day.proposals.map((entry) => entry.code).join(', ')}</strong></li>
                    ))}
                  </ul>
                </Card>
              )}
            </Boxes>
            {closets.length > 0 && (
              <Card title={t('inspections.waitingTitle')}>
                <Table headings={[t('inspections.closet'), t('inspections.lastInspected'), t('inspections.count30')]}>
                  {closets.map((closet) => (
                    <tr key={closet.id}>
                      <td><Link to="/inspections/history" search={{ closet: closet.id } as never} className={inHistory}>{closet.code}</Link>{closet.location && <span className="block text-xs opacity-80">{closet.location}</span>}</td>
                      <td>{closet.daysSince === null || closet.daysSince > STALE_DAYS ? <Badge state="late" label={waiting(closet.daysSince)} /> : waiting(closet.daysSince)}{closet.last && <span className="block text-xs opacity-80">{closet.last}</span>}</td>
                      <td>{closet.count}</td>
                    </tr>
                  ))}
                </Table>
              </Card>
            )}
          </Boxes>
          <Period />
        </>
      )}
    </Page>
  );
}
