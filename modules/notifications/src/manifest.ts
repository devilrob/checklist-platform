import type { ModuleManifest } from '@platform/contracts';

export const manifest: ModuleManifest = {
  id: 'notifications',
  permissions: {
    'notifications.read': ['admin', 'operator'],
    /** Sends notices and updates, archives, resends and revokes links. */
    'notifications.send': ['admin'],
    /** Templates, default recipients, public address and retention. */
    'notifications.manage': ['admin'],
  },
  nav: [{ group: 'operations', path: '/notifications', labelKey: 'notifications.title', permission: 'notifications.read' }],
};
