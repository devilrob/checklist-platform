import type { ModuleManifest } from '@platform/contracts';

export const manifest: ModuleManifest = {
  id: 'inventory',
  permissions: {
    /** Sees the consolidated devices and what each system reports. */
    'inventory.read': ['admin', 'operator'],
    /** Uploads the exports of the systems, and removes an upload made by mistake. */
    'inventory.upload': ['admin', 'operator'],
    /** What each kind of device must be present in, host name patterns, staleness and retention. */
    'inventory.manage': ['admin'],
  },
  nav: [{ group: 'operations', path: '/inventory', labelKey: 'inventory.title', permission: 'inventory.read' }],
};
