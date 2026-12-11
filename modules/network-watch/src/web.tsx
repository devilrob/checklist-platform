import { DevicesPage } from './web/devices.js';
import { OverviewPage } from './web/overview.js';
import { SettingsPage } from './web/settings.js';

export { manifest } from './manifest.js';
import { texts as base } from './web/texts.js';
import { Widget } from './web/widget.js';

export const texts = {
  en: { network: { ...base.en.network, widget: { title: 'Network', none: 'No check yet', power: 'Power needs attention', powerOk: 'Power normal', powerNone: 'No power readings', note: 'Last check {{at}}', network: { healthy: 'Healthy', attention: 'Attention', unavailable: 'Unavailable' } } } },
  es: { network: { ...base.es.network, widget: { title: 'Red', none: 'Sin revisión todavía', power: 'La energía necesita atención', powerOk: 'Energía normal', powerNone: 'Sin lecturas de energía', note: 'Última revisión {{at}}', network: { healthy: 'Sana', attention: 'Atención', unavailable: 'No disponible' } } } },
};
export const widgets = [{ permission: 'network.read', render: () => <Widget /> }];

export const pages = [
  { path: '/network', render: (me: { permissions: string[] }) => <OverviewPage permissions={me.permissions} /> },
  { path: '/network/devices', render: () => <DevicesPage /> },
  { path: '/network/settings', render: () => <SettingsPage /> },
];
