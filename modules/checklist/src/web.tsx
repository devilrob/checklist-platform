import { Navigate } from '@tanstack/react-router';
import { CompliancePage } from './web/compliance.js';
import { DetailPage } from './web/detail.js';
import { HistoryPage } from './web/history.js';
import { SettingsPage } from './web/settings.js';
import { TemplatesPage } from './web/templates.js';
import { TodayPage } from './web/today.js';

import { texts as base } from './web/texts.js';
import { ChecklistStep } from './web/steps.js';
import { Widget } from './web/widget.js';

export { manifest } from './manifest.js';
export { help } from './help.js';
export const texts = {
  en: { checklist: { ...base.en.checklist, askAdmin: 'Ask an administrator to create the first checklist.', step: { title: 'Create the first checklist', text: 'Add a template with the points to check; people then fill it in from Today.', cta: 'Create a checklist' }, widget: { title: 'Checklist', none: 'Nothing scheduled', ok: 'Up to date', behind: 'Behind', note: '{{submitted}} of {{expected}} sent in the last 30 days; {{missed}} missed today' } } },
  es: { checklist: { ...base.es.checklist, askAdmin: 'Pide a un administrador que cree el primer checklist.', step: { title: 'Crea el primer checklist', text: 'Agrega una plantilla con los puntos a revisar; luego se llena desde Hoy.', cta: 'Crear checklist' }, widget: { title: 'Checklist', none: 'Nada programado', ok: 'Al día', behind: 'Atrasado', note: '{{submitted}} de {{expected}} enviados en los últimos 30 días; {{missed}} sin enviar hoy' } } },
};
export const steps = [{ id: 'checklist', permission: 'checklist.manage', render: (report: (id: string, done: boolean) => void) => <ChecklistStep report={report} /> }];
export const widgets = [{ permission: 'checklist.read', render: () => <Widget /> }];

type Me = { permissions: string[] };

export const pages = [
  // Someone who may only read has nothing to fill in here: the history is what they came for.
  { path: '/checklist', render: (me: Me) => me.permissions.includes('checklist.run') ? <TodayPage permissions={me.permissions} /> : <Navigate to="/checklist/history" replace /> },
  { path: '/checklist/history', render: (me: Me) => <HistoryPage permissions={me.permissions} /> },
  { path: '/checklist/history/$id', render: (me: Me) => <DetailPage permissions={me.permissions} /> },
  { path: '/checklist/compliance', render: (me: Me) => <CompliancePage permissions={me.permissions} /> },
  { path: '/checklist/templates', needs: 'checklist.manage', render: (me: Me) => <TemplatesPage permissions={me.permissions} /> },
  { path: '/checklist/settings', needs: 'checklist.manage', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
];
