import { api, Tile, TileGap } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { RequestsNow } from '../model.js';

export function Widget() {
  const { t } = useTranslation();
  const now = useQuery({ queryKey: ['home', 'provisioning'], queryFn: () => api<RequestsNow>('GET', '/api/provisioning/now'), refetchInterval: 60_000 });
  if (!now.data) return <TileGap href="/provisioning" title={t('provisioning.widget.title')} failed={now.isError} />;
  const { items, more } = now.data;
  const look = items.filter((item) => item.attention.length > 0).length;
  return (
    <Tile href="/provisioning" title={t('provisioning.widget.title')} tone={look > 0 ? 'bad' : items.length > 0 ? 'warn' : 'good'} value={`${items.length}${more ? '+' : ''}`}
      state={t(items.length === 0 ? 'provisioning.widget.none' : 'provisioning.widget.open')} {...(look > 0 && { note: t('provisioning.widget.look', { count: look }) })} />
  );
}
