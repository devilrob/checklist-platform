import { api, Tile, TileGap } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Compliance } from '../model.js';

export function Widget() {
  const { t } = useTranslation();
  const data = useQuery({ queryKey: ['home', 'checklist'], queryFn: () => api<Compliance>('GET', '/api/checklist/compliance'), refetchInterval: 60_000 });
  if (!data.data) return <TileGap href="/checklist/compliance" title={t('checklist.widget.title')} failed={data.isError} />;
  const expected = data.data.templates.reduce((sum, row) => sum + row.expected, 0);
  const submitted = data.data.templates.reduce((sum, row) => sum + row.submitted, 0);
  const missedToday = data.data.templates.filter((row) => row.days[data.data.today] === 'missed').length;
  const tone = expected === 0 ? 'plain' : submitted === expected ? 'good' : submitted / expected >= 0.9 ? 'warn' : 'bad';
  return (
    <Tile href="/checklist/compliance" title={t('checklist.widget.title')} tone={tone}
      value={expected === 0 ? '—' : `${Math.round((submitted / expected) * 100)}%`}
      state={expected === 0 ? t('checklist.widget.none') : submitted === expected ? t('checklist.widget.ok') : t('checklist.widget.behind')}
      note={t('checklist.widget.note', { submitted, expected, missed: missedToday })} />
  );
}
