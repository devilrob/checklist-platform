import { ClosetsPage } from './web/closets.js';
import { CompliancePage } from './web/compliance.js';
import { DetailPage } from './web/detail.js';
import { FieldsPage } from './web/fields.js';
import { HistoryPage } from './web/history.js';
import { RunPage } from './web/run.js';
import { SettingsPage } from './web/settings.js';

export { manifest } from './manifest.js';
import { texts as base } from './web/texts.js';
import { Widget } from './web/widget.js';

export const texts = {
  en: { inspections: { ...base.en.inspections, widget: { title: 'Closet inspections', none: 'Nothing expected', ok: 'Up to date', behind: 'Behind', note: '{{done}} of {{expected}} done in the last 30 days; {{stale}} closets over 30 days without one' } } },
  es: { inspections: { ...base.es.inspections, widget: { title: 'Inspección de closets', none: 'Nada esperado', ok: 'Al día', behind: 'Atrasada', note: '{{done}} de {{expected}} hechas en los últimos 30 días; {{stale}} closets con más de 30 días sin una' } } },
};
export const widgets = [{ permission: 'inspections.read', render: () => <Widget /> }];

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
