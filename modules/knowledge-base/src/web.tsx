import { api, Button, Card, Confirm, Field, Notice, Page, TextArea } from '@platform/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Article, ArticleInput } from './article.js';

export { manifest } from './manifest.js';

export const texts = {
  en: { kb: {
    title: 'Knowledge Base', search: 'Search', new: 'New article', name: 'Title', body: 'Text', save: 'Save', cancel: 'Cancel',
    edit: 'Edit', delete: 'Delete', confirmDelete: 'Delete this article?', empty: 'No articles.', failed: 'It could not be saved.',
  } },
  es: { kb: {
    title: 'Base de conocimiento', search: 'Buscar', new: 'Nuevo artículo', name: 'Título', body: 'Texto', save: 'Guardar', cancel: 'Cancelar',
    edit: 'Editar', delete: 'Borrar', confirmDelete: '¿Borrar este artículo?', empty: 'No hay artículos.', failed: 'No se pudo guardar.',
  } },
};

type Draft = ArticleInput & { id?: string };

function Editor({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [value, setValue] = useState(draft);
  const save = useMutation({
    mutationFn: ({ id, title, body }: Draft) => api(id ? 'PUT' : 'POST', id ? `/api/knowledge/${id}` : '/api/knowledge', { title, body }),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: ['articles'] });
      onClose();
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(value);
  };
  return (
    <Card>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t('kb.name')} value={value.title} required maxLength={200} onChange={(e) => setValue({ ...value, title: e.target.value })} />
        <TextArea label={t('kb.body')} rows={10} value={value.body} maxLength={50000} onChange={(e) => setValue({ ...value, body: e.target.value })} />
        {save.isError && <Notice tone="error">{t('kb.failed')}</Notice>}
        <div className="flex gap-2">
          <Button type="submit" disabled={save.isPending}>{t('kb.save')}</Button>
          <Button variant="secondary" onClick={onClose}>{t('kb.cancel')}</Button>
        </div>
      </form>
    </Card>
  );
}

export function ArticlesPage({ canWrite }: { canWrite: boolean }) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const articles = useQuery({
    queryKey: ['articles', search],
    queryFn: () => api<Article[]>('GET', `/api/knowledge?q=${encodeURIComponent(search)}`),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api('DELETE', `/api/knowledge/${id}`),
    onSettled: () => queries.invalidateQueries({ queryKey: ['articles'] }),
  });

  return (
    <Page title={t('kb.title')}>
      <div className="flex flex-wrap items-end gap-2">
        <div className="grow"><Field label={t('kb.search')} type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        {canWrite && <Button onClick={() => setDraft({ title: '', body: '' })}>{t('kb.new')}</Button>}
      </div>
      {draft && <Editor key={draft.id ?? 'new'} draft={draft} onClose={() => setDraft(null)} />}
      {articles.data?.length === 0 && <p>{t('kb.empty')}</p>}
      {articles.data?.map((article) => (
        <Card key={article.id} title={article.title}>
          <p className="text-sm whitespace-pre-wrap">{article.body}</p>
          {canWrite && (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setDraft(article)}>{t('kb.edit')}</Button>
              <Confirm trigger={t('kb.delete')} title={t('kb.confirmDelete')} confirm={t('kb.delete')} cancel={t('kb.cancel')} onConfirm={() => remove.mutate(article.id)} />
            </div>
          )}
        </Card>
      ))}
    </Page>
  );
}
