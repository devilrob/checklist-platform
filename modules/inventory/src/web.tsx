import { InventoryPage } from './web/inventory.js';
import { VulnerabilitiesPage } from './web/vulnerabilities.js';
import { SettingsPage } from './web/settings.js';

export { manifest } from './manifest.js';
export { texts } from './web/texts.js';

type Me = { permissions: string[] };

export const pages = [
  { path: '/inventory', render: (me: Me) => <InventoryPage permissions={me.permissions} /> },
  { path: '/inventory/vulnerabilities', render: (me: Me) => <VulnerabilitiesPage permissions={me.permissions} /> },
  { path: '/inventory/settings', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
];
