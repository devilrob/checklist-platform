import { api, ApiError, Notice, TabBar } from '@platform/ui';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { normalize, type Term } from '../article.js';

export function Tabs({ rights, current }: { rights: Rights; current: string }) {
  const { t } = useTranslation();
  if (!rights.write) return null;
  const tabs = [{ key: '/knowledge', label: t('kb.tabArticles') }, { key: '/knowledge/manage', label: t('kb.manage') }];
  return (
    <TabBar
      label={t('kb.title')} current={current} tabs={tabs}
      link={(tab, className, active) => <Link key={tab.key} to={tab.key} className={className} aria-current={active ? 'page' : undefined}>{tab.label}</Link>}
    />
  );
}

export interface Rights {
  write: boolean;
  publish: boolean;
  admin: boolean;
}

export const useTerms = () => useQuery({ queryKey: ['kb', 'terms'], queryFn: () => api<Term[]>('GET', '/api/knowledge/terms') });

/** "Hardware / Printers" for a subcategory. */
export function termLabel(terms: Term[], id: string | null): string {
  const term = terms.find((item) => item.id === id);
  if (!term) return '';
  const parent = terms.find((item) => item.id === term.parentId);
  return parent ? `${parent.name} / ${term.name}` : term.name;
}

export function termOptions(terms: Term[], kind: Term['kind']) {
  return terms
    .filter((term) => term.kind === kind)
    .map((term) => ({ id: term.id, label: termLabel(terms, term.id) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Raw HTML in a text is shown as text, and script links are dropped. */
export function Rendered({ children }: { children: string }) {
  return (
    <div className="markdown">
      <Markdown remarkPlugins={[remarkGfm]}>{children}</Markdown>
    </div>
  );
}

/** Marks the searched words, ignoring case and accents. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const plain = normalize(text);
  // Positions only line up when removing accents did not change the length.
  if (!words.length || plain.length !== text.length) return <>{text}</>;
  const marked = new Array<boolean>(text.length).fill(false);
  for (const word of words) {
    for (let at = plain.indexOf(word); at >= 0; at = plain.indexOf(word, at + 1)) marked.fill(true, at, at + word.length);
  }
  const parts: { text: string; marked: boolean }[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const last = parts.at(-1);
    if (last && last.marked === marked[index]) last.text += text[index];
    else parts.push({ text: text[index]!, marked: marked[index]! });
  }
  return <>{parts.map((part, index) => (part.marked ? <mark key={index}>{part.text}</mark> : <Fragment key={index}>{part.text}</Fragment>))}</>;
}

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'failed';
  return <Notice tone="error">{t(`kb.errors.${code}`, { defaultValue: t(code === 'forbidden' ? 'errors.forbidden' : 'kb.errors.failed') })}</Notice>;
}

/** A label that never cuts its text (it wraps, and the full value is the tooltip); `alert` marks critical, high or overdue. */
export function Badge({ children, alert = false }: { children: string; alert?: boolean }) {
  const tone = alert ? 'border-red-600 font-semibold text-red-700 dark:border-red-400 dark:text-red-300' : 'border-slate-300 dark:border-slate-700';
  return <span title={children} className={`max-w-full break-words rounded-full border px-2 py-0.5 text-xs ${tone}`}>{children}</span>;
}
