import { api, Badge, Boxes, Card } from '@platform/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '../forms.js';

export interface HealthNode { id: string; state: 'healthy' | 'degraded' | 'unhealthy' | 'unknown'; detail?: string; children?: HealthNode[] }
const TONE = { healthy: 'ok', degraded: 'warn', unhealthy: 'bad', unknown: 'neutral' } as const;

export const useHealth = () => useQuery({ queryKey: ['health-tree'], queryFn: () => api<HealthNode>('GET', '/api/system/health'), refetchInterval: 30_000 });

/** What works and what does not, one line each; a module shows up while it is switched on. */
export function HealthCards() {
  const { t } = useTranslation();
  const tree = useHealth();
  const parts = tree.data?.children ?? [];
  const groups = [{ id: 'server', nodes: parts.filter((node) => node.id !== 'modules') }, { id: 'modules', nodes: parts.find((node) => node.id === 'modules')?.children ?? [] }];
  return (
    <>
      <ErrorNotice error={tree.error} />
      {tree.data && (
        <Boxes name="core.health" className="grid items-start gap-4 lg:grid-cols-2">
          {groups.map((group) => (
            <Card key={group.id} title={t(`health.group.${group.id}`)}>
              <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
                {group.nodes.map((node) => (
                  <li key={node.id} className="flex flex-wrap items-center gap-2 py-2">
                    <span className="min-w-0 flex-1"><span className="font-medium">{t(`health.names.${node.id}`, { defaultValue: node.id })}</span>{node.detail && <span className="block opacity-80">{node.detail}</span>}</span>
                    <Badge tone={TONE[node.state]}>{t(`health.state.${node.state}`)}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </Boxes>
      )}
    </>
  );
}
