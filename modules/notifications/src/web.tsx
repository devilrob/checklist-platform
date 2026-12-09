import { ComposePage } from './web/compose.js';
import { DetailPage } from './web/detail.js';
import { ListPage } from './web/list.js';
import { SettingsPage } from './web/settings.js';
import { TemplatesPage } from './web/templates.js';

export { manifest } from './manifest.js';
export { StatusPage } from './web/public.js';
export { texts } from './web/texts.js';

type Me = { permissions: string[] };

export const pages = [
  { path: '/notifications', render: (me: Me) => <ListPage permissions={me.permissions} /> },
  { path: '/notifications/new', render: (me: Me) => <ComposePage permissions={me.permissions} /> },
  { path: '/notifications/templates', render: (me: Me) => <TemplatesPage permissions={me.permissions} /> },
  { path: '/notifications/settings', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
  { path: '/notifications/$id', render: (me: Me) => <DetailPage permissions={me.permissions} /> },
];
