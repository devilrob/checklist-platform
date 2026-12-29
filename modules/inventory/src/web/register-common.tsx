import { api, ApiError, Field, Notice } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { LISTS, SHAPES } from '../known.js';
import type { Lists } from '../register.js';
import { type Datum, DATA, type TemplatesAnswer } from '../templates.js';

const K = 'inventory.register';

export const useTemplates = () => useQuery({ queryKey: ['inventory', 'templates'], queryFn: () => api<TemplatesAnswer>('GET', '/api/inventory/templates') });

/** What went wrong and, when the server says which, the devices in the way. */
export function Refused({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  const where = error instanceof ApiError && error.at ? ` (${error.at})` : '';
  return <Notice tone="error">{t(`inventory.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'inventory.errors.failed') })}{where}</Notice>;
}

/** The words of a datum, and of its value when it is one of a few. */
export function useData(answer: TemplatesAnswer | undefined) {
  const { t, i18n } = useTranslation();
  const own = new Map(answer?.fields.map((field) => [field.id, field]));
  const label = (field: string) => own.get(field)?.name ?? (field in DATA ? t(`inventory.templates.data.${field}`) : t(`${K}.gone`));
  const day = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' });
  const say = (field: string, value: string) => {
    const shape = own.get(field) ?? SHAPES[field as Datum];
    return shape?.type === 'date' ? day(value) : shape?.type === 'choice' && !own.has(field) ? t(`${K}.choices.${field}.${value}`) : value;
  };
  return { own, label, say, day };
}

const NO_LISTS: Lists = { lists: Object.fromEntries(LISTS.map((list) => [list, []])) as unknown as Lists['lists'], people: [] };
export const useLists = (): Lists => useQuery({ queryKey: ['inventory', 'lists'], queryFn: () => api<Lists>('GET', '/api/inventory/lists') }).data ?? NO_LISTS;

/** A text with what was written before to choose from. A new one is not refused: it is made by writing it. */
export function Suggest({ label, options, value, onChange, placeholder, hint, required }: { label: string; options: string[]; value: string; onChange: (value: string) => void; placeholder?: string; hint?: string; required?: boolean }) {
  const { t } = useTranslation();
  const id = `list-${label.replace(/\W+/g, '-')}-${options.length}`;
  const isNew = value.trim() !== '' && !options.some((option) => option.toLowerCase() === value.trim().toLowerCase());
  return (
    <div>
      <Field label={label} list={id} autoComplete="off" required={required} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} hint={isNew ? t(`${K}.willMake`, { value: value.trim() }) : hint} />
      <datalist id={id}>{options.map((option) => <option key={option} value={option} />)}</datalist>
    </div>
  );
}
