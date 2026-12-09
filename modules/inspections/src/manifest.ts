import type { ModuleManifest } from '@platform/contracts';

export const manifest: ModuleManifest = {
  id: 'inspections',
  permissions: {
    'inspections.read': ['admin', 'operator', 'viewer'],
    /** Inspects a closet and sends the report. */
    'inspections.run': ['admin', 'operator'],
    /** Closets, fields, schedule, recipients and retention. */
    'inspections.manage': ['admin'],
  },
  nav: [{ group: 'operations', path: '/inspections', labelKey: 'inspections.title', permission: 'inspections.read' }],
};
