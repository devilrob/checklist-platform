import { api, Button, Card, Field, Page, Select } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { type ArticleList, PAGE_SIZE, SEVERITIES, STATUSES } from '../article.js';
import { Badge, Highlight, Problem, type Rights, termLabel, termOptions, useTerms } from './common.js';

type Filters = Partial<Record<'q' | 'category' | 'system' | 'severity' | 'status' | 'tag' | 'review' | 'sort' | 'page', string>>;

export function ListPage({ rights }: { rights: Rights }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // The filters live in the address, so a search can be shared and the back button works.
  const raw = useSearch({ strict: false }) as Record<string, unknown>;
  const filters = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value)])) as Filters;
  const set = (changes: Filters) => {
    const next = Object.fromEntries(Object.entries({ ...filters, page: '', ...changes }).filter(([, value]) => value));
    void navigate({ to: '/knowledge', search: next as never, replace: true });
  };
  const terms = useTerms().data ?? [];
  const query = new URLSearchParams(filters as Record<string, string>).toString();
  const list = useQuery({
    queryKey: ['kb', 'list', query],
    queryFn: () => api<ArticleList>('GET', `/api/knowledge/articles?${query}`),
    placeholderData: keepPreviousData,
  });
  const page = Number(filters.page ?? 0);
  const filtered = Object.keys(filters).some((key) => key !== 'page' && key !== 'sort');

  const choose = (label: string, key: keyof Filters, options: { value: string; label: string }[]) => (
    <Select label={label} value={filters[key] ?? ''} onChange={(e) => set({ [key]: e.target.value })}>
      <option value="">{t('kb.any')}</option>
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </Select>
  );
  const fromTerms = (kind: 'category' | 'system') => termOptions(terms, kind).map((term) => ({ value: term.id, label: term.label }));

  return (
    <Page title={t('kb.title')}>
      <div className="flex flex-wrap items-end gap-2">
        <div className="grow"><Field label={t('kb.search')} type="search" value={filters.q ?? ''} onChange={(e) => set({ q: e.target.value })} /></div>
        {rights.write && <Link to="/knowledge/new" className="rounded-md bg-brand px-3 py-2 text-sm font-medium text-white">{t('kb.new')}</Link>}
        {rights.write && <Link to="/knowledge/manage" className="px-2 py-2 text-sm underline">{t('kb.manage')}</Link>}
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {choose(t('kb.category'), 'category', fromTerms('category'))}
        {choose(t('kb.system'), 'system', fromTerms('system'))}
        {choose(t('kb.severity'), 'severity', SEVERITIES.filter(Boolean).map((value) => ({ value, label: t(`kb.severities.${value}`) })))}
        {choose(t('kb.tag'), 'tag', (list.data?.tags ?? []).map((value) => ({ value, label: value })))}
        {rights.write && choose(t('kb.status'), 'status', STATUSES.map((value) => ({ value, label: t(`kb.statuses.${value}`) })))}
        <Select label={t('kb.order')} value={filters.sort ?? ''} onChange={(e) => set({ sort: e.target.value })}>
          <option value="">{t('kb.recent')}</option>
          <option value="views">{t('kb.views')}</option>
        </Select>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={filters.review === 'due'} onChange={(e) => set({ review: e.target.checked ? 'due' : '' })} />
          {t('kb.reviewDue')}
        </label>
        {filtered && <Button variant="secondary" onClick={() => void navigate({ to: '/knowledge' })}>{t('kb.clear')}</Button>}
        <span role="status">{list.data && t('kb.results', { count: list.data.total })}</span>
      </div>

      <Problem error={list.error} />
      {list.data?.total === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
          <span aria-hidden="true" className="text-3xl">📚</span>
          <p>{t(filtered ? 'kb.noMatch' : 'kb.empty')}</p>
          {!filtered && rights.write && <Link to="/knowledge/new" className="rounded-md bg-brand px-3 py-2 text-sm font-medium text-white">{t('kb.new')}</Link>}
        </div>
      )}
      {list.data?.items.map((article) => (
        <Card key={article.id}>
          <h2 className="text-base font-semibold">
            <Link to={`/knowledge/${article.id}`} className="hover:underline"><Highlight text={article.title} query={filters.q ?? ''} /></Link>
          </h2>
          <p className="text-sm"><Highlight text={article.snippet} query={filters.q ?? ''} /></p>
          <div className="flex flex-wrap gap-2">
            {article.status !== 'published' && <Badge>{t(`kb.statuses.${article.status}`)}</Badge>}
            {article.severity && <Badge alert={article.severity === 'Critical' || article.severity === 'High'}>{t(`kb.severities.${article.severity}`)}</Badge>}
            {article.categoryId && <Badge>{termLabel(terms, article.categoryId)}</Badge>}
            {article.needsReview && <Badge alert>{t('kb.needsReview')}</Badge>}
            {article.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
          </div>
        </Card>
      ))}
      {list.data && list.data.total > PAGE_SIZE && (
        <div className="flex gap-2">
          <Button variant="secondary" disabled={page === 0} onClick={() => set({ page: String(page - 1) })}>{t('kb.previous')}</Button>
          <Button variant="secondary" disabled={(page + 1) * PAGE_SIZE >= list.data.total} onClick={() => set({ page: String(page + 1) })}>{t('kb.next')}</Button>
        </div>
      )}
    </Page>
  );
}
