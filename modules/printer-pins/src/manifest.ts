import type { ModuleManifest } from '@platform/contracts';

export const manifest: ModuleManifest = {
  id: 'printer-pins',
  /** Printer codes are personal: only administrators handle them. */
  permissions: { 'printers.manage': ['admin'] },
  nav: [{ group: 'users', path: '/printers', labelKey: 'printers.title', permission: 'printers.manage' }],
};
