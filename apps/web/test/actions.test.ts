import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import { actionText } from '../src/action-text.js';
import { en, es } from '../src/texts.js';

const root = join(import.meta.dirname, '..', '..', '..');

describe('audit action words', () => {
  it('has the same areas in both languages', () => {
    expect(Object.keys(es.actions.areas).sort()).toEqual(Object.keys(en.actions.areas).sort());
  });
  it('translates the areas of the actions the API records', async () => {
    const instance = i18next.createInstance();
    await instance.init({ lng: 'es', resources: { es: { translation: es } } });
    const source = readFileSync(join(root, 'apps', 'api', 'src', 'guard.ts'), 'utf8');
    expect(source).toContain('permission.denied');
    expect(instance.t('actions.areas.permission')).toBe('Permisos');
    expect(instance.t('actions.words.denied')).toBe('denegado');
    expect(instance.t('actions.areas.notifications')).toBe('Avisos de TI');
  });
  it('makes the participle agree with its noun in Spanish', async () => {
    const instance = i18next.createInstance();
    await instance.init({ lng: 'es', resources: { es: { translation: es } } });
    expect(actionText('checklist.template.created', instance.t)).toBe('Checklist diario: plantilla creada');
    expect(actionText('settings.saved', instance.t)).toBe('Ajustes: guardado');
    expect(actionText('inventory.settings.saved', instance.t)).toBe('Inventario: ajustes guardados');
    expect(actionText('inventory.notes.saved', instance.t)).toBe('Inventario: notas guardadas');
    expect(actionText('something.unknown.thing', instance.t)).toBe('Something: unknown thing');
  });
  it('has a whole phrase for the actions that do not read well word by word', async () => {
    const instance = i18next.createInstance();
    await instance.init({ lng: 'es', resources: { es: { translation: es } } });
    expect(actionText('notifications.link.revoked', instance.t)).toBe('Avisos de TI: enlace revocado');
    expect(actionText('provisioning.cloud.applied', instance.t)).toBe('Alta de usuarios: cambio en Microsoft 365 aplicado');
    expect(actionText('permission.denied', instance.t)).toBe('Permisos: denegado');
    expect(actionText('inspections.submitted', instance.t)).toBe('Inspección de armarios: respuestas enviadas');
  });
});
