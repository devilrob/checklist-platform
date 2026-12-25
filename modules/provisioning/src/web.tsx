import { DetailPage } from './web/detail.js';
import { HistoryPage } from './web/history.js';
import { MembershipPage } from './web/membership.js';
import { NewPage } from './web/new.js';
import { NowPage } from './web/now.js';
import { SettingsPage } from './web/settings.js';
import type { Me } from './web/common.js';
import { Widget } from './web/widget.js';

export { manifest } from './manifest.js';
export { help } from './help.js';
export { texts } from './web/texts.js';
export const widgets = [{ permission: 'provisioning.read', render: () => <Widget /> }];

export const pages = [
  { path: '/provisioning', render: (me: Me) => <NowPage me={me} /> },
  { path: '/provisioning/new', needs: 'provisioning.create', render: (me: Me) => <NewPage me={me} /> },
  { path: '/provisioning/membership', needs: 'provisioning.review', render: (me: Me) => <MembershipPage me={me} /> },
  { path: '/provisioning/history', needs: ['provisioning.read', 'provisioning.review'], render: (me: Me) => <HistoryPage me={me} /> },
  { path: '/provisioning/settings', needs: 'provisioning.manage', render: (me: Me) => <SettingsPage me={me} /> },
  { path: '/provisioning/$id', render: (me: Me) => <DetailPage me={me} /> },
];
