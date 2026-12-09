import { CompliancePage } from './web/compliance.js';
import { DetailPage } from './web/detail.js';
import { HistoryPage } from './web/history.js';
import { RunPage } from './web/run.js';
import { SettingsPage } from './web/settings.js';
import { TemplatesPage } from './web/templates.js';

export { manifest } from './manifest.js';
export { texts } from './web/texts.js';

type Me = { permissions: string[] };

export const pages = [
  { path: '/checklist', render: (me: Me) => <RunPage permissions={me.permissions} /> },
  { path: '/checklist/history', render: (me: Me) => <HistoryPage permissions={me.permissions} /> },
  { path: '/checklist/history/$id', render: (me: Me) => <DetailPage permissions={me.permissions} /> },
  { path: '/checklist/compliance', render: (me: Me) => <CompliancePage permissions={me.permissions} /> },
  { path: '/checklist/templates', render: (me: Me) => <TemplatesPage permissions={me.permissions} /> },
  { path: '/checklist/settings', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
];
