import { api, Tile, TileGap } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { NowRow } from '../model.js';

export function Widget() {
  const { t } = useTranslation();
  const data = useQuery({ queryKey: ['home', 'notifications'], queryFn: () => api<{ items: NowRow[]; open: number }>('GET', '/api/notifications/now'), refetchInterval: 60_000 });
  if (!data.data) return <TileGap href="/notifications" title={t('notifications.widget.title')} failed={data.isError} />;
  const { open, items } = data.data;
  const look = items.filter((item) => item.attention.length > 0).length;
  return (
    <Tile href="/notifications" title={t('notifications.widget.title')} tone={look > 0 ? 'bad' : open > 0 ? 'warn' : 'good'} value={String(open)}
      state={open === 0 ? t('notifications.widget.none') : t('notifications.widget.open')} {...(look > 0 && { note: t('notifications.widget.look', { count: look }) })} />
  );
}
