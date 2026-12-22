import { ComposePage } from './web/compose.js';
import { DetailPage } from './web/detail.js';
import { ListPage } from './web/list.js';
import { SettingsPage } from './web/settings.js';
import { TemplatesPage } from './web/templates.js';

export { manifest } from './manifest.js';
export { help } from './help.js';
export { StatusPage } from './web/public.js';
import { texts as base } from './web/texts.js';
import { Widget } from './web/widget.js';

export const texts = {
  en: { notifications: { ...base.en.notifications, widget: { title: 'Open incidents', none: 'None open', open: 'Open now' } } },
  es: { notifications: { ...base.es.notifications, widget: { title: 'Incidentes abiertos', none: 'Ninguno abierto', open: 'Abiertos ahora' } } },
};
export const widgets = [{ permission: 'notifications.read', render: () => <Widget /> }];

type Me = { permissions: string[] };

export const pages = [
  { path: '/notifications', render: (me: Me) => <ListPage permissions={me.permissions} /> },
  { path: '/notifications/new', needs: 'notifications.send', render: (me: Me) => <ComposePage permissions={me.permissions} /> },
  { path: '/notifications/templates', needs: 'notifications.manage', render: (me: Me) => <TemplatesPage permissions={me.permissions} /> },
  { path: '/notifications/settings', needs: 'notifications.manage', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
  { path: '/notifications/$id', render: (me: Me) => <DetailPage permissions={me.permissions} /> },
];
