import { DetailPage } from './web/detail.js';
import { ListPage } from './web/list.js';
import { MembershipPage } from './web/membership.js';
import { NewPage } from './web/new.js';
import { SettingsPage } from './web/settings.js';

export { manifest } from './manifest.js';
export { texts } from './web/texts.js';

type Me = { permissions: string[] };

export const pages = [
  { path: '/provisioning', render: (me: Me) => <ListPage permissions={me.permissions} /> },
  { path: '/provisioning/new', render: (me: Me) => <NewPage permissions={me.permissions} /> },
  { path: '/provisioning/membership', render: (me: Me) => <MembershipPage permissions={me.permissions} /> },
  { path: '/provisioning/settings', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
  { path: '/provisioning/$id', render: (me: Me) => <DetailPage permissions={me.permissions} /> },
];
