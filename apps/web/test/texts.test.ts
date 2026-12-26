import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CORE_PERMISSIONS } from '@platform/contracts';
import { describe, expect, it } from 'vitest';
import { en, es } from '../src/texts.js';

const root = join(import.meta.dirname, '..', '..', '..', 'modules');
/** Every key a person can see. The audit phrases are left out: English composes them from the code. */
const keys = (value: object, path = ''): string[] => Object.entries(value).flatMap(([key, entry]) => (path === '.actions' ? [] : typeof entry === 'object' ? keys(entry as object, `${path}.${key}`) : [`${path}.${key}`]));

describe('texts of the shell', () => {
  it('has the same ones in both languages', () => {
    expect(keys(es).sort()).toEqual(keys(en).sort());
  });

  it('says every permission in words, in both languages', () => {
    const declared = readdirSync(root).flatMap((name) => [...readFileSync(join(root, name, 'src', 'manifest.ts'), 'utf8').matchAll(/'([a-z]+(?:\.[a-z]+)+)': \[/g)].map((match) => match[1]!));
    expect(declared.length).toBeGreaterThan(20);
    for (const permission of [...Object.keys(CORE_PERMISSIONS), ...declared]) {
      const key = permission.replaceAll('.', '_');
      for (const texts of [en, es]) expect(Object.keys(texts.groups.can), permission).toContain(key);
      if (!(permission in CORE_PERMISSIONS)) expect(Object.keys(es.groups.area), permission).toContain(permission.split('.')[0]);
    }
  });
});
