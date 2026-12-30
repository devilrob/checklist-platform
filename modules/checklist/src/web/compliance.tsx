import { api, Boxes, Button, Card, EmptyState, Page } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Compliance, DayState } from '../model.js';
import { Problem, Tabs } from './common.js';

const CELL: Record<DayState, string> = {
  submitted: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200',
  missed: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  pending: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  none: 'text-slate-500 dark:text-slate-500',
};
const MARK: Record<DayState, string> = { submitted: '✓', missed: '✗', pending: '…', none: '' };

function shift(month: string, amount: number): string {
  const [year = 0, number = 1] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, number - 1 + amount, 1));
  return date.toISOString().slice(0, 7);
}

export function CompliancePage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const [month, setMonth] = useState('');
  const data = useQuery({
    queryKey: ['checklist', 'compliance', month],
    queryFn: () => api<Compliance>('GET', `/api/checklist/compliance${month ? `?month=${month}` : ''}`),
    placeholderData: keepPreviousData,
  });
  const shown = data.data?.month ?? month;
  const heading = shown ? new Date(`${shown}-01T12:00:00`).toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' }) : '';

  return (
    <Page wide title={t('checklist.title')}>
      <Tabs permissions={permissions} current="/checklist/compliance" />
      <Problem error={data.error} />
      {data.data && data.data.templates.length === 0 && <EmptyState text={t('checklist.noSchedule')} />}
      {data.data && data.data.templates.length > 0 && (
        <>
          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={() => setMonth(shift(shown, -1))}>{t('checklist.previous')}</Button>
            <h2 className="min-w-40 text-center font-semibold capitalize">{heading}</h2>
            <Button variant="secondary" onClick={() => setMonth(shift(shown, 1))}>{t('checklist.next')}</Button>
          </div>
          <p className="text-sm opacity-80">{t('checklist.calendarHelp')}</p>
          <Boxes name="checklist.compliance" className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {data.data.templates.map((template) => (
            <Card key={template.id} title={template.name}>
              <p className="text-sm">{t('checklist.last30', { submitted: template.submitted, expected: template.expected })}</p>
              <ol className="grid grid-cols-7 gap-1 text-center text-sm">
                {(t('checklist.weekdays', { returnObjects: true }) as string[]).map((name) => <li key={name} className="text-xs font-medium opacity-70">{name}</li>)}
                {Array.from({ length: new Date(`${shown}-01T12:00:00Z`).getUTCDay() }, (_, blank) => <li key={`blank-${blank}`} aria-hidden />)}
                {Object.entries(template.days).map(([day, state]) => (
                  <li key={day} className={`rounded p-1 ${CELL[state]} ${day === data.data.today ? 'outline-2 outline-brand' : ''}`} title={`${day}: ${t(`checklist.dayState.${state}`)}`}>
                    {state === 'submitted'
                      ? <Link to="/checklist/history" search={{ from: day, to: day, template: template.id } as never} className="block font-semibold underline">{Number(day.slice(8))}<span className="block" aria-label={t(`checklist.dayState.${state}`)}>{MARK[state]}</span></Link>
                      : <><span>{Number(day.slice(8))}</span><span className="block" aria-label={t(`checklist.dayState.${state}`)}>{MARK[state] || '\u00a0'}</span></>}
                  </li>
                ))}
              </ol>
              <p className="text-xs opacity-80">{(['submitted', 'missed', 'pending'] as const).map((state) => `${MARK[state]} ${t(`checklist.dayState.${state}`)}`).join('   ')}</p>
            </Card>
          ))}
          </Boxes>
        </>
      )}
    </Page>
  );
}
