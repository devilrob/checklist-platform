import { CORE_PERMISSIONS } from '@platform/contracts';
import { describe, expect, it } from 'vitest';
import { webModules } from '../src/modules.js';
import { en, es } from '../src/texts.js';

/** Every key a person can see. The audit phrases are left out: English composes them from the code. */
const keys = (value: object, path = ''): string[] => Object.entries(value).flatMap(([key, entry]) => (path === '.actions' ? [] : typeof entry === 'object' ? keys(entry as object, `${path}.${key}`) : [`${path}.${key}`]));

describe('texts of the shell', () => {
  it('has the same ones in both languages', () => {
    expect(keys(es).sort()).toEqual(keys(en).sort());
  });

  it('says every permission in words, in both languages', () => {
    const declared = webModules.flatMap((module) => Object.keys(module.manifest.permissions));
    expect(declared.length).toBeGreaterThan(20);
    for (const permission of [...Object.keys(CORE_PERMISSIONS), ...declared]) {
      const key = permission.replaceAll('.', '_');
      for (const texts of [en, es]) expect(Object.keys(texts.groups.can), permission).toContain(key);
      if (!(permission in CORE_PERMISSIONS)) expect(Object.keys(es.groups.area), permission).toContain(permission.split('.')[0]);
    }
  });
});
