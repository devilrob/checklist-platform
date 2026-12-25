import { Page } from '@platform/ui';
import { useParams } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { type Me, Tabs } from './common.js';
import { RequestWork } from './request.js';

export function DetailPage({ me }: { me: Me }) {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  return (
    <Page wide title={t('provisioning.title')}>
      <Tabs permissions={me.permissions} current="/provisioning/history" />
      <RequestWork key={id} id={id} me={me} />
    </Page>
  );
}
