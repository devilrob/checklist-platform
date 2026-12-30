import { EmptyState, Field, Icon, Page, Pill, Table, Split } from '@platform/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, CheckNotices, type Item, itemsOf, KIND_ICON, Problem, standingOf, Tabs, useDevices, useIssueText, useOverview, when } from './common.js';
import { DevicePanel, useOpen } from './device.js';

const VIEWS = ['all', 'problems', 'switch', 'firewall', 'power', 'excluded'] as const;
type View = (typeof VIEWS)[number];
const inView = (item: Item, view: View) =>
  view === 'all' || (view === 'problems' ? item.attention.length > 0 : view === 'power' ? item.kind === 'pdu' || item.kind === 'ups' : item.kind === view);
/** More rows than this make the page slow; the search finds the rest. */
const MOST = 500;

export function DevicesPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const text = useIssueText();
  const list = useDevices();
  const overview = useOverview();
  const { open, show } = useOpen('/network/devices');
  const [search, setSearch] = useState('');
  const [view, setView] = useState<View>('all');
  const items = list.data ? itemsOf(list.data.devices, overview.data) : [];
  const wanted = search.trim().toLowerCase();
  const rows = items.filter((item) => inView(item, view) && `${item.name} ${item.hostname} ${item.ip ?? ''} ${item.location}`.toLowerCase().includes(wanted));
  return (
    <Page wide title={t('network.title')}>
      <Tabs permissions={permissions} current="/network/devices" />
      <Problem error={list.error ?? overview.error} />
      {overview.data && <CheckNotices overview={overview.data} permissions={permissions} />}
      {list.data && items.length === 0 && <EmptyState text={t('network.noDevices')} />}
      {items.length > 0 && (
        <Split name="network-watch.devices" open={Boolean(open)}>
          <section aria-label={t('network.devices')} className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <Field label={t('network.search')} placeholder={t('network.searchHint')} type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
            <div role="group" aria-label={t('network.show')} className="flex flex-wrap gap-2">
              {VIEWS.map((key) => <Pill key={key} pressed={view === key} onClick={() => setView(key)}>{t(`network.view.${key}`)} ({items.filter((item) => inView(item, key)).length})</Pill>)}
            </div>
            <p className="text-sm opacity-80">
              {rows.length > MOST ? t('network.firstOnes', { shown: MOST, count: rows.length }) : t('network.shown', { count: rows.length })}
              {list.data?.at && ` · ${t('network.listedAt', { at: when(list.data.at, i18n.language) })}`}
            </p>
            {rows.length === 0 && <EmptyState text={t('network.noMatch')} />}
            {rows.length > 0 && (
              <Table headings={[t('network.device'), t('network.status'), t('network.closet'), t('network.ip')]}>
                {rows.slice(0, MOST).map((item) => {
                  const standing = standingOf(item, overview.data);
                  return (
                    <tr key={`${item.key}-${item.hostname}`} className={item.key === open ? 'bg-blue-50 dark:bg-blue-950/50' : undefined}>
                      <td>
                        <span className="flex items-center gap-3">
                          <Icon name={item.kind === 'excluded' ? 'minus' : KIND_ICON[item.kind]} className="h-6 w-6 shrink-0" />
                          <span><button type="button" className="text-left font-semibold break-words text-blue-700 underline dark:text-blue-300" aria-expanded={item.key === open} onClick={() => show(item.key)}>{item.name}</button><span className="block text-xs opacity-80">{t(`network.role.${item.kind}`)}</span></span>
                        </span>
                      </td>
                      <td>
                        <Badge state={standing} label={t(`network.standing.${standing}`)} />
                        <span className="block text-xs opacity-80">{item.attention.length > 0 ? item.attention.flatMap((entry) => entry.issues).map(text).join(' · ') : item.kind === 'excluded' && item.device && t(`network.rule.${item.device.rule}`)}</span>
                      </td>
                      <td>{item.location || '—'}</td>
                      <td>{item.ip ?? '—'}</td>
                    </tr>
                  );
                })}
              </Table>
            )}
          </section>
          {open && <DevicePanel key={open} id={open} permissions={permissions} onClose={() => show('')} />}
        </Split>
      )}
    </Page>
  );
}
