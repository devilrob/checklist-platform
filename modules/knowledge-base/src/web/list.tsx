import { ACTION_PRIMARY, api, Badge, Button, EmptyState, Field, FilterFold, Page, Pill, Select, useSettled } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { type ArticleList, type ArticleSummary, PAGE_SIZE, SEVERITIES, STATUSES, type Term } from '../article.js';
import { Highlight, Pager, Problem, type Rights, State, Tabs, termLabel, termOptions, usesOf, useDates, useTerms } from './common.js';

type Filters = Partial<Record<'q' | 'category' | 'system' | 'severity' | 'status' | 'tag' | 'review' | 'sort' | 'page', string>>;
const FOLDED = ['system', 'severity', 'tag', 'status', 'review', 'sort'] as const;

/** The categories that have something, as buttons; the chosen one shows what is inside it. */
function Categories({ terms, chosen, onChoose }: { terms: Term[]; chosen: string; onChoose: (id: string) => void }) {
  const { t } = useTranslation();
  const current = terms.find((term) => term.id === chosen);
  const top = current?.parentId ?? chosen;
  const row = (parentId: string | null) => terms.filter((term) => term.kind === 'category' && term.parentId === parentId && (usesOf(terms, term.id) > 0 || term.id === chosen || term.id === top));
  const pill = (term: Term, pressed: boolean) => <Pill key={term.id} pressed={pressed} onClick={() => onChoose(term.id)}>{term.name} ({usesOf(terms, term.id)})</Pill>;
  const inside = top ? row(top) : [];
  if (row(null).length === 0) return null;
  return (
    <div role="group" aria-label={t('kb.category')} className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Pill pressed={!chosen} onClick={() => onChoose('')}>{t('kb.all')}</Pill>
        {row(null).map((term) => pill(term, term.id === top))}
      </div>
      {inside.length > 0 && <div className="flex flex-wrap gap-2 border-l-4 border-blue-700 pl-3">{inside.map((term) => pill(term, term.id === chosen))}</div>}
    </div>
  );
}

export function Row({ article, terms, query = '', children }: { article: ArticleSummary; terms: Term[]; query?: string; children?: string }) {
  return (
    <li className="space-y-1.5 p-4">
      <h2 className="text-base font-semibold break-words">
        <Link to={`/knowledge/${article.id}`} className="text-blue-700 underline dark:text-blue-300"><Highlight text={article.title} query={query} /></Link>
      </h2>
      {article.snippet && <p className="text-sm break-words"><Highlight text={article.snippet} query={query} /></p>}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <State article={article} />
        {article.categoryId && <Badge>{termLabel(terms, article.categoryId)}</Badge>}
        {article.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
        {children && <span className="opacity-80">{children}</span>}
      </div>
    </li>
  );
}
export const ROWS = 'divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900';

export function ListPage({ rights }: { rights: Rights }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { day } = useDates();
  // The filters live in the address, so a search can be shared and the back button works.
  const raw = useSearch({ strict: false }) as Record<string, unknown>;
  const filters = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value)])) as Filters;
  const set = (changes: Filters) => {
    const next = Object.fromEntries(Object.entries({ ...filters, page: '', ...changes }).filter(([, value]) => value));
    void navigate({ to: '/knowledge', search: next as never, replace: true });
  };
  const terms = useTerms().data ?? [];
  const query = useSettled(new URLSearchParams(filters as Record<string, string>).toString(), 250);
  const list = useQuery({
    queryKey: ['kb', 'list', query],
    queryFn: () => api<ArticleList>('GET', `/api/knowledge/articles?${query}`),
    placeholderData: keepPreviousData,
  });
  const filtered = Object.keys(filters).some((key) => key !== 'page' && key !== 'sort');

  const choose = (label: string, key: keyof Filters, options: { value: string; label: string }[]) => (
    <Select label={label} value={filters[key] ?? ''} onChange={(event) => set({ [key]: event.target.value })}>
      <option value="">{t('kb.any')}</option>
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </Select>
  );
  const add = rights.write ? <Link to="/knowledge/new" className={ACTION_PRIMARY}>{t('kb.new')}</Link> : undefined;

  return (
    <Page wide title={t('kb.title')} actions={add}>
      <Tabs rights={rights} current="/knowledge" />
      <Field label={t('kb.search')} hint={t('kb.searchHint')} type="search" value={filters.q ?? ''} onChange={(event) => set({ q: event.target.value })} />
      <Categories terms={terms} chosen={filters.category ?? ''} onChoose={(category) => set({ category })} />
      <FilterFold label={t('kb.filters')} active={FOLDED.filter((key) => filters[key]).length}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {choose(t('kb.system'), 'system', termOptions(terms, 'system').map((term) => ({ value: term.id, label: term.label })))}
          {choose(t('kb.severity'), 'severity', SEVERITIES.filter(Boolean).map((value) => ({ value, label: t(`kb.severities.${value}`) })))}
          {choose(t('kb.tag'), 'tag', (list.data?.tags ?? []).map((value) => ({ value, label: value })))}
          {rights.write && choose(t('kb.status'), 'status', STATUSES.map((value) => ({ value, label: t(`kb.states.${value}`) })))}
          {choose(t('kb.review'), 'review', [{ value: 'due', label: t('kb.reviewDue') }])}
          <Select label={t('kb.order')} value={filters.sort ?? ''} onChange={(event) => set({ sort: event.target.value })}>
            <option value="">{t('kb.recent')}</option>
            <option value="views">{t('kb.views')}</option>
          </Select>
        </div>
      </FilterFold>
      <div className="flex min-h-9 flex-wrap items-center gap-3 text-sm">
        <span role="status">{list.data && t('kb.results', { count: list.data.total })}</span>
        {filtered && <Button variant="secondary" onClick={() => void navigate({ to: '/knowledge' })}>{t('kb.clear')}</Button>}
      </div>

      <Problem error={list.error} />
      {list.data?.total === 0 && <EmptyState text={t(filtered ? 'kb.noMatch' : 'kb.empty')} action={add} note={filtered ? t('kb.noMatchNote') : undefined} />}
      {!!list.data?.items.length && (
        <ul className={ROWS}>
          {list.data.items.map((article) => <Row key={article.id} article={article} terms={terms} query={filters.q}>{t('kb.updated', { date: day(article.updatedAt) })}</Row>)}
        </ul>
      )}
      {list.data && <Pager page={Number(filters.page ?? 0) || 0} total={list.data.total} pageSize={PAGE_SIZE} onPage={(page) => set({ page: String(page) })} />}
    </Page>
  );
}
