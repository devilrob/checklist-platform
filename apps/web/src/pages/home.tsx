import type { Me } from '@platform/contracts';
import { Icon, Page, TileBoard } from '@platform/ui';
import { useTranslation } from 'react-i18next';
import { webModules } from '../modules.js';
import { ENTRY_ICONS } from '../shell.js';
import { FirstSteps } from './first-steps.js';

/** What needs a look today, before anything else; each figure leads to where it is solved. */
export function Home({ me }: { me: Me }) {
  const { t, i18n } = useTranslation();
  const items = webModules.filter((module) => me.modules.includes(module.manifest.id)).flatMap((module) => (module.widgets ?? [])
    .filter((widget) => me.permissions.includes(widget.permission))
    .map((widget) => ({ id: `${module.manifest.id}-${widget.permission}`, icon: ENTRY_ICONS[module.manifest.nav[0]?.path ?? ''] ?? module.manifest.nav[0]?.group, node: widget.render() })));
  const headline = (look: number) => (
    <p role="status" className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-lg font-semibold ${look > 0 ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-50' : 'border-green-300 bg-green-50 text-green-950 dark:border-green-800 dark:bg-green-950 dark:text-green-50'}`}>
      <Icon name={look > 0 ? 'bell' : 'check'} className="h-6 w-6" />{look > 0 ? t('home.look', { count: look }) : t('home.fine')}
    </p>
  );
  return (
    <Page wide title={t('home.welcome', { name: me.displayName })}>
      <p className="-mt-3 text-sm text-slate-600 first-letter:uppercase dark:text-slate-400">{new Date().toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-1 space-y-4"><TileBoard label={t('home.summary')} unread={t('home.unread')} headline={headline} items={items} /></div>
        <FirstSteps me={me} />
      </div>
    </Page>
  );
}
