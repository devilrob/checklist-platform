import { ACTION_SECONDARY, EmptyState, Page } from '@platform/ui';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

/** What a page shows to an account whose groups do not give it the permission the page needs. */
export function NoAccess() {
  const { t } = useTranslation();
  return (
    <Page title={t('noAccess.title')}>
      <EmptyState text={t('noAccess.text')} action={<Link to="/" className={ACTION_SECONDARY}>{t('noAccess.home')}</Link>} />
    </Page>
  );
}
