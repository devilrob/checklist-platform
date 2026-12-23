import { ACTION_PRIMARY, ACTION_SECONDARY, api, Badge, Button, EmptyState, Field, FilterFold, Icon, Notice, Page, Select, Table } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { issuesOf } from '../issues.js';
import { type Asset, type AssetPage, EXPECTED_COLUMNS, ISSUES, type Issue, type Kind, kindOf, KINDS, SOURCES, type SourceKey } from '../model.js';
import { Problem, Tabs } from './common.js';
import { DevicePanel, KIND_ICONS, useIssueNames } from './device.js';
import { Steps } from './steps.js';

const CODES: Record<SourceKey, string> = { ad: 'AD', locationLogic: 'LL', manageEngine: 'ME', intune: 'IN', sophos: 'SO', defender: 'DE' };
const CHIPS = {
  yes: 'bg-blue-100 font-bold text-blue-900 dark:bg-blue-950 dark:text-blue-100', old: 'bg-amber-100 font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-100',
  missing: 'border-2 border-dashed border-amber-700 font-bold text-amber-900 dark:border-amber-400 dark:text-amber-200', no: 'text-slate-600 dark:text-slate-400',
};

/** Which systems know the device, one mark each; the words are there for who cannot see the mark. */
function Systems({ asset }: { asset: Asset }) {
  const { t } = useTranslation();
  return (
    <ul className="flex gap-1">
      {SOURCES.map((source) => {
        const seen = asset.presence[source];
        const state = seen ? (seen.stale ? 'old' : 'yes') : asset.missing.includes(source === 'sophos' || source === 'defender' ? 'mdr' : source) ? 'missing' : 'no';
        const words = `${t(`inventory.sources.${source}`)}: ${t(`inventory.chips.${state}`)}`;
        return <li key={source} title={words} className={`flex h-6 w-7 items-center justify-center rounded text-[11px] ${CHIPS[state]}`}><span aria-hidden="true">{CODES[source]}</span><span className="sr-only">{words}</span></li>;
      })}
    </ul>
  );
}

type View = '' | 'any' | Issue;
const EMPTY = { q: '', source: '', missing: '', issue: '' as View, kind: '' as Kind | '' };

