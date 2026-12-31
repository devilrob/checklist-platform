import { ACTION_PRIMARY, ACTION_SECONDARY, api, Badge, Boxes, Button, ChoiceTile, EmptyState, Field, FilterFold, Icon, Notice, Page, Pill, Select, Split, Table } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { issuesOf } from '../issues.js';
import { type Asset, type AssetPage, gapsOf, ISSUES, type Issue, type Kind, kindOf, KINDS, SOURCES, type SourceKey } from '../model.js';
import { Pager, Problem, Tabs } from './common.js';
import { DevicePanel, KIND_ICONS, useIssueNames } from './device.js';
import { Steps } from './steps.js';

const CODES: Record<SourceKey, string> = { ad: 'AD', locationLogic: 'LL', manageEngine: 'ME', intune: 'IN', sophos: 'SO', defender: 'DE' };
const CHIPS = {
  yes: 'bg-blue-100 font-bold text-blue-900 dark:bg-blue-950 dark:text-blue-100', old: 'bg-amber-100 font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-100',
  missing: 'border-2 border-dashed border-amber-700 font-bold text-amber-900 dark:border-amber-400 dark:text-amber-200', no: 'text-slate-600 dark:text-slate-400',
};

/** The systems worth showing: with the list kept here, this application takes the place of Location Logic. */
const systemsOf = (alone: boolean) => [...(alone ? ['register' as const] : []), ...SOURCES.filter((source) => !(alone && source === 'locationLogic'))];

/** Which systems know the device, one mark each; the words are there for who cannot see the mark. */
function Systems({ asset, alone }: { asset: Asset; alone: boolean }) {
  const { t } = useTranslation();
  return (
    <ul className="flex gap-1">
      {systemsOf(alone).map((source) => {
        const seen = source === 'register' ? asset.deviceId && { stale: false } : asset.presence[source];
        const state = seen ? (seen.stale ? 'old' : 'yes') : asset.missing.includes(source === 'sophos' || source === 'defender' ? 'mdr' : source) ? 'missing' : 'no';
        const words = `${t(`inventory.sources.${source}`)}: ${t(`inventory.chips.${state}`)}`;
        return <li key={source} title={words} className={`flex h-6 min-w-7 items-center px-1 justify-center rounded text-[11px] ${CHIPS[state]}`}><span aria-hidden="true">{source === 'register' ? 'APP' : CODES[source]}</span><span className="sr-only">{words}</span></li>;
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
  const assets = useQuery({ queryKey: ['inventory', 'assets', query, page], queryFn: () => api<AssetPage>('GET', `/api/inventory/assets?${query}&page=${page}`), placeholderData: (previous) => previous });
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
      <Problem error={assets.error} />
      <Boxes name="inventory.devices">
      <Steps permissions={permissions} onNote={show} />
      {data && data.summary.devices === 0 && <EmptyState text={t('inventory.noDevices')} action={<Link className={ACTION_PRIMARY} to="/inventory/sources">{t('inventory.verdict.see')}</Link>} />}
      {data && data.summary.devices > 0 && data.empty.length > 0 && <Notice tone="info">{t('inventory.emptySources', { names: data.empty.map((source) => t(`inventory.sources.${source}`)).join(', ') })}</Notice>}
      {data && data.summary.devices > 0 && (
          <div role="group" aria-label={t('inventory.kind')} className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">
            {kinds.map((kind) => (
              <ChoiceTile key={kind} icon={kind ? KIND_ICONS[kind] : 'modules'} pressed={filters.kind === kind} onClick={() => change({ kind })}>
                <strong className="block text-xl leading-6">{kind ? data.byKind[kind] : everyKind}</strong> <span className="block text-sm">{t(`inventory.kindNames.${kind || 'all'}`)}</span>
              </ChoiceTile>
            ))}
          </div>
      )}
      {data && data.summary.devices > 0 && (
          <Split name="inventory.inventory" open={Boolean(open)}>
            <section aria-label={t('inventory.devices')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-56 flex-1"><Field type="search" label={t('inventory.search')} placeholder={t('inventory.searchHint')} value={filters.q} onChange={(event) => change({ q: event.target.value, ...(event.target.value ? { issue: '' } : {}) })} /></div>
                <a className={ACTION_SECONDARY} href={`/api/inventory/assets/export.csv?${query}`}>{t('inventory.exportCsv')}</a>
              </div>
              <div role="group" aria-label={t('inventory.views.title')} className="flex flex-wrap gap-2">
                {views.map(([view, label, count]) => (
                  <Pill key={view} pressed={filters.issue === view} onClick={() => change({ issue: view })}>{label} ({count})</Pill>
                ))}
              </div>
              <FilterFold label={t('inventory.moreFilters')} active={[filters.source, filters.missing].filter(Boolean).length}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select label={t('inventory.inSource')} value={filters.source} onChange={(event) => change({ source: event.target.value })}>
                    <option value="">{t('inventory.allSources')}</option>
                    {systemsOf(data.alone).map((source) => <option key={source} value={source}>{t(`inventory.sources.${source}`)}</option>)}
                  </Select>
                  <Select label={t('inventory.gap')} value={filters.missing} onChange={(event) => change({ missing: event.target.value })}>
                    <option value="">{t('inventory.allGaps')}</option>
                    {gapsOf(data.alone).map((column) => <option key={column} value={column}>{t(`inventory.columns.${column}`)}</option>)}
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
                                <span title={t(`inventory.kinds.${asset.matrixKey}`)}><Icon name={asset.icon ?? KIND_ICONS[kindOf(asset)]} className="h-6 w-6" /><span className="sr-only">{t(`inventory.kinds.${asset.matrixKey}`)}</span></span>
                                <span className="min-w-0">
                                  <button type="button" className="font-semibold text-blue-700 underline dark:text-blue-300" aria-expanded={asset.key === open} onClick={() => show(asset.key)}>{asset.name}</button>
                                  {asset.deviceId && !data.alone && <> <Badge tone="neutral">{t('inventory.here')}</Badge></>}
                                  {asset.deletedAt && <> <Badge tone="warn">{t('inventory.deletedHere')}</Badge></>}
                                  {asset.user && <span className="block text-xs opacity-80">{asset.user}</span>}
                                </span>
                              </span>
                            </td>
                            <td>{asset.ip || '—'}</td>
                            <td><Systems asset={asset} alone={data.alone} /></td>
                            <td>{issues.length === 0 ? <Badge tone="ok">{t('inventory.fine')}</Badge> : <ul>{issues.map((issue) => <li key={issue} className="font-medium text-amber-900 dark:text-amber-200">{t(`inventory.wrong.${issue}`, { names: names(asset, issue) })}</li>)}</ul>}</td>
                          </tr>
                        );
                      })}
                    </Table>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    <Pager page={page} pages={pages} onPage={setPage} />
                    <p className="text-xs opacity-80">{t(data.alone ? 'inventory.legendApp' : 'inventory.legendLL')} {t('inventory.legend')}</p>
                  </div>
                </>
              )}
            </section>
            {open && <DevicePanel key={open} assetKey={open} canWrite={permissions.includes('inventory.notes.write')} canApprove={permissions.includes('inventory.notes.approve')} canRegister={permissions.includes('inventory.devices.write')} onClose={close} />}
          </Split>
      )}
      </Boxes>
    </Page>
  );
}
