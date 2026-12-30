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
    /** Registers devices, and changes what is kept about them. */
    'inventory.devices.write': ['admin', 'operator'],
    /** Sees who has each device, and the data marked as personal. */
    'inventory.people.read': ['admin', 'operator'],
    /** Sees where the credentials of a device are kept, and writes it. */
    'inventory.credentials.read': ['admin'],
    /** Says what each kind of device must be in and carry. */
    'inventory.templates.manage': ['admin'],
    /** Approves a change of a template that has to comply with SOX, asked for by someone else. */
    'inventory.templates.approve': ['admin'],
    /** Writes why a device is missing something. */
    'inventory.notes.write': ['admin', 'operator'],
    /** Turns such a note into an approved exception. */
    'inventory.notes.approve': ['admin'],
    /** Sees findings, coverage and the reports they came from. */
    'inventory.vulns.read': ['admin', 'operator'],
    /** Loads Greenbone reports. */
    'inventory.vulns.upload': ['admin', 'operator'],
    /** Assigns findings, records fixes and asks for a risk to be accepted. */
    'inventory.vulns.work': ['admin', 'operator'],
    /** Accepts or rejects a risk someone else asked to accept. */
    'inventory.vulns.approve': ['admin'],
  },
  nav: [{ group: 'operations', path: '/inventory', labelKey: 'inventory.title', permission: 'inventory.read' }],
};
