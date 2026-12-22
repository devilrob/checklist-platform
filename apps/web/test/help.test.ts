import type { HelpBook } from '@platform/contracts';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { coreHelp } from '../src/help-core.js';

const root = join(import.meta.dirname, '..', '..', '..', 'modules');
const modules = readdirSync(root).filter((name) => existsSync(join(root, name, 'src', 'manifest.ts')));

async function book(name: string): Promise<HelpBook> {
  return ((await import(pathToFileURL(join(root, name, 'src', 'help.ts')).href)) as { help: HelpBook }).help;
}

function check(label: string, entry: HelpBook) {
  describe(label, () => {
    it('is written in both languages with the same shape', () => {
      expect(entry.en.sections.length).toBe(entry.es.sections.length);
      entry.en.sections.forEach((section, index) => expect(section.steps?.length ?? 0).toBe(entry.es.sections[index]?.steps?.length ?? 0));
    });
    it.each(['en', 'es'] as const)('has no empty part in %s', (lang) => {
      const doc = entry[lang];
      expect(doc.title.trim()).not.toBe('');
      expect(doc.summary.trim()).not.toBe('');
      expect(doc.sections.length).toBeGreaterThanOrEqual(3);
      for (const section of doc.sections) {
        expect(section.title.trim()).not.toBe('');
        expect(Boolean(section.text?.trim()) || (section.steps?.length ?? 0) > 0).toBe(true);
      }
    });
  });
}

const books = await Promise.all(modules.map(async (name) => [name, await book(name)] as const));

describe('help', () => {
  it('finds the modules', () => expect(modules.length).toBeGreaterThanOrEqual(8));
  it.each(modules)('module %s ships its own help', (name) => expect(existsSync(join(root, name, 'src', 'help.ts'))).toBe(true));
  for (const [name, entry] of books) check(`module ${name}`, entry);
  for (const [id, entry] of Object.entries(coreHelp)) check(`core ${id}`, entry);
});
