import type { Me } from '@platform/contracts';
import type { Rights } from './web/common.js';
import { EditorPage } from './web/editor.js';
import { ListPage } from './web/list.js';
import { PendingPage } from './web/pending.js';
import { SettingsPage } from './web/settings.js';
import { ViewPage } from './web/view.js';
import { Widget } from './web/widget.js';

export { manifest } from './manifest.js';
export { help } from './help.js';
export { texts } from './web/texts.js';

const rights = (me: Me): Rights => ({
  write: me.permissions.includes('kb.write'),
  publish: me.permissions.includes('kb.publish'),
  admin: me.permissions.includes('kb.admin'),
});

export const pages = [
  { path: '/knowledge', render: (me: Me) => <ListPage rights={rights(me)} /> },
  { path: '/knowledge/new', needs: 'kb.write', render: (me: Me) => <EditorPage rights={rights(me)} /> },
  { path: '/knowledge/pending', needs: 'kb.write', render: (me: Me) => <PendingPage rights={rights(me)} /> },
  { path: '/knowledge/settings', needs: 'kb.write', render: (me: Me) => <SettingsPage rights={rights(me)} /> },
  { path: '/knowledge/$id', render: (me: Me) => <ViewPage rights={rights(me)} /> },
  { path: '/knowledge/$id/edit', needs: 'kb.write', render: (me: Me) => <EditorPage rights={rights(me)} /> },
];

export const widgets = [{ permission: 'kb.write', render: () => <Widget /> }];
