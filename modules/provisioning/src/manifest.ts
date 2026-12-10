import type { ModuleManifest } from '@platform/contracts';

export const manifest: ModuleManifest = {
  id: 'provisioning',
  permissions: {
    /** Sees requests and what is still missing for each new user. */
    'provisioning.read': ['admin', 'operator'],
    /** Looks people and groups up in the directory and creates accounts. */
    'provisioning.create': ['admin'],
    /** Looks at what a person belongs to, in Active Directory and Microsoft 365. */
    'provisioning.review': ['admin', 'operator'],
    /** Adds a person to a group or takes them out, after asking for their password again. */
    'provisioning.change': ['admin'],
    /** Directory connection, protected groups, retention and the switch between simulation and real changes. */
    'provisioning.manage': ['admin'],
  },
  nav: [{ group: 'operations', path: '/provisioning', labelKey: 'provisioning.title', permission: 'provisioning.read' }],
};
