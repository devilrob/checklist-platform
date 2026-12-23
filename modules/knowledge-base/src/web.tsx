import type { Me } from '@platform/contracts';
import type { Rights } from './web/common.js';
import { EditorPage } from './web/editor.js';
import { ListPage } from './web/list.js';
import { ManagePage } from './web/manage.js';
import { ViewPage } from './web/view.js';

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
  { path: '/knowledge/manage', needs: 'kb.write', render: (me: Me) => <ManagePage rights={rights(me)} /> },
  { path: '/knowledge/$id', render: (me: Me) => <ViewPage rights={rights(me)} /> },
  { path: '/knowledge/$id/edit', needs: 'kb.write', render: (me: Me) => <EditorPage rights={rights(me)} /> },
];
