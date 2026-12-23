import type { AuditRow } from '@platform/contracts';
import { api, Button, Card, Field, Page, Table } from '@platform/ui';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useActionText } from '../action-text.js';
import { ErrorNotice, onSubmit } from '../forms.js';

export function AuditPage() {
  const { t, i18n } = useTranslation();
  const actionText = useActionText();
  const [filter, setFilter] = useState<Record<string, string>>({});
  const query = (extra: string) => `/api/audit?${new URLSearchParams(Object.entries(filter).filter(([, value]) => value !== ''))}${extra}`;
  const events = useInfiniteQuery({
    queryKey: ['audit', filter],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api<AuditRow[]>('GET', query(`&before=${pageParam}`)),
    getNextPageParam: (page) => (page.length === 50 ? page.at(-1)?.id : undefined),
  });
  return (
    <Page title={t('nav.audit')}>
      <Card>
        <form className="flex flex-wrap items-end gap-2" onSubmit={onSubmit((values) => setFilter(values))}>
          <Field label={t('audit.action')} hint={t('audit.actionHint')} name="action" defaultValue={filter.action ?? ''} />
          <Field label={t('audit.who')} name="actor" defaultValue={filter.actor ?? ''} />
          <Field label={t('audit.since')} name="since" type="date" defaultValue={filter.since ?? ''} />
          <Button type="submit">{t('audit.filter')}</Button>
        </form>
        <ErrorNotice error={events.error} />
        <Table headings={[t('audit.when'), t('audit.who'), t('audit.action'), t('audit.target')]}>
          {events.data?.pages.flat().map((event) => (
            <tr key={event.id}>
              <td className="whitespace-nowrap">{new Date(event.at).toLocaleString(i18n.language)}</td>
              <td>{event.actor}</td>
              <td title={`${event.action} · ${event.requestId}`}>{actionText(event.action)}</td>
              <td>{event.target}</td>
            </tr>
          ))}
        </Table>
        {events.hasNextPage && <Button variant="secondary" onClick={() => void events.fetchNextPage()}>{t('common.more')}</Button>}
      </Card>
    </Page>
  );
}
