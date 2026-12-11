import type { Analytics } from '../analytics.js';
import { api, Tile } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BUCKETS } from '../model.js';

export function Widget() {
  const { t } = useTranslation();
  const data = useQuery({ queryKey: ['home', 'inventory'], queryFn: () => api<Analytics>('GET', '/api/inventory/vulnerabilities/analytics'), refetchInterval: 60_000 });
  if (!data.data) return null;
  const last = data.data.trend.at(-1);
  if (!last) return <Tile href="/inventory/vulnerabilities" title={t('inventory.widget.title')} value="—" state={t('inventory.widget.none')} />;
  const open = BUCKETS.reduce((sum, bucket) => sum + last[bucket], 0);
  const overdue = BUCKETS.reduce((sum, bucket) => sum + data.data.sla[bucket].overdue, 0);
  const tone = last.critical > 0 || overdue > 0 ? 'bad' : last.high > 0 ? 'warn' : 'good';
  return (
    <Tile href="/inventory/vulnerabilities" title={t('inventory.widget.title')} tone={tone} value={String(open)}
      state={overdue > 0 ? t('inventory.widget.overdue', { count: overdue }) : t('inventory.widget.onTime')}
      note={t('inventory.widget.note', { critical: last.critical, high: last.high, date: last.date })} />
  );
}
