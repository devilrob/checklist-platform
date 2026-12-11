import { ApiError, Notice } from '@platform/ui';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  return <Notice tone="error">{t(`inventory.errors.${code}`, { defaultValue: t('inventory.errors.failed') })}</Notice>;
}

export const when = (value: string | null, language: string) => (value ? new Date(value).toLocaleString(language) : '—');

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    { to: '/inventory', label: t('inventory.devices') },
    permissions.includes('inventory.vulns.read') && { to: '/inventory/vulnerabilities', label: t('inventory.vulns.title') },
    permissions.includes('inventory.manage') && { to: '/inventory/settings', label: t('inventory.settings') },
  ].filter(Boolean) as { to: string; label: string }[];
  return (
    <nav aria-label={t('inventory.title')} className="flex flex-wrap gap-3">
      {tabs.map((tab) => <Link key={tab.to} to={tab.to} className={`underline ${tab.to === current ? 'font-semibold' : ''}`} aria-current={tab.to === current ? 'page' : undefined}>{tab.label}</Link>)}
    </nav>
  );
}
