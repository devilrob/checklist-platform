import { DevicesPage } from './web/devices.js';
import { OverviewPage } from './web/overview.js';
import { SettingsPage } from './web/settings.js';

export { manifest } from './manifest.js';
export { texts } from './web/texts.js';

export const pages = [
  { path: '/network', render: (me: { permissions: string[] }) => <OverviewPage permissions={me.permissions} /> },
  { path: '/network/devices', render: () => <DevicesPage /> },
  { path: '/network/settings', render: () => <SettingsPage /> },
];
