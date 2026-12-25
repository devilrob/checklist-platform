import { ACTION_PRIMARY, api, ChoiceTile, EmptyState, Notice, Page } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RequestsNow } from '../model.js';
import { Badge, type Me, ModeBanner, Problem, Tabs, useConfig, useWhen } from './common.js';
import { RequestWork } from './request.js';

function Board({ data, id }: { data: RequestsNow; id: string | null }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const when = useWhen();
  return (
    <>
      <div role="group" aria-label={t('provisioning.choose')} className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]">
        {data.items.map((item) => (
          <ChoiceTile key={item.id} icon="userPlus" pressed={item.id === id} onClick={() => void navigate({ to: '/provisioning', search: { r: item.id } as never, replace: true })}>
            <strong className="block break-words">{item.displayName}</strong>
            <span className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              {/* What went wrong says more than the state. */}
              {item.attention.length === 0 && <Badge state={item.open > 0 ? 'waiting' : item.status} label={item.open > 0 ? t('provisioning.groupsWaiting', { count: item.open }) : t(`provisioning.statuses.${item.status}`)} />}
              {item.attention.map((what) => <Badge key={what} state={what === 'password' || what === 'cloud_paused' ? 'attention' : 'failed'} label={t(`provisioning.attention.${what}`)} />)}
            </span>
            <span className="mt-1 block text-sm">{t('provisioning.askedBy', { who: item.actor, when: when(item.at) })}</span>
          </ChoiceTile>
        ))}
      </div>
      {data.more && <Notice tone="info">{t('provisioning.moreNow')} <Link to="/provisioning/history" className="font-medium underline">{t('provisioning.history')}</Link></Notice>}
    </>
  );
}

export function NowPage({ me }: { me: Me }) {
  const { t } = useTranslation();
  const config = useConfig();
  const now = useQuery({ queryKey: ['provisioning', 'now'], queryFn: () => api<RequestsNow>('GET', '/api/provisioning/now'), refetchInterval: 15_000 });
  const asked = (useSearch({ strict: false }) as { r?: string }).r;
  // Picked once: what changes behind must not take away the person being worked on, not even when nothing is left for them.
  const [first, setFirst] = useState<string | null>(null);
  if (!first && now.data?.items[0]) setFirst(now.data.items[0].id);
  const id = asked ?? first;
  const canCreate = me.permissions.includes('provisioning.create');
  const empty = now.data?.items.length === 0;
  return (
    <Page wide title={t('provisioning.title')}>
      <Tabs permissions={me.permissions} current="/provisioning" />
      {config.data && <ModeBanner mode={config.data.mode} />}
      <Problem error={now.error} />
      {empty && !id && <EmptyState text={t('provisioning.nothingNow')} action={canCreate ? <Link to="/provisioning/new" className={ACTION_PRIMARY}>{t('provisioning.new')}</Link> : undefined} />}
      {now.data && !empty && <Board data={now.data} id={id} />}
      {now.data && id && <RequestWork key={id} id={id} me={me} />}
    </Page>
  );
}
