import { InventoryPage } from './web/inventory.js';
import { VulnerabilitiesPage } from './web/vulnerabilities.js';
import { NotesPage } from './web/notes.js';
import { RegisterPage } from './web/register.js';
import { ReportsPage } from './web/reports.js';
import { SettingsPage } from './web/settings.js';
import { SourcesPage } from './web/sources.js';
import { TemplatesPage } from './web/templates.js';

export { manifest } from './manifest.js';
export { help } from './help.js';
import { texts as base } from './web/texts.js';
import { Widget } from './web/widget.js';

export const texts = {
  en: { inventory: { ...base.en.inventory, widget: { title: 'Open vulnerabilities', none: 'No scan loaded', noneThisMonth: 'No scan has ended this month', lastScan: 'Last scan: {{date}}', overdue: '{{count}} past their term', onTime: 'None past their term', note: '{{critical}} critical, {{high}} high (after the scan of {{date}})' } } },
  es: { inventory: { ...base.es.inventory, widget: { title: 'Vulnerabilidades abiertas', none: 'Sin escaneo cargado', noneThisMonth: 'Ningún escaneo terminó este mes', lastScan: 'Último escaneo: {{date}}', overdue: '{{count}} fuera de plazo', onTime: 'Ninguna fuera de plazo', note: '{{critical}} críticas, {{high}} altas (tras el escaneo del {{date}})' } } },
};
export const widgets = [{ permission: 'inventory.vulns.read', render: () => <Widget /> }];

type Me = { email: string; permissions: string[] };

export const pages = [
  { path: '/inventory', render: (me: Me) => <InventoryPage permissions={me.permissions} /> },
  { path: '/inventory/register', render: (me: Me) => <RegisterPage permissions={me.permissions} /> },
  { path: '/inventory/notes', render: (me: Me) => <NotesPage permissions={me.permissions} /> },
  { path: '/inventory/vulnerabilities', needs: 'inventory.vulns.read', render: (me: Me) => <VulnerabilitiesPage permissions={me.permissions} /> },
  { path: '/inventory/reports', needs: 'inventory.vulns.read', render: (me: Me) => <ReportsPage permissions={me.permissions} /> },
  { path: '/inventory/sources', render: (me: Me) => <SourcesPage permissions={me.permissions} /> },
  { path: '/inventory/templates', render: (me: Me) => <TemplatesPage permissions={me.permissions} email={me.email} /> },
  { path: '/inventory/settings', needs: 'inventory.manage', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
];
