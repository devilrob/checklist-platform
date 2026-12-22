import { ACTION_PRIMARY, api, Button, EmptyState, Page, Table } from '@platform/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RequestList } from '../model.js';
import { Badge, ModeBanner, Problem, Tabs, useConfig, when } from './common.js';

export function ListPage({ permissions }: { permissions: string[] }) {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const config = useConfig();
  const list = useQuery({ queryKey: ['provisioning', 'list', page], queryFn: () => api<RequestList>('GET', `/api/provisioning/requests?page=${page}`), placeholderData: keepPreviousData, refetchInterval: 10_000 });
  const last = Math.max(1, Math.ceil((list.data?.total ?? 0) / (list.data?.pageSize ?? 1)));
  return (
    <Page title={t('provisioning.title')}>
      <Tabs permissions={permissions} current="/provisioning" />
      {config.data && <ModeBanner mode={config.data.mode} />}
      <Problem error={list.error} />
      {list.data && list.data.items.length === 0 && (
        <EmptyState text={t('provisioning.empty')} action={permissions.includes('provisioning.create') ? <Link to="/provisioning/new" className={ACTION_PRIMARY}>{t('provisioning.new')}</Link> : undefined} />
      )}
      {list.data && list.data.items.length > 0 && (
        <>
          <Table headings={[t('provisioning.user'), t('provisioning.address'), t('provisioning.status'), t('provisioning.pending'), t('provisioning.by'), t('provisioning.date')]}>
            {list.data.items.map((item) => (
              <tr key={item.id}>
                <td><Link to="/provisioning/$id" params={{ id: item.id }} className="underline">{item.displayName}</Link>{item.imported && <span className="opacity-70"> · {t('provisioning.imported')}</span>}</td>
                <td>{item.upn}</td>
                <td><Badge state={item.status} label={t(`provisioning.statuses.${item.status}`)} />{item.simulated && <span className="opacity-70"> · {t('provisioning.simulatedTag')}</span>}</td>
                <td>{item.open || '—'}</td>
                <td>{item.actor}</td>
                <td>{when(item.at, i18n.language)}</td>
              </tr>
            ))}
          </Table>
          <div className="flex items-center gap-3">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('provisioning.previous')}</Button>
            <span className="text-sm">{page} / {last}</span>
            <Button variant="secondary" disabled={page >= last} onClick={() => setPage(page + 1)}>{t('provisioning.next')}</Button>
          </div>
        </>
      )}
    </Page>
  );
}