export function InventoryPage({ permissions }: { permissions: string[] }) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState({ ...EMPTY, issue: 'any' as View });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const names = useIssueNames();
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString();
  const assets = useQuery({ queryKey: ['inventory', 'assets', query, page], queryFn: () => api<AssetPage & { empty: SourceKey[] }>('GET', `/api/inventory/assets?${query}&page=${page}`), placeholderData: (previous) => previous });
  const change = (changes: Partial<typeof filters>) => { setPage(1); setFilters((current) => ({ ...current, ...changes })); };
  const show = (key: string) => { opener.current = document.activeElement as HTMLElement | null; setOpen(key); };
  const close = () => { setOpen(null); opener.current?.focus(); };
  const data = assets.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const views: [View, string, number][] = data ? [
    ['any', t('inventory.views.any'), data.summary.withIssue],
    ...ISSUES.filter((issue) => data.summary.byIssue[issue] > 0 || filters.issue === issue).map((issue): [View, string, number] => [issue, t(`inventory.issues.${issue}`), data.summary.byIssue[issue]]),
    ['', t('inventory.views.all'), data.summary.devices],
  ] : [];
  const kinds: (Kind | '')[] = data ? ['', ...KINDS.filter((kind) => data.byKind[kind] > 0 || filters.kind === kind)] : [];
  const everyKind = data ? Object.values(data.byKind).reduce((sum, count) => sum + count, 0) : 0;
  return (
    <Page wide title={t('inventory.title')}>
      <Tabs permissions={permissions} current="/inventory" />
      <Steps permissions={permissions} onNote={show} />
      <Problem error={assets.error} />
      {data && data.summary.devices === 0 && <EmptyState text={t('inventory.noDevices')} action={<Link className={ACTION_PRIMARY} to="/inventory/sources">{t('inventory.verdict.see')}</Link>} />}
      {data && data.summary.devices > 0 && (
        <>
          {data.empty.length > 0 && <Notice tone="info">{t('inventory.emptySources', { names: data.empty.map((source) => t(`inventory.sources.${source}`)).join(', ') })}</Notice>}
          <div role="group" aria-label={t('inventory.kind')} className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">
            {kinds.map((kind) => (
              <button
                key={kind} type="button" aria-pressed={filters.kind === kind} onClick={() => change({ kind })}
                className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-left ${filters.kind === kind ? 'border-blue-900 bg-blue-900 text-white' : 'border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'}`}
              >
                <Icon name={kind ? KIND_ICONS[kind] : 'modules'} className="h-7 w-7" />
                <span className="min-w-0"><strong className="block text-xl leading-6">{kind ? data.byKind[kind] : everyKind}</strong> <span className="block text-sm">{t(`inventory.kindNames.${kind || 'all'}`)}</span></span>
              </button>
            ))}
          </div>
          <div className={open ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]' : ''}>
            <section aria-label={t('inventory.devices')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-56 flex-1"><Field type="search" label={t('inventory.search')} placeholder={t('inventory.searchHint')} value={filters.q} onChange={(event) => change({ q: event.target.value, ...(event.target.value ? { issue: '' } : {}) })} /></div>
                <a className={ACTION_SECONDARY} href={`/api/inventory/assets/export.csv?${query}`}>{t('inventory.exportCsv')}</a>
              </div>
              <div role="group" aria-label={t('inventory.views.title')} className="flex flex-wrap gap-2">
                {views.map(([view, label, count]) => (
                  <button
                    key={view} type="button" aria-pressed={filters.issue === view} onClick={() => change({ issue: view })}
                    className={`rounded-full border px-3 py-1.5 text-sm ${filters.issue === view ? 'border-blue-700 bg-blue-100 font-semibold text-blue-900 dark:bg-blue-950 dark:text-blue-100' : 'border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}`}
                  >
                    {label} ({count})
                  </button>
                ))}
              </div>
              <FilterFold label={t('inventory.moreFilters')} active={[filters.source, filters.missing].filter(Boolean).length}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select label={t('inventory.inSource')} value={filters.source} onChange={(event) => change({ source: event.target.value })}>
                    <option value="">{t('inventory.allSources')}</option>
                    {SOURCES.map((source) => <option key={source} value={source}>{t(`inventory.sources.${source}`)}</option>)}
                  </Select>
                  <Select label={t('inventory.gap')} value={filters.missing} onChange={(event) => change({ missing: event.target.value })}>
                    <option value="">{t('inventory.allGaps')}</option>
                    {EXPECTED_COLUMNS.map((column) => <option key={column} value={column}>{t(`inventory.columns.${column}`)}</option>)}
                  </Select>
                </div>
              </FilterFold>
              {data.total === 0 && <EmptyState text={t('inventory.none')} action={<Button variant="secondary" onClick={() => change(EMPTY)}>{t('inventory.showAll')}</Button>} />}
              {data.total > 0 && (
                <>
                  {data.items.length === 0 && <Button variant="secondary" onClick={() => setPage(pages)}>{t('inventory.lastPage')}</Button>}
                  {data.items.length > 0 && (
                    <Table headings={[t('inventory.name'), t('inventory.address'), t('inventory.known'), t('inventory.wrongTitle')]}>
                      {data.items.map((asset) => {
                        const issues = issuesOf(asset);
                        return (
                          <tr key={asset.key} className={asset.key === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                            <td>
                              <span className="flex items-center gap-3">
                                <span title={t(`inventory.kinds.${asset.matrixKey}`)}><Icon name={KIND_ICONS[kindOf(asset)]} className="h-6 w-6" /><span className="sr-only">{t(`inventory.kinds.${asset.matrixKey}`)}</span></span>
                                <span className="min-w-0">
                                  <button type="button" className="font-semibold text-blue-700 underline dark:text-blue-300" aria-expanded={asset.key === open} onClick={() => show(asset.key)}>{asset.name}</button>
                                  {asset.user && <span className="block text-xs opacity-80">{asset.user}</span>}
                                </span>
                              </span>
                            </td>
                            <td>{asset.ip || '—'}</td>
                            <td><Systems asset={asset} /></td>
                            <td>{issues.length === 0 ? <Badge tone="ok">{t('inventory.fine')}</Badge> : <ul>{issues.map((issue) => <li key={issue} className="font-medium text-amber-900 dark:text-amber-200">{t(`inventory.wrong.${issue}`, { names: names(asset, issue) })}</li>)}</ul>}</td>
                          </tr>
                        );
                      })}
                    </Table>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    {pages > 1 && (
                      <div className="flex items-center gap-3">
                        <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('inventory.previous')}</Button>
                        <span>{t('inventory.page', { page, pages })}</span>
                        <Button variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t('inventory.next')}</Button>
                      </div>
                    )}
                    <p className="text-xs opacity-80">{t('inventory.legend')}</p>
                  </div>
                </>
              )}
            </section>
            {open && <DevicePanel key={open} assetKey={open} canWrite={permissions.includes('inventory.notes.write')} onClose={close} />}
          </div>
        </>
      )}
    </Page>
  );
}
