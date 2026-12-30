import type { CompanySettings } from '@platform/contracts';
import { api, Boxes, Button, Card, Confirm, Field, FileButton, Notice, Page, Select, upload } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice, onSubmit } from '../forms.js';
import { type Branding, type ImageKind, imageUrl, preparePicture, useOwnBranding } from './branding.js';

/** One picture of the company, on the background it is for. */
function Picture({ kind, branding }: { kind: ImageKind; branding: Branding }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const refresh = () => void queries.invalidateQueries({ queryKey: ['branding'] });
  const path = `/api/branding/images/${kind}`;
  const set = useMutation({ mutationFn: async (file: File) => upload(path, await preparePicture(file, kind), 'PUT'), onSuccess: refresh });
  const remove = useMutation({ mutationFn: () => api('DELETE', path), onSuccess: refresh });
  const has = branding.images[kind] > 0;
  return (
    <li className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
      <div><h3 className="font-semibold">{t(`company.picture.${kind}`)}</h3><p className="text-sm opacity-80">{t(`company.pictureHelp.${kind}`)}</p></div>
      <div className={`flex h-28 items-center justify-center rounded-md border border-slate-300 p-3 dark:border-slate-700 ${kind === 'logoDark' ? 'bg-slate-900 text-slate-200' : 'bg-white text-slate-700'}`}>
        {has ? <img src={imageUrl(branding, kind)} alt={t(`company.picture.${kind}`)} className="max-h-full max-w-full object-contain" /> : <span className="text-center text-sm">{t(`company.pictureNone.${kind}`)}</span>}
      </div>
      <ErrorNotice error={set.error ?? remove.error} />
      <div className="flex flex-wrap items-center gap-2">
        <FileButton label={t(has ? 'company.pictureChange' : 'company.pictureAdd')} accept="image/png,image/jpeg,image/webp" disabled={set.isPending} onFiles={([file]) => set.mutate(file!)} />
        {has && <Confirm trigger={t('company.logoRemove')} title={t('company.logoConfirm')} confirm={t('company.logoRemove')} cancel={t('common.cancel')} onConfirm={() => remove.mutate()} />}
      </div>
    </li>
  );
}

export function CompanyPage() {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const company = useQuery({ queryKey: ['company'], queryFn: () => api<CompanySettings>('GET', '/api/settings/company') });
  const save = useMutation({
    mutationFn: (values: Record<string, string>) => api('PUT', '/api/settings/company', values),
    onSuccess: () => queries.invalidateQueries(),
  });
  const branding = useOwnBranding().data;
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <Page wide title={t('nav.company')}>
      <ErrorNotice error={company.error} />
      <Boxes name="core.company">
      {company.data && (
        <Card>
          {company.data.timezone === 'UTC' && here !== 'UTC' && <Notice tone="info">{t('company.zoneHint', { zone: here })}</Notice>}
          <form className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit((values) => save.mutate(values))}>
            <Field label={t('company.name')} name="name" required defaultValue={company.data.name} />
            <Select label={t('company.locale')} name="locale" defaultValue={company.data.locale}>
              <option value="en">English</option>
              <option value="es">Español</option>
            </Select>
            <Select label={t('company.timezone')} name="timezone" defaultValue={company.data.timezone}>
              {['UTC', ...Intl.supportedValuesOf('timeZone').filter((zone) => zone !== 'UTC')].map((zone) => <option key={zone}>{zone}</option>)}
            </Select>
            <Field label={t('company.publicUrl')} hint={t('company.publicUrlHint')} name="publicUrl" type="url" defaultValue={company.data.publicUrl} />
            <div className="space-y-3 md:col-span-2">
              <ErrorNotice error={save.error} />
              {save.isSuccess && <Notice tone="success">{t('common.saved')}</Notice>}
              <Button type="submit" busy={save.isPending}>{t('common.save')}</Button>
            </div>
          </form>
        </Card>
      )}
      {branding && (
        <Card title={t('company.logo')}>
          <p className="text-sm">{t('company.logoHelp')}</p>
          <ul className="grid gap-4 md:grid-cols-3">{(['logo', 'logoDark', 'icon'] as const).map((kind) => <Picture key={kind} kind={kind} branding={branding} />)}</ul>
        </Card>
      )}
      </Boxes>
    </Page>
  );
}
