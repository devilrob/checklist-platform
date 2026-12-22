import { ActivityPage } from './web/activity.js';
import { DetailPage } from './web/detail.js';
import { HealthPage } from './web/health.js';
import { ListPage } from './web/list.js';
import { MembershipPage } from './web/membership.js';
import { NewPage } from './web/new.js';
import { SettingsPage } from './web/settings.js';

export { manifest } from './manifest.js';
export { help } from './help.js';
export { texts } from './web/texts.js';

type Me = { permissions: string[] };

export const pages = [
  { path: '/provisioning', render: (me: Me) => <ListPage permissions={me.permissions} /> },
  { path: '/provisioning/new', needs: 'provisioning.create', render: (me: Me) => <NewPage permissions={me.permissions} /> },
  { path: '/provisioning/membership', needs: 'provisioning.review', render: (me: Me) => <MembershipPage permissions={me.permissions} /> },
  { path: '/provisioning/activity', needs: 'provisioning.manage', render: (me: Me) => <ActivityPage permissions={me.permissions} /> },
  { path: '/provisioning/health', needs: 'provisioning.manage', render: (me: Me) => <HealthPage permissions={me.permissions} /> },
  { path: '/provisioning/settings', needs: 'provisioning.manage', render: (me: Me) => <SettingsPage permissions={me.permissions} /> },
  { path: '/provisioning/$id', render: (me: Me) => <DetailPage permissions={me.permissions} /> },
];
