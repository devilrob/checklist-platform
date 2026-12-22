import { InventoryPage } from './web/inventory.js';
import { VulnerabilitiesPage } from './web/vulnerabilities.js';
import { NotesPage } from './web/notes.js';
import { SettingsPage } from './web/settings.js';

export { manifest } from './manifest.js';
export { help } from './help.js';
import { texts as base } from './web/texts.js';
import { Widget } from './web/widget.js';

export const texts = {
  en: { inventory: { ...base.en.inventory, widget: { title: 'Open vulnerabilities', none: 'No scan loaded', overdue: '{{count}} past their term', onTime: 'None past their term', note: '{{critical}} critical, {{high}} high (after the scan of {{date}})' } } },
  es: { inventory: { ...base.es.inventory, widget: { title: 'Vulnerabilidades abiertas', none: 'Sin escaneo cargado', overdue: '{{count}} fuera de plazo', onTime: 'Ninguna fuera de plazo', note: '{{critical}} críticas, {{high}} altas (tras el escaneo del {{date}})' } } },
};
export const widgets = [{ permission: 'inventory.vulns.read', render: () => <Widget /> }];

type Me = { permissions: string[] };

export const pages = [
  { path: '/inventory', render: (me: Me) => <InventoryPage permissions={me.permissions} /> },
  { path: '/inventory/notes', render: (me: Me) => <NotesPage permissions={me.permissions} /> },
  { path: '/inventory/vulnerabilities', needs: 'inventory.vulns.read', render: (me: Me) => <VulnerabilitiesPage permissions={me.permissions} /> },
  { path: '/inventory/settings', needs: 'inventory.manage', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
];
