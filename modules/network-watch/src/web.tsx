import { ClosetsPage } from './web/closets.js';
import { DevicesPage } from './web/devices.js';
import { HistoryPage } from './web/history.js';
import { NowPage } from './web/now.js';
import { SettingsPage } from './web/settings.js';

export { manifest } from './manifest.js';
export { help } from './help.js';
import { texts as base } from './web/texts.js';
import { NetworkStep } from './web/steps.js';
import { Widget } from './web/widget.js';

export const texts = {
  en: { network: { ...base.en.network, askAdmin: 'Ask an administrator to connect LibreNMS.', step: { title: 'Connect LibreNMS', text: 'Enter its address and token so the network can be checked.', cta: 'Connect' }, widget: { title: 'Network', none: 'No check yet', old: 'Old check', power: 'Power needs attention', powerOk: 'Power normal', powerNone: 'No power readings', note: 'Last check {{at}}', network: { healthy: 'Healthy', attention: 'Attention', unavailable: 'Unavailable' } } } },
  es: { network: { ...base.es.network, askAdmin: 'Pide a un administrador que conecte LibreNMS.', step: { title: 'Conecta LibreNMS', text: 'Escribe su dirección y su token para poder revisar la red.', cta: 'Conectar' }, widget: { title: 'Red', none: 'Sin revisión todavía', old: 'Revisión vieja', power: 'La energía necesita atención', powerOk: 'Energía normal', powerNone: 'Sin lecturas de energía', note: 'Última revisión {{at}}', network: { healthy: 'Sana', attention: 'Atención', unavailable: 'No disponible' } } } },
};
export const steps = [{ id: 'network', permission: 'network.settings', render: (report: (id: string, done: boolean) => void) => <NetworkStep report={report} /> }];
export const widgets = [{ permission: 'network.read', render: () => <Widget /> }];

export const pages = [
  { path: '/network', render: (me: { permissions: string[] }) => <NowPage permissions={me.permissions} /> },
  { path: '/network/closets', render: (me: { permissions: string[] }) => <ClosetsPage permissions={me.permissions} /> },
  { path: '/network/devices', render: (me: { permissions: string[] }) => <DevicesPage permissions={me.permissions} /> },
  { path: '/network/history', render: (me: { permissions: string[] }) => <HistoryPage permissions={me.permissions} /> },
  { path: '/network/settings', needs: 'network.settings', render: (me: { permissions: string[] }) => <SettingsPage permissions={me.permissions} /> },
];
