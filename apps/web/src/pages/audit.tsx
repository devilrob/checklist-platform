import type { AuditRow } from '@platform/contracts';
import { api, Button, Card, Page, Table } from '@platform/ui';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';

export function AuditPage() {
  const { t, i18n } = useTranslation();
  const events = useInfiniteQuery({
    queryKey: ['audit'],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api<AuditRow[]>('GET', `/api/audit?before=${pageParam}`),
    getNextPageParam: (page) => (page.length === 50 ? page.at(-1)?.id : undefined),
  });
  return (
    <Page title={t('nav.audit')}>
      <Card>
        <ErrorNotice error={events.error} />
        <Table headings={[t('audit.when'), t('audit.who'), t('audit.action'), t('audit.target')]}>
          {events.data?.pages.flat().map((event) => (
            <tr key={event.id}>
              <td className="whitespace-nowrap">{new Date(event.at).toLocaleString(i18n.language)}</td>
              <td>{event.actor}</td>
              <td title={event.requestId}>{event.action}</td>
              <td>{event.target}</td>
            </tr>
          ))}
        </Table>
        {events.hasNextPage && <Button variant="secondary" onClick={() => void events.fetchNextPage()}>{t('common.more')}</Button>}
      </Card>
    </Page>
  );
}
