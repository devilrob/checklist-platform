import { ApiError, Notice } from '@platform/ui';
import { useTranslation } from 'react-i18next';
import type { FormEvent } from 'react';

export function ErrorNotice({ error }: { error: Error | null }) {
  const { t, i18n } = useTranslation();
  if (!error) return null;
  const code = error instanceof ApiError ? error.code : 'generic';
  const key = i18n.exists(`errors.${code}`) ? code : 'generic';
  return <Notice tone="error">{t(`errors.${key}`, { fields: error instanceof ApiError ? error.fields.join(', ') : '' })}</Notice>;
}

/** Reads a form's named controls when it is submitted. */
export function onSubmit(handle: (values: Record<string, string>, form: HTMLFormElement) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    handle(Object.fromEntries(new FormData(form)) as Record<string, string>, form);
  };
}
