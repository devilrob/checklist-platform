import { api, Card } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';

interface Node { id: string; state: 'healthy' | 'degraded' | 'unhealthy' | 'unknown'; detail?: string; children?: Node[] }

function Row({ node, depth }: { node: Node; depth: number }) {
  const { t } = useTranslation();
  return (
    <>
      <li style={{ paddingLeft: depth * 16 }}>
        <span aria-hidden="true">{{ healthy: '●', degraded: '▲', unhealthy: '✖', unknown: '○' }[node.state]}</span>{' '}
        <strong>{t(`health.names.${node.id}`, { defaultValue: node.id })}</strong> — {t(`health.state.${node.state}`)}
        {node.detail ? ` (${node.detail})` : ''}
      </li>
      {node.children?.map((child) => <Row key={child.id} node={child} depth={depth + 1} />)}
    </>
  );
}

/** What works and what does not, one line each; a module shows up while it is switched on. */
export function HealthCard() {
  const { t } = useTranslation();
  const tree = useQuery({ queryKey: ['health-tree'], queryFn: () => api<Node>('GET', '/api/system/health'), refetchInterval: 30_000 });
  return (
    <Card title={t('health.title')}>
      <ErrorNotice error={tree.error} />
      {tree.data && <ul className="space-y-1 text-sm"><Row node={tree.data} depth={0} /></ul>}
    </Card>
  );
}
