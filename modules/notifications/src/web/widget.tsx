import { api, Tile } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { IncidentList } from '../model.js';

export function Widget() {
  const { t } = useTranslation();
  const data = useQuery({ queryKey: ['home', 'notifications'], queryFn: () => api<IncidentList>('GET', '/api/notifications/incidents?state=open'), refetchInterval: 60_000 });
  if (!data.data) return null;
  const open = data.data.total;
  return (
    <Tile href="/notifications" title={t('notifications.widget.title')} tone={open === 0 ? 'good' : 'warn'} value={String(open)}
      state={open === 0 ? t('notifications.widget.none') : t('notifications.widget.open')} />
  );
}
