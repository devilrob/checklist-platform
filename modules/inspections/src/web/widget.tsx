import { api, Tile, TileGap } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Compliance } from '../model.js';

export function Widget() {
  const { t } = useTranslation();
  const data = useQuery({ queryKey: ['home', 'inspections'], queryFn: () => api<Compliance>('GET', '/api/inspections/compliance'), refetchInterval: 60_000 });
  if (!data.data) return <TileGap href="/inspections/compliance" title={t('inspections.widget.title')} failed={data.isError} />;
  const { expected, done, closets } = data.data;
  const stale = closets.filter((closet) => closet.daysSince === null || closet.daysSince > 30).length;
  const tone = expected === 0 ? 'plain' : done >= expected ? 'good' : done / expected >= 0.9 ? 'warn' : 'bad';
  return (
    <Tile href="/inspections/compliance" title={t('inspections.widget.title')} tone={tone}
      value={expected === 0 ? '—' : `${Math.round((done / expected) * 100)}%`}
      state={expected === 0 ? t('inspections.widget.none') : done >= expected ? t('inspections.widget.ok') : t('inspections.widget.behind')}
      note={t('inspections.widget.note', { done, expected, stale })} />
  );
}
