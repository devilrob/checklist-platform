import type { Me, UpdateInfo } from '@platform/contracts';
import { ACTION_PRIMARY, api, Icon, Page, TileBoard } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { webModules } from '../modules.js';
import { ENTRY_ICONS } from '../shell.js';
import { FirstSteps } from './first-steps.js';

/** A version waiting to be installed, for who can manage the installation. */
function UpdateNotice() {
  const { t } = useTranslation();
  const { data } = useQuery({ queryKey: ['updates'], queryFn: () => api<UpdateInfo>('GET', '/api/system/updates'), refetchInterval: 30 * 60_000, retry: false });
  if (!data?.available) return null;
  return (
    <section aria-label={t('home.update', { version: data.available.version })} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-blue-300 bg-blue-50 px-4 py-3 text-blue-950 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-50">
      <p className="min-w-0 flex-1"><strong className="block text-lg font-semibold">{t('home.update', { version: data.available.version })}</strong><span className="text-sm">{t('home.updateNow', { version: data.current })}</span></p>
      <a className={ACTION_PRIMARY} href="/configuration/status?tab=updates">{t('home.updateSee')}</a>
    </section>
  );
}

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
      {me.permissions.includes('settings.manage') && <UpdateNotice />}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-1 space-y-4"><TileBoard label={t('home.summary')} unread={t('home.unread')} headline={headline} items={items} /></div>
        <FirstSteps me={me} />
      </div>
    </Page>
  );
}
