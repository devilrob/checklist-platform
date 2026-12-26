import type { AuditRow } from '@platform/contracts';
import { api, Button, Card, EmptyState, Field, Page, Select, Table, useSettled } from '@platform/ui';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useActionText } from '../action-text.js';
import { ErrorNotice } from '../forms.js';

export function AuditPage() {
  const { t, i18n } = useTranslation();
  const actionText = useActionText();
  const [filter, setFilter] = useState({ area: '', actor: '', since: '' });
  const set = (change: Partial<typeof filter>) => setFilter((current) => ({ ...current, ...change }));
  const settled = useSettled(filter);
  const events = useInfiniteQuery({
    queryKey: ['audit', settled],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const { area, actor, since } = settled;
      return api<AuditRow[]>('GET', `/api/audit?${new URLSearchParams({ ...(area && { action: area }), ...(actor && { actor }), ...(since && { since }), before: String(pageParam) })}`);
    },
    getNextPageParam: (page) => (page.length === 50 ? page.at(-1)?.id : undefined),
  });
  // "alert" and "alerts" read the same, and the start of the first finds both.
  const areas = Object.entries(t('actions.areas', { returnObjects: true }) as Record<string, string>).filter(([key]) => key !== 'alerts').sort((one, other) => one[1].localeCompare(other[1], i18n.language));
  const rows = events.data?.pages.flat() ?? [];
  return (
    <Page wide title={t('nav.audit')}>
      <p className="text-sm opacity-80">{t('audit.help')}</p>
      <Card>
        <div className="grid gap-3 sm:grid-cols-3">
          <Select label={t('audit.area')} value={filter.area} onChange={(event) => set({ area: event.target.value })}>
            <option value="">{t('audit.all')}</option>
            {areas.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </Select>
          <Field label={t('audit.who')} type="search" placeholder={t('audit.whoHint')} value={filter.actor} onChange={(event) => set({ actor: event.target.value })} />
          <Field label={t('audit.since')} type="date" value={filter.since} onChange={(event) => set({ since: event.target.value })} />
        </div>
        <ErrorNotice error={events.error} />
        {events.data && (rows.length === 0 ? <EmptyState text={t('audit.none')} /> : (
          <Table headings={[t('audit.when'), t('audit.who'), t('audit.action'), t('audit.target')]}>
            {rows.map((event) => (
              <tr key={event.id}>
                <td className="whitespace-nowrap">{new Date(event.at).toLocaleString(i18n.language)}</td>
                <td>{event.actor}</td>
                <td title={`${event.action} · ${event.requestId}`}>{actionText(event.action)}</td>
                <td className="break-all">{event.target}</td>
              </tr>
            ))}
          </Table>
        ))}
        {events.hasNextPage && <Button variant="secondary" busy={events.isFetchingNextPage} onClick={() => void events.fetchNextPage()}>{t('common.more')}</Button>}
      </Card>
    </Page>
  );
}
