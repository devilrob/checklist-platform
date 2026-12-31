import { ACTION_SECONDARY, api, ApiError, Button, Notice, TabBar } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { Preflight } from '../exception-policy.js';
import type { NotesAnswer } from '../model.js';
import type { OriginAnswer } from '../register.js';

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  return <Notice tone="error">{t(`inventory.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'inventory.errors.failed') })}</Notice>;
}

/** "December 2026", from `2026-12`. */
/** Whether the list of devices is the one kept here, which makes this application the inventory; and how many it has. */
export function useOrigin() {
  const { data } = useQuery({ queryKey: ['inventory', 'origin'], queryFn: () => api<OriginAnswer>('GET', '/api/inventory/origin') });
  return { alone: data?.origin === 'register', registered: data?.registered ?? 0 };
}

export const monthName = (month: string, language: string) => new Date(`${month}-15T12:00:00Z`).toLocaleString(language, { month: 'long', year: 'numeric', timeZone: 'UTC' });

export const when = (value: string | null, language: string) => (value ? new Date(value).toLocaleString(language) : '—');

/** A tick with its words beside it. */
export function Check({ label, name, checked, disabled, onChange }: { label: string; name?: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return <label className="flex items-center gap-2 text-sm"><input type="checkbox" aria-label={name} checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />{label}</label>;
}

/** Page by page through a list; nothing when it fits in one. */
export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  const { t } = useTranslation();
  if (pages <= 1) return null;
  return (
    <div className="flex items-center gap-3 text-sm">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t('inventory.previous')}</Button>
      <span>{t('inventory.page', { page, pages })}</span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>{t('inventory.next')}</Button>
    </div>
  );
}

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
  return <a className={ACTION_SECONDARY} href="/api/inventory/export.xlsx?confirm=1" onClick={ask}>{label}</a>;
}

export function Tabs({ permissions, current }: { permissions: string[]; current: string }) {
  const { t } = useTranslation();
  const tabs = [
    { to: '/inventory', label: t('inventory.devices') },
    { to: '/inventory/register', label: t('inventory.register.title') },
    { to: '/inventory/notes', label: t('inventory.notes.title') },
    permissions.includes('inventory.vulns.read') && { to: '/inventory/vulnerabilities', label: t('inventory.vulns.title') },
    permissions.includes('inventory.vulns.read') && { to: '/inventory/reports', label: t('inventory.runs.title') },
    { to: '/inventory/sources', label: t('inventory.sourcesPage.title') },
    ['inventory.templates.manage', 'inventory.templates.approve'].some((permission) => permissions.includes(permission)) && { to: '/inventory/templates', label: t('inventory.templates.title') },
    permissions.includes('inventory.manage') && { to: '/inventory/settings', label: t('inventory.settings') },
  ].filter(Boolean) as { to: string; label: string }[];
  return (
    <TabBar
      label={t('inventory.title')} current={current} tabs={tabs.map((tab) => ({ key: tab.to, label: tab.label }))}
      link={(tab, className, active) => <Link key={tab.key} to={tab.key} className={className} aria-current={active ? 'page' : undefined}>{tab.label}</Link>}
    />
  );
}
