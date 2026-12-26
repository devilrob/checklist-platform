import { api, Tile, TileGap } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { PendingCounts } from '../article.js';

/** For who publishes, what waits for them; for who writes, their drafts. Nothing left, no tile: the library is not a daily task. */
export function Widget() {
  const { t } = useTranslation();
  const counts = useQuery({ queryKey: ['home', 'knowledge'], queryFn: () => api<PendingCounts>('GET', '/api/knowledge/pending'), refetchInterval: 60_000 });
  if (!counts.data) return <TileGap href="/knowledge/pending" title={t('kb.widget.title')} failed={counts.isError} />;
  const { publishes, ready, drafts, review, unhelpful } = counts.data;
  const left = publishes ? ready + review + unhelpful : drafts;
  if (left === 0) return null;
  return (
    <Tile href="/knowledge/pending" title={t('kb.widget.title')} tone="warn" value={String(left)} state={t(publishes ? 'kb.widget.left' : 'kb.widget.drafts')}
      {...(publishes && { note: t('kb.widget.note', { ready, review, unhelpful }) })} />
  );
}
