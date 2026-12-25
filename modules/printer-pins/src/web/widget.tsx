import { api, Tile } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Now } from '../pin.js';

export function Widget() {
  const { t } = useTranslation();
  const now = useQuery({ queryKey: ['home', 'printers'], queryFn: () => api<Now>('GET', '/api/printers/now'), refetchInterval: 60_000 });
  if (!now.data || now.data.people === 0) return null;
  const { printers, person } = now.data;
  const failed = person.items.some((user) => user.mail === 'failed');
  // Somebody may be in both lists and counts once.
  const left = Math.max(printers.total, person.total, new Set([...printers.items, ...person.items].map((user) => user.id)).size);
  return (
    <Tile href="/printers" title={t('printers.widget.title')} tone={failed ? 'bad' : left > 0 ? 'warn' : 'good'} value={String(left)} state={t(left > 0 ? 'printers.widget.left' : 'printers.widget.none')}
      {...(left > 0 && { note: t('printers.widget.note', { printers: printers.total, person: person.total }) })} />
  );
}
