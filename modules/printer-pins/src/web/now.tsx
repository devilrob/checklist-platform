import { ACTION_PRIMARY, api, Badge, ChoiceTile, EmptyState, Notice, Page } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NOW_LIMIT, type Now, type Pending, PENDING, type Waiting } from '../pin.js';
import { MailMissing, nameOf, Problem, Tabs, useConfig, useMailError } from './common.js';
import { Emails, FileButton, MarkButton, Outcome, SendButton, useWork, type Work } from './do.js';

const ICONS = { printers: 'printer', person: 'users' } as const;

/** Everybody goes in unless they are taken out, so that the usual day is one button. */
function People({ what, waiting, work }: { what: Pending; waiting: Waiting; work: Work }) {
  const { t } = useTranslation();
  const mail = useConfig().data?.mail ?? true;
  const reason = useMailError();
  const [out, setOut] = useState<string[]>([]);
  // Somebody whose email is on its way waits for it.
  const can = waiting.items.filter((user) => what === 'printers' || user.mail !== 'sending');
  const ids = can.filter((user) => !out.includes(user.id)).map((user) => user.id);
  const selection = { ids };
  return (
    <section aria-label={t(`printers.pending.${what}`)} className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h2 className="text-lg font-semibold">{t(`printers.pending.${what}`)}</h2>
        <p className="text-sm opacity-80">{t(`printers.pendingHelp.${what}`)}</p>
      </div>
      {what === 'person' && <MailMissing />}
      <div className="flex flex-wrap items-center gap-2">
        {what === 'printers'
          ? <FileButton main work={work} selection={selection} count={ids.length} />
          : <SendButton work={work} selection={selection} count={ids.length} disabled={!mail} label={t('printers.sendTo', { count: ids.length })} />}
        <MarkButton work={work} selection={selection} count={ids.length} what={what} />
        {what === 'person' && <Emails selection={selection} disabled={ids.length === 0} />}
      </div>
      {can.length > 1 && (
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={ids.length === can.length} onChange={(event) => setOut(event.target.checked ? [] : can.map((user) => user.id))} /> {t('printers.everybody')}
        </label>
      )}
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {waiting.items.map((user) => {
          const waits = !can.includes(user);
          return (
            <li key={user.id} className="flex items-start gap-3 py-2">
              <input
                type="checkbox" className="mt-1.5" aria-label={t('printers.select', { name: nameOf(user) })} disabled={waits} checked={ids.includes(user.id)}
                onChange={(event) => setOut((current) => (event.target.checked ? current.filter((id) => id !== user.id) : [...current, user.id]))}
              />
              <span className="min-w-0 flex-1">
                <Link to="/printers/people" search={{ open: user.id } as never} className="font-semibold break-words text-blue-700 underline dark:text-blue-300">{nameOf(user)}</Link>
                <span className="block text-sm break-words opacity-80">{user.email} · {user.department}</span>
                {what === 'person' && user.mail === 'failed' && <span className="block text-sm break-words">{reason(user.mailError)}</span>}
              </span>
              {what === 'printers' && user.lastExportedAt && <Badge tone="warn">{t('printers.changed')}</Badge>}
              {what === 'person' && user.mail && <Badge tone={user.mail === 'failed' ? 'bad' : 'warn'}>{t(user.mail === 'failed' ? 'printers.mailFailed' : 'printers.mailSending')}</Badge>}
            </li>
          );
        })}
      </ul>
      {waiting.total > waiting.items.length && <Notice tone="info">{t('printers.moreWaiting', { limit: NOW_LIMIT, total: waiting.total })}</Notice>}
    </section>
  );
}

export function NowPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const work = useWork();
  const now = useQuery({ queryKey: ['printers', 'now'], queryFn: () => api<Now>('GET', '/api/printers/now'), refetchInterval: 15_000 });
  const asked = PENDING.find((what) => what === (useSearch({ strict: false }) as { do?: string }).do);
  const { data } = now;
  // Picked once: finishing one list must not jump to the other while its result is being read.
  const [first, setFirst] = useState<Pending | null>(null);
  if (!first && data) { const found = PENDING.find((what) => data[what].total > 0); if (found) setFirst(found); }
  const what = asked ?? first ?? 'printers';
  const left = data ? data.printers.total + data.person.total : 0;
  const add = <Link to="/printers/new" className={ACTION_PRIMARY}>{t('printers.new')}</Link>;
  return (
    <Page wide title={t('printers.title')}>
      <Tabs current="/printers" />
      <Problem error={now.error} />
      {data && left === 0 && <EmptyState text={t(data.people === 0 ? 'printers.empty' : 'printers.nothingNow')} action={add} />}
      {data && left > 0 && (
        <div role="group" aria-label={t('printers.whatIsLeft')} className="grid gap-3 sm:grid-cols-2">
          {PENDING.map((entry) => (
            <ChoiceTile key={entry} icon={ICONS[entry]} pressed={entry === what} onClick={() => void navigate({ to: '/printers', search: { do: entry } as never, replace: true })}>
              <strong className="block">{t(`printers.pending.${entry}`)}</strong>
              <span className="text-sm">{data[entry].total ? t('printers.people', { count: data[entry].total }) : t('printers.nobodyLeft')}</span>
            </ChoiceTile>
          ))}
        </div>
      )}
      <Outcome work={work} />
      {data && data[what].total > 0 && <People key={what} what={what} waiting={data[what]} work={work} />}
      {data && left > 0 && data[what].total === 0 && <p>{t(`printers.pendingNone.${what}`)}</p>}
    </Page>
  );
}
