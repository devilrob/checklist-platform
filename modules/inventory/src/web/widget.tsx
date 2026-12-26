import type { Analytics } from '../analytics.js';
import { api, Tile, TileGap } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { type Bucket, BUCKETS } from '../model.js';

export function Widget() {
  const { t } = useTranslation();
  const data = useQuery({ queryKey: ['home', 'inventory'], queryFn: () => api<Analytics & { scansThisMonth: number }>('GET', '/api/inventory/vulnerabilities/analytics'), refetchInterval: 60_000 });
  if (!data.data) return <TileGap href="/inventory/vulnerabilities" title={t('inventory.widget.title')} failed={data.isError} />;
  const last = data.data.trend.at(-1);
  if (!last) return <Tile href="/inventory/vulnerabilities" title={t('inventory.widget.title')} value="—" state={t('inventory.widget.none')} />;
  if (!data.data.scansThisMonth) return <Tile href="/inventory/vulnerabilities" title={t('inventory.widget.title')} tone="warn" value="—" state={t('inventory.widget.noneThisMonth')} note={t('inventory.widget.lastScan', { date: last.date })} />;
  // The findings a scan of this month looked for, the same ones the Vulnerabilities page counts.
  const openOf = (bucket: Bucket) => { const row = data.data.sla[bucket]; return row.on_track + row.due_soon + row.overdue + row.paused; };
  const [critical, high] = [openOf('critical'), openOf('high')];
  const open = BUCKETS.reduce((sum, bucket) => sum + openOf(bucket), 0);
  const overdue = BUCKETS.reduce((sum, bucket) => sum + data.data.sla[bucket].overdue, 0);
  // Red only for what is late, so that the colour and the words say the same.
  const tone = overdue > 0 ? 'bad' : critical + high > 0 ? 'warn' : 'good';
  return (
    <Tile href="/inventory/vulnerabilities" title={t('inventory.widget.title')} tone={tone} value={String(open)}
      state={overdue > 0 ? t('inventory.widget.overdue', { count: overdue }) : t('inventory.widget.onTime')}
      note={t('inventory.widget.note', { critical, high, date: last.date })} />
  );
}
