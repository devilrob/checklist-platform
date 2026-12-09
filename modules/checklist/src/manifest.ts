import type { ModuleManifest } from '@platform/contracts';

export const manifest: ModuleManifest = {
  id: 'checklist',
  permissions: {
    'checklist.read': ['admin', 'operator', 'viewer'],
    /** Fills in and sends the checklist. */
    'checklist.run': ['admin', 'operator'],
    /** Templates, schedule, recipients and retention. */
    'checklist.manage': ['admin'],
  },
  nav: [{ group: 'operations', path: '/checklist', labelKey: 'checklist.title', permission: 'checklist.read' }],
};
