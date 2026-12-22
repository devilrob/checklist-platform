import type { HelpDoc, Me } from '@platform/contracts';
import { ACTION_SECONDARY, EmptyState, Field, Page } from '@platform/ui';
import { Link, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { coreHelp } from '../help-core.js';
import { webModules } from '../modules.js';

/** The order of the menu, so the help lists modules where the person looks for them. */
const GROUPS = ['operations', 'communications', 'users', 'assets', 'knowledge', 'reports', 'configuration'];

export interface Topic { id: string; doc: HelpDoc; open?: string }

/** The help pages this person may read: the general ones, and those of the modules they can use. */
export function topicsFor(me: Me, language: string): Topic[] {
  const lang = language === 'es' ? 'es' : 'en';
  const core: Topic[] = [{ id: 'start', doc: coreHelp.start[lang], open: '/' }];
  if (me.permissions.includes('settings.manage')) core.push({ id: 'administration', doc: coreHelp.administration[lang], open: '/configuration/accounts' });
  const modules = webModules
    .filter((module) => me.modules.includes(module.manifest.id) && module.manifest.nav.some((entry) => me.permissions.includes(entry.permission)))
    .map((module) => ({ id: module.manifest.id, doc: module.help[lang], open: module.manifest.nav[0]?.path, group: module.manifest.nav[0]?.group }))
    .sort((one, other) => GROUPS.indexOf(one.group ?? 'configuration') - GROUPS.indexOf(other.group ?? 'configuration'))
    .map(({ id, doc, open }) => ({ id, doc, open }));
  return [...core, ...modules];
}

/** The help topic of the screen being shown, from its address. */
export function topicOf(path: string): string | null {
  if (path.startsWith('/help')) return null;
  if (path === '/') return 'start';
  const module = webModules.find((entry) => entry.manifest.nav.some((item) => path === item.path || path.startsWith(`${item.path}/`)));
  if (module) return module.manifest.id;
  return path.startsWith('/configuration') || path.startsWith('/reports') ? 'administration' : null;
}

const words = (doc: HelpDoc) => [doc.title, doc.summary, ...doc.sections.flatMap((section) => [section.title, section.text ?? '', ...(section.steps ?? [])])].join(' ').toLowerCase();

export function HelpPage({ me }: { me: Me }) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const topics = topicsFor(me, i18n.language);
  const needle = query.trim().toLowerCase();
  const found = needle ? topics.filter((topic) => words(topic.doc).includes(needle)) : topics;
  return (
    <Page title={t('help.title')}>
      <p className="text-sm text-slate-600 dark:text-slate-400">{t('help.intro')}</p>
      <Field label={t('help.search')} type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      {found.length === 0 && <EmptyState text={t('help.none', { query })} />}
      <ul className="grid gap-3 md:grid-cols-2">
        {found.map((topic) => (
          <li key={topic.id}>
            <Link to="/help/$topic" params={{ topic: topic.id }} className="block h-full rounded-lg border border-slate-200 bg-white p-4 no-underline hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800">
              <p className="font-semibold">{topic.doc.title}</p>
              <p className="text-sm text-slate-600 dark:text-slate-400">{topic.doc.summary}</p>
              {needle && <p className="mt-1 text-sm">{topic.doc.sections.filter((section) => words({ title: section.title, summary: '', sections: [section] }).includes(needle)).map((section) => section.title).join(' · ')}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}

export function HelpTopicPage({ me }: { me: Me }) {
  const { t, i18n } = useTranslation();
  const { topic } = useParams({ strict: false }) as { topic?: string };
  const found = topicsFor(me, i18n.language).find((entry) => entry.id === topic);
  if (!found) {
    return <Page title={t('help.title')}><EmptyState text={t('help.missing')} action={<Link to="/help" className={ACTION_SECONDARY}>{t('help.all')}</Link>} /></Page>;
  }
  return (
    <Page title={found.doc.title} actions={found.open ? <Link to={found.open} className={ACTION_SECONDARY}>{t('help.open')}</Link> : undefined}>
      <Link to="/help" className="text-sm underline">{t('help.all')}</Link>
      <p>{found.doc.summary}</p>
      <div className="space-y-4">
        {found.doc.sections.map((section) => (
          <section key={section.title} className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold">{section.title}</h2>
            {section.text && <p>{section.text}</p>}
            {section.steps && <ol className="list-decimal space-y-1 pl-5">{section.steps.map((step) => <li key={step}>{step}</li>)}</ol>}
          </section>
        ))}
      </div>
    </Page>
  );
}
