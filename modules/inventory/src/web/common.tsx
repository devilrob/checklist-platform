import { api, ApiError, Notice } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { Preflight } from '../exception-policy.js';
import type { NotesAnswer } from '../model.js';

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  return <Notice tone="error">{t(`inventory.errors.${code}`, { defaultValue: t('inventory.errors.failed') })}</Notice>;
}

export const when = (value: string | null, language: string) => (value ? new Date(value).toLocaleString(language) : '—');

/** The report link, or why there is none yet: the policy can ask for the notes first. */
export function ReportLink({ label }: { label: string }) {
  const { t } = useTranslation();
  const notes = useQuery({ queryKey: ['inventory', 'notes'], queryFn: () => api<NotesAnswer>('GET', '/api/inventory/notes') });
  const rules = useQuery({ queryKey: ['inventory', 'exception-policy'], queryFn: () => api<{ check: Preflight }>('GET', '/api/inventory/vulnerabilities/exception-policy') });
  if (notes.data?.blocksReport) {
    return <Notice tone="info">{t('inventory.notes.blocking', { count: notes.data.missingRequired })} <Link className="underline" to="/inventory/notes">{t('inventory.notes.write')}</Link></Notice>;
  }
  const check = rules.data?.check;
  if (check && !check.allowed) {
    return <Notice tone="info">{t('inventory.exceptions.blocked', { count: check.blockers.reduce((sum, entry) => sum + entry.count, 0) })} <Link className="underline" to="/inventory/vulnerabilities">{t('inventory.exceptions.write')}</Link></Notice>;
  }
  const ask = (event: { preventDefault(): void }) => {
    if (check?.requiresConfirmation && !window.confirm(t('inventory.exceptions.confirm', { count: check.warnings.reduce((sum, entry) => sum + entry.count, 0) }))) event.preventDefault();
  };
  return <p><a className="underline" href="/api/inventory/export.xlsx?confirm=1" onClick={ask}>{label}</a></p>;
}

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    { to: '/inventory', label: t('inventory.devices') },
    { to: '/inventory/notes', label: t('inventory.notes.title') },
    permissions.includes('inventory.vulns.read') && { to: '/inventory/vulnerabilities', label: t('inventory.vulns.title') },
    permissions.includes('inventory.manage') && { to: '/inventory/settings', label: t('inventory.settings') },
  ].filter(Boolean) as { to: string; label: string }[];
  return (
    <nav aria-label={t('inventory.title')} className="flex flex-wrap gap-3">
      {tabs.map((tab) => <Link key={tab.to} to={tab.to} className={`underline ${tab.to === current ? 'font-semibold' : ''}`} aria-current={tab.to === current ? 'page' : undefined}>{tab.label}</Link>)}
    </nav>
  );
}
