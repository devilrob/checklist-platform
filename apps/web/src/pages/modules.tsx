import { api, Card, Page } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';

export function ModulesPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const modules = useQuery({ queryKey: ['modules'], queryFn: () => api<{ id: string; enabled: boolean }[]>('GET', '/api/settings/modules') });
  const toggle = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => api('PUT', `/api/settings/modules/${id}`, { enabled }),
    onSettled: () => queries.invalidateQueries(),
  });
  return (
    <Page title={t('nav.modules')}>
      <ErrorNotice error={modules.error ?? toggle.error} />
      <div className="grid gap-4 md:grid-cols-2">
      {modules.data?.map((module) => (
        <Card key={module.id} title={t(`modules.${module.id}`)}>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={module.enabled} onChange={(event) => toggle.mutate({ id: module.id, enabled: event.target.checked })} />
            {t('modules.enabled')}
          </label>
        </Card>
      ))}
      </div>
    </Page>
  );
}
