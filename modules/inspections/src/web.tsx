import { ClosetsPage } from './web/closets.js';
import { CompliancePage } from './web/compliance.js';
import { DetailPage } from './web/detail.js';
import { FieldsPage } from './web/fields.js';
import { HistoryPage } from './web/history.js';
import { RunPage } from './web/run.js';
import { SettingsPage } from './web/settings.js';

export { manifest } from './manifest.js';
export { texts } from './web/texts.js';

type Me = { permissions: string[] };

export const pages = [
  { path: '/inspections', render: (me: Me) => <RunPage permissions={me.permissions} /> },
  { path: '/inspections/history', render: (me: Me) => <HistoryPage permissions={me.permissions} /> },
  { path: '/inspections/history/$id', render: (me: Me) => <DetailPage permissions={me.permissions} /> },
  { path: '/inspections/compliance', render: (me: Me) => <CompliancePage permissions={me.permissions} /> },
  { path: '/inspections/closets', render: (me: Me) => <ClosetsPage permissions={me.permissions} /> },
  { path: '/inspections/fields', render: (me: Me) => <FieldsPage permissions={me.permissions} /> },
  { path: '/inspections/settings', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
];
