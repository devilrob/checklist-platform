import { api, ApiError, Badge, Button, Notice, TabBar } from '@platform/ui';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { type ArticleSummary, normalize, type Term } from '../article.js';

export interface Rights {
  write: boolean;
  publish: boolean;
  admin: boolean;
}

/** Who only reads has the library and nothing else, so no tabs. */
export function Tabs({ rights, current }: { rights: Rights; current: string }) {
  const { t } = useTranslation();
  if (!rights.write) return null;
  const tabs = [['', 'library'], ['/new', 'new'], ['/pending', 'pending'], ['/settings', 'settings']].map(([path, label]) => ({ key: `/knowledge${path}`, label: t(`kb.tabs.${label}`) }));
  return (
    <TabBar
      label={t('kb.title')} current={current} tabs={tabs}
      link={(tab, className, active) => <Link key={tab.key} to={tab.key} className={className} aria-current={active ? 'page' : undefined}>{tab.label}</Link>}
    />
  );
}

export const useTerms = () => useQuery({ queryKey: ['kb', 'terms'], queryFn: () => api<Term[]>('GET', '/api/knowledge/terms') });

/** Dates in the company's clock, whatever the browser's is. */
export function useDates() {
  const { i18n } = useTranslation();
  const zone = useQuery({ queryKey: ['kb', 'config'], queryFn: () => api<{ zone: string }>('GET', '/api/knowledge/config'), staleTime: 300_000 }).data?.zone;
  const day = { year: 'numeric', month: 'short', day: 'numeric' } as const;
  return {
    /** The day of a moment. */
    day: (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { ...day, timeZone: zone }),
    moment: (iso: string) => new Date(iso).toLocaleString(i18n.language, { ...day, hour: 'numeric', minute: '2-digit', timeZone: zone }),
    /** A day without an hour, such as "2027-03-01", is the same one everywhere. */
    date: (value: string) => new Date(`${value}T00:00:00Z`).toLocaleDateString(i18n.language, { ...day, timeZone: 'UTC' }),
  };
}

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

/** The articles with a label or with one inside it. */
export const usesOf = (terms: Term[], id: string) => terms.filter((term) => term.id === id || term.parentId === id).reduce((sum, term) => sum + term.articles, 0);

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

/** Where an article stands, in words. What readers see and is in order needs none. */
export function State({ article }: { article: Pick<ArticleSummary, 'status' | 'ready' | 'severity' | 'needsReview'> }) {
  const { t } = useTranslation();
  return (
    <>
      {article.status === 'draft' && <Badge tone="warn">{t(article.ready ? 'kb.states.ready' : 'kb.states.draft')}</Badge>}
      {article.status === 'template' && <Badge>{t('kb.states.template')}</Badge>}
      {article.needsReview && <Badge tone="warn">{t('kb.needsReview')}</Badge>}
      {article.severity && <Badge tone={article.severity === 'Critical' || article.severity === 'High' ? 'bad' : 'neutral'}>{t('kb.severityIs', { severity: t(`kb.severities.${article.severity}`) })}</Badge>}
    </>
  );
}

/** Pages are counted from 0, as the server does. */
export function Pager({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (page: number) => void }) {
  const { t } = useTranslation();
  const last = Math.max(0, Math.ceil(total / pageSize) - 1);
  if (last === 0 && page <= 0) return null;
  return (
    <div className="flex items-center gap-3">
      <Button variant="secondary" disabled={page <= 0} onClick={() => onPage(Math.min(page - 1, last))}>{t('kb.previous')}</Button>
      <span className="text-sm">{page + 1} / {last + 1}</span>
      <Button variant="secondary" disabled={page >= last} onClick={() => onPage(page + 1)}>{t('kb.next')}</Button>
    </div>
  );
}
