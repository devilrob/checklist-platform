import { ApiError, Notice } from '@platform/ui';
import { useTranslation } from 'react-i18next';

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  const fields = error instanceof ApiError ? error.fields.join(', ') : '';
  return <Notice tone="error">{t(`network.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'network.errors.failed') })}{fields && ` (${fields})`}</Notice>;
}

const TONES = {
  good: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200',
  bad: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  warn: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  none: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
};

const TONE_OF: Record<string, keyof typeof TONES> = {
  healthy: 'good', ok: 'good',
  attention: 'bad', critical: 'bad', down: 'bad',
  warning: 'warn', stale: 'warn', availability: 'warn', unverified: 'warn', unread: 'warn', unavailable: 'warn',
};

/** The state is always written; the colour only helps to find it. */
export function Badge({ state, label }: { state: string; label: string }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-medium whitespace-nowrap ${TONES[TONE_OF[state] ?? 'none']}`}>{label}</span>;
}

export const when = (value: string | null, language: string) => {
  if (!value) return '—';
  const date = new Date(value.includes('T') ? value : value.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(language);
};

export const fahrenheit = (celsius: number) => Math.round((celsius * 9 / 5 + 32) * 10) / 10;

export const deviceUrl = (base: string, id: string) => `${base}/device/device=${encodeURIComponent(id)}/`;
