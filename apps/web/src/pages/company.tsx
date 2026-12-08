import type { CompanySettings } from '@platform/contracts';
import { api, Button, Card, Field, Notice, Page, Select } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';

export function CompanyPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const company = useQuery({ queryKey: ['company'], queryFn: () => api<CompanySettings>('GET', '/api/settings/company') });
  const save = useMutation({
    mutationFn: (values: Record<string, string>) => api('PUT', '/api/settings/company', values),
    onSuccess: () => queries.invalidateQueries(),
  });
  return (
    <Page title={t('nav.company')}>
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
    </Page>
  );
}
