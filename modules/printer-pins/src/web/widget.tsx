import { api, Tile, TileGap } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Now } from '../pin.js';

export function Widget() {
  const { t } = useTranslation();
  const now = useQuery({ queryKey: ['home', 'printers'], queryFn: () => api<Now>('GET', '/api/printers/now'), refetchInterval: 60_000 });
  if (!now.data) return <TileGap href="/printers" title={t('printers.widget.title')} failed={now.isError} />;
  if (now.data.people === 0) return null;
  const { printers, person, left } = now.data;
  const failed = person.items.some((user) => user.mail === 'failed');
  return (
    <Tile href="/printers" title={t('printers.widget.title')} tone={failed ? 'bad' : left > 0 ? 'warn' : 'good'} value={String(left)} state={t(left > 0 ? 'printers.widget.left' : 'printers.widget.none')}
      {...(left > 0 && { note: t('printers.widget.note', { printers: printers.total, person: person.total }) })} />
  );
}
