import { describe, expect, it } from 'vitest';
import { addressesIn, givenBy, LISTS, mergeValues, namesIn, personOf, personText, SHAPES, tagsAfter, wrongValues } from '../src/known.js';
import type { SourceRecord } from '../src/model.js';
import { changesOf, type Kept, undoing } from '../src/register.js';
import { BUILT_IN } from '../src/states.js';
import { DATA, type FieldInput } from '../src/templates.js';
import { en, es } from '../src/web/register-texts.js';

const record = (more: Partial<SourceRecord>) => ({ name: 'PC-1', display: 'PC-1', fqdn: '', os: '', osVersion: '', ips: [], lastSeen: '', user: '', type: '', model: '', manufacturer: '', serial: '', ...more }) as SourceRecord;
const device: Kept = { name: 'PC-1', template: 'a', tag: 'TR-1', serial: '', maker: '', model: '', state: 'active', place: 'Office 1', owner: '', category: '2', boughtOn: null, warrantyYears: null, noticeDays: null, ips: [], note: '', person: 'ana', values: { cost: '10', use: 'Desk' } };

describe('what the systems know of a device', () => {
  const fields = [{ field: 'serial', from: 'intune' }, { field: 'person', from: 'intune' }, { field: 'model', from: 'each' }] as Parameters<typeof givenBy>[0]['fields'];

  it('comes from the system chosen and, when it has nothing, from another that the template asks for, by name', () => {
    const records = { intune: record({ user: 'Ana Lopez', model: 'X1' }), manageEngine: record({ serial: 'SN-1' }) };
    expect(givenBy({ fields, systems: ['intune', 'manageEngine'] }, records)).toEqual({ serial: { value: 'SN-1', system: 'manageEngine' }, person: { value: 'Ana Lopez', system: 'intune' } });
    expect(givenBy({ fields, systems: ['intune'] }, records)).toEqual({ person: { value: 'Ana Lopez', system: 'intune' } });
    expect(givenBy({ fields, systems: ['intune'] }, {})).toEqual({});
  });
});

describe('the data written by hand', () => {
  const own = new Map<string, FieldInput>([['lamp', { name: 'Lamp', type: 'choice', options: ['LED', 'Laser'], personal: false }]]);
  const template = { fields: ['cost', 'battery', 'form', 'use', 'serial', 'lamp'].map((field) => ({ field, from: 'each' as const })) };

  it('has to be of its type and be asked for by the template', () => {
    expect(wrongValues({ cost: '12,50', battery: '2027-01-31', form: 'rack', use: 'anything', lamp: 'LED' }, template, own)).toEqual([]);
    expect(wrongValues({ cost: 'ten', battery: '2027-02-31', form: 'round', lamp: 'Gas', serial: 'SN-1', ram: '16' }, template, own)).toEqual(['cost', 'battery', 'form', 'lamp', 'serial', 'ram']);
    expect(wrongValues({ ram: '' }, template, own)).toEqual([]);
  });

  it('stays when it was not sent, and goes when it was emptied', () => {
    expect(mergeValues({ a: '1', b: '2', secret: '3' }, { a: '', b: '5', c: '6' })).toEqual({ b: '5', c: '6', secret: '3' });
  });

  it('is read from what people paste', () => {
    expect(namesIn('PC-1\r\nPC-2\tPC-3; pc-1 ,, PC 4')).toEqual(['pc-1', 'PC-2', 'PC-3', 'PC 4']);
    expect(addressesIn('192.0.2.1, 192.0.2.2 192.0.2.1;nope')).toEqual({ ips: ['192.0.2.1', '192.0.2.2'], wrong: ['nope'] });
    expect(personOf('Ana Lopez <Ana@Example.com>')).toEqual({ name: 'Ana Lopez', email: 'ana@example.com' });
    expect(personOf(' Ana Lopez ')).toEqual({ name: 'Ana Lopez', email: '' });
    expect(personText(personOf('Ana <ana@example.com>'))).toBe('Ana <ana@example.com>');
  });

  it('follows the numbering of the first tag', () => {
    expect(tagsAfter('TR-009', 2)).toEqual(['TR-010', 'TR-011']);
    expect(tagsAfter('TR-A', 2)).toBeNull();
    expect(tagsAfter('', 2)).toBeNull();
  });
});

describe('taking a change back', () => {
  it('restores what that change touched and nothing else', () => {
    const changed: Kept = { ...device, state: 'spare', person: null, values: { use: 'Store', ram: '16' } };
    const changes = changesOf(device, changed);
    expect(changes.map((change) => change.field).sort()).toEqual(['person', 'state', 'values.cost', 'values.ram', 'values.use']);
    expect(undoing(changed, changes)).toEqual(device);
    expect(undoing({ ...changed, note: 'Later' }, changes)).toEqual({ ...device, note: 'Later' });
    expect(undoing(changed, [...changes, { field: 'disposalLink', from: '', to: 'https://example.com/a' }])).toEqual(device);
  });
});

it('every state, list and choice has its words in both languages', () => {
  for (const words of [en, es]) {
    expect(Object.keys(words.states).sort()).toEqual([...BUILT_IN].sort());
    for (const [field, shape] of Object.entries(SHAPES)) if (shape.type === 'choice') expect(Object.keys(words.choices[field as 'form'])).toEqual(shape.options);
  }
  expect(LISTS.filter((list) => !(list in DATA))).toEqual([]);
});
