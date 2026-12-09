import type { ModuleManifest } from '@platform/contracts';

export const manifest: ModuleManifest = {
  id: 'network-watch',
  permissions: {
    'network.read': ['admin', 'operator', 'viewer'],
    'network.check': ['admin', 'operator'],
    'network.settings': ['admin'],
  },
  nav: [{ group: 'operations', path: '/network', labelKey: 'network.title', permission: 'network.read' }],
};
