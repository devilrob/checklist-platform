import { ACTION_PRIMARY, api, ChoiceTile, EmptyState, type IconName, Page } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { type ArticleList, type ArticleSummary, PAGE_SIZE, PENDING, type Pending, type PendingCounts } from '../article.js';
import { Pager, Problem, type Rights, Tabs, useDates, useTerms } from './common.js';
import { Row, ROWS } from './list.js';

const ICONS: Record<Pending, IconName> = { ready: 'check', drafts: 'reports', review: 'calendar', unhelpful: 'help' };

function List({ what }: { what: Pending }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { day, date } = useDates();
  const terms = useTerms().data ?? [];
  const page = Number((useSearch({ strict: false }) as { page?: string }).page ?? 0) || 0;
  const list = useQuery({
    queryKey: ['kb', 'waiting', what, page],
    queryFn: () => api<ArticleList>('GET', `/api/knowledge/articles?pending=${what}&page=${page}`),
    placeholderData: keepPreviousData,
  });
  const note = (article: ArticleSummary) => (what === 'review' && article.reviewDue
    ? t('kb.dueSince', { date: date(article.reviewDue) })
    : t('kb.updatedBy', { date: day(article.updatedAt), who: article.updatedBy }));
  return (
    <section aria-label={t(`kb.pending.${what}`)} className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">{t(`kb.pending.${what}`)}</h2>
        <p className="text-sm opacity-80">{t(`kb.pendingHelp.${what}`)}</p>
      </div>
      <Problem error={list.error} />
      {!!list.data?.items.length && <ul className={ROWS}>{list.data.items.map((article) => <Row key={article.id} article={article} terms={terms}>{note(article)}</Row>)}</ul>}
      {list.data && <Pager page={page} total={list.data.total} pageSize={PAGE_SIZE} onPage={(next) => void navigate({ to: '/knowledge/pending', search: { do: what, page: next } as never, replace: true })} />}
    </section>
  );
}

export function PendingPage({ rights }: { rights: Rights }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const asked = (useSearch({ strict: false }) as { do?: string }).do;
  const counts = useQuery({ queryKey: ['kb', 'pending'], queryFn: () => api<PendingCounts>('GET', '/api/knowledge/pending'), refetchInterval: 60_000 });
  const { data } = counts;
  const shown = PENDING.filter((what) => rights.publish || what === 'ready' || what === 'drafts');
  const what = shown.find((entry) => entry === asked) ?? shown.find((entry) => data && data[entry] > 0) ?? 'ready';
  const nothing = data && shown.every((entry) => data[entry] === 0);
  return (
    <Page wide title={t('kb.title')}>
      <Tabs rights={rights} current="/knowledge/pending" />
      <Problem error={counts.error} />
      {nothing && <EmptyState text={t('kb.nothingPending')} action={<Link to="/knowledge/new" className={ACTION_PRIMARY}>{t('kb.new')}</Link>} />}
      {data && !nothing && (
        <>
          <div role="group" aria-label={t('kb.tabs.pending')} className={`grid gap-3 sm:grid-cols-2 ${rights.publish ? 'xl:grid-cols-4' : ''}`}>
            {shown.map((entry) => (
              <ChoiceTile key={entry} icon={ICONS[entry]} pressed={entry === what} onClick={() => void navigate({ to: '/knowledge/pending', search: { do: entry } as never, replace: true })}>
                <strong className="block">{t(`kb.pending.${entry}`)}</strong>
                <span className="text-sm">{data[entry] ? t('kb.results', { count: data[entry] }) : t('kb.noneLeft')}</span>
              </ChoiceTile>
            ))}
          </div>
          {data[what] > 0 ? <List key={what} what={what} /> : <p>{t('kb.pendingNone')}</p>}
        </>
      )}
    </Page>
  );
}
