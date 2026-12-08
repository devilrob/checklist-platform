import type { ModuleManifest } from '@platform/contracts';

export const manifest: ModuleManifest = {
  id: 'knowledge-base',
  permissions: { 'kb.read': ['admin', 'operator', 'viewer'], 'kb.write': ['admin', 'operator'] },
  nav: [{ group: 'knowledge', path: '/knowledge', labelKey: 'kb.title', permission: 'kb.read' }],
};
