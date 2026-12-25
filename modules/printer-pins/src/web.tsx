import { HistoryPage } from './web/history.js';
import { NewPage } from './web/new.js';
import { NowPage } from './web/now.js';
import { PeoplePage } from './web/people.js';
import { SettingsPage } from './web/settings.js';
import { Widget } from './web/widget.js';

export { manifest } from './manifest.js';
export { help } from './help.js';
export { texts } from './web/texts.js';

export const pages = [
  { path: '/printers', render: () => <NowPage /> },
  { path: '/printers/new', render: () => <NewPage /> },
  { path: '/printers/people', render: () => <PeoplePage /> },
  { path: '/printers/history', render: () => <HistoryPage /> },
  { path: '/printers/settings', render: () => <SettingsPage /> },
];

export const widgets = [{ permission: 'printers.manage', render: () => <Widget /> }];
