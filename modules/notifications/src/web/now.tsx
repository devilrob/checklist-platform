import { ACTION_PRIMARY, api, ChoiceTile, EmptyState, Notice, Page } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { NowRow } from '../model.js';
import { Badge, KIND_ICON, Problem, Standing, Tabs, useConfig, when } from './common.js';
import { NoticeWork } from './notice.js';

interface Now { items: NowRow[]; open: number }

function Board({ data, me }: { data: Now; me: { id: string; permissions: string[] } }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const zone = useConfig().data?.zone;
  const asked = (useSearch({ strict: false }) as { n?: string }).n;
  // Picked once: what changes behind must not take away the notice being written about.
  const [first] = useState(data.items[0]!.id);
  // The one chosen stays below after it is finished, so that what was just done is seen.
  const id = asked ?? first;
  const note = (item: NowRow) => (item.scheduledFor ? t('notifications.goesOut', { when: when(item.scheduledFor, i18n.language, zone) }) : t('notifications.lastNews', { at: when(item.lastNews, i18n.language, zone) }));
  return (
    <>
      <div role="group" aria-label={t('notifications.choose')} className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]">
        {data.items.map((item) => (
          <ChoiceTile key={item.id} icon={KIND_ICON[item.type]} pressed={item.id === id} onClick={() => void navigate({ to: '/notifications', search: { n: item.id } as never, replace: true })}>
            <strong className="block break-words">{item.title}</strong>
            <span className="mt-1 flex flex-wrap items-center gap-2 text-sm"><Standing item={item} />{item.attention.map((what) => <Badge key={what} state="failed" label={t(`notifications.attention.${what}`)} />)}</span>
            <span className="mt-1 block text-sm">{note(item)}</span>
          </ChoiceTile>
        ))}
      </div>
      {data.open > data.items.filter((item) => item.open).length && <Notice tone="info">{t('notifications.moreOpen', { count: data.open })} <Link to="/notifications/history" search={{ state: 'open' } as never} className="font-medium underline">{t('notifications.seeAll')}</Link></Notice>}
      <NoticeWork key={id} id={id} me={me} />
    </>
  );
}

export function NowPage({ me }: { me: { id: string; permissions: string[] } }) {
  const { t } = useTranslation();
  const now = useQuery({ queryKey: ['notifications', 'now'], queryFn: () => api<Now>('GET', '/api/notifications/now'), refetchInterval: 15_000 });
  const asked = (useSearch({ strict: false }) as { n?: string }).n;
  const canSend = me.permissions.includes('notifications.send');
  const empty = now.data?.items.length === 0;
  return (
    <Page wide title={t('notifications.title')}>
      <Tabs permissions={me.permissions} current="/notifications" />
      <Problem error={now.error} />
      {empty && <EmptyState text={t('notifications.nothingOpen')} action={canSend ? <Link to="/notifications/new" className={ACTION_PRIMARY}>{t('notifications.new')}</Link> : undefined} />}
      {empty && asked && <NoticeWork key={asked} id={asked} me={me} />}
      {now.data && !empty && <Board data={now.data} me={me} />}
    </Page>
  );
}
