import { api, Card, Notice, Page, Table } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Compliance, DayState } from '../model.js';
import { Problem, Tabs } from './common.js';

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

export function CompliancePage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const [month, setMonth] = useState('');
  const data = useQuery({
    queryKey: ['inspections', 'compliance', month],
    queryFn: () => api<Compliance>('GET', `/api/inspections/compliance${month ? `?month=${month}` : ''}`),
    placeholderData: keepPreviousData,
  });
  const shown = data.data?.month ?? month;
  const heading = shown ? new Date(`${shown}-01T12:00:00`).toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' }) : '';
  const percent = data.data && data.data.expected > 0 ? Math.round((data.data.done / data.data.expected) * 100) : null;

  return (
    <Page title={t('inspections.title')}>
      <Tabs permissions={permissions} current="/inspections/compliance" />
      <Problem error={data.error} />
      {data.data && data.data.expected === 0 && data.data.closets.length === 0 && <Notice tone="info">{t('inspections.noClosets')}</Notice>}
      {data.data && (
        <>
          <Card title={t('inspections.last30Title')}>
            <p className="text-lg font-semibold">{percent === null ? '—' : `${percent} %`}</p>
            <p className="text-sm">{t('inspections.last30', { done: data.data.done, expected: data.data.expected })}</p>
          </Card>
          <div className="flex items-center gap-3">
            <button type="button" className="rounded-md border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700" onClick={() => setMonth(shift(shown, -1))}>{t('inspections.previous')}</button>
            <h2 className="min-w-40 text-center font-semibold capitalize">{heading}</h2>
            <button type="button" className="rounded-md border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700" onClick={() => setMonth(shift(shown, 1))}>{t('inspections.next')}</button>
          </div>
          <Card>
            <ol className="grid grid-cols-7 gap-1 text-center text-sm">
              {(t('inspections.weekdays', { returnObjects: true }) as string[]).map((name) => <li key={name} className="text-xs font-medium opacity-70">{name}</li>)}
              {Array.from({ length: new Date(`${shown}-01T12:00:00Z`).getUTCDay() }, (_, blank) => <li key={`blank-${blank}`} aria-hidden />)}
              {Object.entries(data.data.days).map(([day, state]) => (
                <li key={day} className={`rounded p-1 ${CELL[state]} ${day === data.data.today ? 'outline-2 outline-brand' : ''}`} title={`${day}: ${t(`inspections.dayState.${state}`)}`}>
                  <span>{Number(day.slice(8))}</span>
                  <span className="block" aria-label={t(`inspections.dayState.${state}`)}>{MARK[state] || ' '}</span>
                </li>
              ))}
            </ol>
            <p className="text-xs opacity-80">{(['complete', 'partial', 'missed', 'pending'] as const).map((state) => `${MARK[state]} ${t(`inspections.dayState.${state}`)}`).join('   ')}</p>
          </Card>
          {data.data.closets.length > 0 && (
            <Table headings={[t('inspections.closet'), t('inspections.lastInspected'), t('inspections.daysSince'), t('inspections.count30')]}>
              {data.data.closets.map((closet) => (
                <tr key={closet.id}>
                  <td><Link to="/inspections/history" search={{ closet: closet.id } as never} className="underline">{closet.code}</Link>{closet.location && <span className="opacity-70"> · {closet.location}</span>}</td>
                  <td>{closet.last ?? t('inspections.never')}</td>
                  <td>{closet.daysSince ?? '—'}</td>
                  <td>{closet.count}</td>
                </tr>
              ))}
            </Table>
          )}
        </>
      )}
    </Page>
  );
}
