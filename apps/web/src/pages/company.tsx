import type { CompanySettings } from '@platform/contracts';
import { api, Button, Card, Confirm, Field, Notice, Page, Select, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';
import { Logo, useBranding } from './branding.js';

export function CompanyPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const company = useQuery({ queryKey: ['company'], queryFn: () => api<CompanySettings>('GET', '/api/settings/company') });
  const save = useMutation({
    mutationFn: (values: Record<string, string>) => api('PUT', '/api/settings/company', values),
    onSuccess: () => queries.invalidateQueries(),
  });
  const branding = useBranding().data;
  const refreshLogo = () => void queries.invalidateQueries({ queryKey: ['branding'] });
  const setLogo = useMutation({ mutationFn: (file: File) => upload('/api/branding/logo', file, 'PUT'), onSuccess: refreshLogo });
  const removeLogo = useMutation({ mutationFn: () => api('DELETE', '/api/branding/logo'), onSuccess: refreshLogo });
  return (
    <Page title={t('nav.company')}>
      <div className="max-w-2xl space-y-4">
      <ErrorNotice error={company.error} />
      {company.data && (
        <Card>
          <form className="space-y-3" onSubmit={onSubmit((values) => save.mutate(values))}>
            <Field label={t('company.name')} name="name" required defaultValue={company.data.name} />
            <Select label={t('company.locale')} name="locale" defaultValue={company.data.locale}>
              <option value="en">English</option>
              <option value="es">Español</option>
            </Select>
            <Select label={t('company.timezone')} name="timezone" defaultValue={company.data.timezone}>
              {['UTC', ...Intl.supportedValuesOf('timeZone').filter((zone) => zone !== 'UTC')].map((zone) => <option key={zone}>{zone}</option>)}
            </Select>
            <Field label={t('company.publicUrl')} hint={t('company.publicUrlHint')} name="publicUrl" type="url" defaultValue={company.data.publicUrl} />
            <ErrorNotice error={save.error} />
            {save.isSuccess && <Notice tone="success">{t('common.saved')}</Notice>}
            <Button type="submit" disabled={save.isPending}>{t('common.save')}</Button>
          </form>
        </Card>
      )}
      <Card title={t('company.logo')}>
        <p className="text-sm">{t('company.logoHelp')}</p>
        <ErrorNotice error={setLogo.error ?? removeLogo.error} />
        <Logo branding={branding} className="h-16 w-auto" />
        <input type="file" aria-label={t('company.logo')} accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) setLogo.mutate(file); event.target.value = ''; }} />
        {branding?.hasLogo && <Confirm trigger={t('company.logoRemove')} title={t('company.logoConfirm')} confirm={t('company.logoRemove')} cancel={t('common.cancel')} onConfirm={() => removeLogo.mutate()} />}
      </Card>
      </div>
    </Page>
  );
}
