import { api, Badge, Button, Confirm, Icon, Page } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';
import { webModules } from '../modules.js';
import { ENTRY_ICONS } from '../shell.js';

/** What the company uses: each part with what it is for and its switch. */
export function ModulesPage() {
  const { t, i18n } = useTranslation();
  const queries = useQueryClient();
  const modules = useQuery({ queryKey: ['modules'], queryFn: () => api<{ id: string; enabled: boolean }[]>('GET', '/api/settings/modules') });
  const toggle = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => api('PUT', `/api/settings/modules/${id}`, { enabled }),
    onSettled: () => queries.invalidateQueries(),
  });
  return (
    <Page wide title={t('nav.modules')}>
      <p className="text-sm opacity-80">{t('modules.help')}</p>
      <ErrorNotice error={modules.error ?? toggle.error} />
      <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {modules.data?.map(({ id, enabled }) => {
          const module = webModules.find((entry) => entry.manifest.id === id);
          const entry = module?.manifest.nav[0];
          const name = entry ? t(entry.labelKey) : id;
          return (
            <li key={id} className="flex gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${enabled ? 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100' : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}><Icon name={ENTRY_ICONS[entry?.path ?? ''] ?? entry?.group ?? 'modules'} className="h-6 w-6" /></span>
              <div className="min-w-0 flex-1 space-y-2">
                <h2 className="flex flex-wrap items-center gap-2 font-semibold">{name}<Badge tone={enabled ? 'ok' : 'neutral'}>{t(enabled ? 'modules.on' : 'modules.off')}</Badge></h2>
                <p className="text-sm opacity-80">{module?.help[i18n.language === 'es' ? 'es' : 'en'].summary}</p>
                {enabled
                  ? <Confirm trigger={t('modules.turnOff', { name })} title={t('modules.confirmOff', { name })} confirm={t('modules.turnOff', { name })} cancel={t('common.cancel')} busy={toggle.isPending} onConfirm={() => toggle.mutate({ id, enabled: false })} />
                  : <Button busy={toggle.isPending} onClick={() => toggle.mutate({ id, enabled: true })}>{t('modules.turnOn', { name })}</Button>}
              </div>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
