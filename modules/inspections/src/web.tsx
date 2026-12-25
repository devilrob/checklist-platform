import { Navigate } from '@tanstack/react-router';
import { ClosetsPage } from './web/closets.js';
import { CompliancePage } from './web/compliance.js';
import { DetailPage } from './web/detail.js';
import { FieldsPage } from './web/fields.js';
import { HistoryPage } from './web/history.js';
import { SettingsPage } from './web/settings.js';
import { TodayPage } from './web/today.js';

export { manifest } from './manifest.js';
export { help } from './help.js';
import { texts as base } from './web/texts.js';
import { InspectionsStep } from './web/steps.js';
import { Widget } from './web/widget.js';

export const texts = {
  en: { inspections: { ...base.en.inspections, askAdmin: 'Ask an administrator to add the first closet.', step: { title: 'Add the first closet', text: 'List the closets to inspect; each one gets its own inspection.', cta: 'Add a closet' }, widget: { title: 'Closet inspections', none: 'Nothing expected', ok: 'Up to date', behind: 'Behind', note: '{{done}} of {{expected}} done in the last 30 days; {{stale}} closets over 30 days without one' } } },
  es: { inspections: { ...base.es.inspections, askAdmin: 'Pide a un administrador que agregue el primer closet.', step: { title: 'Agrega el primer closet', text: 'Registra los closets a inspeccionar; cada uno tiene su inspección.', cta: 'Agregar un closet' }, widget: { title: 'Inspección de closets', none: 'Nada esperado', ok: 'Al día', behind: 'Atrasada', note: '{{done}} de {{expected}} hechas en los últimos 30 días; {{stale}} closets con más de 30 días sin una' } } },
};
export const steps = [{ id: 'inspections', permission: 'inspections.manage', render: (report: (id: string, done: boolean) => void) => <InspectionsStep report={report} /> }];
export const widgets = [{ permission: 'inspections.read', render: () => <Widget /> }];

type Me = { permissions: string[] };

export const pages = [
  // Someone who may only read has nothing to fill in here: the history is what they came for.
  { path: '/inspections', render: (me: Me) => me.permissions.includes('inspections.run') ? <TodayPage permissions={me.permissions} /> : <Navigate to="/inspections/history" replace /> },
  { path: '/inspections/history', render: (me: Me) => <HistoryPage permissions={me.permissions} /> },
  { path: '/inspections/history/$id', render: (me: Me) => <DetailPage permissions={me.permissions} /> },
  { path: '/inspections/compliance', render: (me: Me) => <CompliancePage permissions={me.permissions} /> },
  { path: '/inspections/closets', needs: 'inspections.manage', render: (me: Me) => <ClosetsPage permissions={me.permissions} /> },
  { path: '/inspections/fields', needs: 'inspections.manage', render: (me: Me) => <FieldsPage permissions={me.permissions} /> },
  { path: '/inspections/settings', needs: 'inspections.manage', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
];
