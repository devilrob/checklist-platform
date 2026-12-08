import type { ModuleManifest } from '@platform/contracts';

export const manifest: ModuleManifest = {
  id: 'knowledge-base',
  permissions: {
    'kb.read': ['admin', 'operator', 'viewer'],
    /** Drafts and templates. */
    'kb.write': ['admin', 'operator'],
    /** What readers see. */
    'kb.publish': ['admin'],
    /** Categories, systems, trash and file deletion. */
    'kb.admin': ['admin'],
  },
  nav: [{ group: 'knowledge', path: '/knowledge', labelKey: 'kb.title', permission: 'kb.read' }],
};
