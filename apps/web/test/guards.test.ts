import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..', '..', 'modules');
const modules = readdirSync(root).filter((name) => existsSync(join(root, name, 'src', 'web.tsx')));

describe('page permissions', () => {
  it.each(modules)('every permission a page of %s asks for is one the module declares', (name) => {
    const web = readFileSync(join(root, name, 'src', 'web.tsx'), 'utf8');
    const manifest = readFileSync(join(root, name, 'src', 'manifest.ts'), 'utf8');
    for (const match of web.matchAll(/needs: '([^']+)'/g)) expect(manifest, `${name}: ${match[1]}`).toContain(`'${match[1]}'`);
  });
});
