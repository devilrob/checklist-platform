import { ComposePage } from './web/compose.js';
import { DetailPage } from './web/detail.js';
import { HistoryPage } from './web/history.js';
import { NowPage } from './web/now.js';
import { SettingsPage } from './web/settings.js';
import { TemplatesPage } from './web/templates.js';

export { manifest } from './manifest.js';
export { help } from './help.js';
export { StatusPage } from './web/public.js';
import { texts as base } from './web/texts.js';
import { Widget } from './web/widget.js';

export const texts = {
  en: { notifications: { ...base.en.notifications, widget: { title: 'Open notices', none: 'None open', open: 'Open now', look: '{{count}} need a look', look_one: '1 needs a look' } } },
  es: { notifications: { ...base.es.notifications, widget: { title: 'Avisos abiertos', none: 'Ninguno abierto', open: 'Abiertos ahora', look: 'Hay que mirar {{count}}', look_one: 'Hay que mirar 1' } } },
};
export const widgets = [{ permission: 'notifications.read', render: () => <Widget /> }];

type Me = { id: string; permissions: string[] };

export const pages = [
  { path: '/notifications', render: (me: Me) => <NowPage me={me} /> },
  { path: '/notifications/history', render: (me: Me) => <HistoryPage me={me} /> },
  { path: '/notifications/new', needs: 'notifications.send', render: (me: Me) => <ComposePage me={me} /> },
  { path: '/notifications/templates', needs: 'notifications.manage', render: (me: Me) => <TemplatesPage permissions={me.permissions} /> },
  { path: '/notifications/settings', needs: 'notifications.manage', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
  { path: '/notifications/$id', render: (me: Me) => <DetailPage me={me} /> },
];
