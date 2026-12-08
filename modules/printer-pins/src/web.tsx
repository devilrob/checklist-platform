import { ListPage } from './web/list.js';
import { PersonPage } from './web/person.js';
import { SetupPage } from './web/setup.js';

export { manifest } from './manifest.js';
export { texts } from './web/texts.js';

export const pages = [
  { path: '/printers', render: () => <ListPage /> },
  { path: '/printers/new', render: () => <PersonPage /> },
  { path: '/printers/setup', render: () => <SetupPage /> },
  { path: '/printers/$id', render: () => <PersonPage /> },
];
