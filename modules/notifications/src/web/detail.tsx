import { Page } from '@platform/ui';
import { Link, useParams } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Tabs } from './common.js';
import { NoticeWork } from './notice.js';

/** One notice with an address of its own, to send to somebody or to come back to. */
export function DetailPage({ me }: { me: { id: string; permissions: string[] } }) {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  return (
    <Page wide title={t('notifications.title')}>
      <Tabs permissions={me.permissions} current="/notifications/history" />
      <Link to="/notifications/history" className="text-sm underline">{t('notifications.back')}</Link>
      <NoticeWork key={id} id={id} me={me} />
    </Page>
  );
}
