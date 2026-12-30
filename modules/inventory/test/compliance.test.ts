import { describe, expect, it } from 'vitest';
import { type Covered, keptSince, monthsAfter, noticesOf, reviewDue } from '../src/compliance.js';
import { isPersonal } from '../src/known.js';
import { undoing, type Kept } from '../src/register.js';
import { todayIn } from '../src/warranty.js';

const covered = (id: string, more: Partial<Covered> = {}): Covered => ({ id, state: 'active', boughtOn: '2024-01-31', warrantyYears: 3, noticeDays: 30, ...more });

describe('the notice of a warranty', () => {
  it('comes once for every device whose notice starts in the month, on its first day', () => {
    // It ends on 2027-01-31 and its notice starts on 2027-01-01; the other ends on 2027-02-20 and starts on the 21st.
    const devices = [covered('a'), covered('b', { boughtOn: '2024-02-20' }), covered('c', { boughtOn: '2024-04-30' })];
    expect(noticesOf(devices, {}, '2026-12-31').months.size).toBe(0);
    const first = noticesOf(devices, {}, '2027-01-01');
    expect([...first.months]).toEqual([['2027-01', ['a', 'b']]]);
    expect([...first.fresh]).toEqual(['2027-01']);
    const next = noticesOf(devices, first.told, '2027-01-02');
    expect(next.fresh.size).toBe(0);
    expect(next.told).toEqual(first.told);
  });

  it('keeps each device in the month it was told of, and starts another for the new ones', () => {
    const devices = [covered('a', { noticeDays: 60 }), covered('b', { boughtOn: '2024-02-20' })];
    const december = noticesOf(devices, {}, '2026-12-05');
    expect([...december.months]).toEqual([['2026-12', ['a']]]);
    const january = noticesOf(devices, december.told, '2027-01-01');
    expect([...january.months]).toEqual([['2026-12', ['a']], ['2027-01', ['b']]]);
    // The day it ends it is still covered; the day after there is nothing left to tell.
    expect(noticesOf(devices, january.told, '2027-01-31').months.has('2026-12')).toBe(true);
    expect(noticesOf(devices, january.told, '2027-02-01').months.has('2026-12')).toBe(false);
  });

  it('tells of one registered when its notice had already started, and again when its warranty changes', () => {
    const late = noticesOf([covered('a')], {}, '2027-01-20');
    expect([...late.fresh]).toEqual(['2027-01']);
    const longer = noticesOf([covered('a', { warrantyYears: 4 })], late.told, '2028-01-02');
    expect([...longer.fresh]).toEqual(['2028-01']);
  });

  it('says nothing of a device out of service, without a notice or without a date', () => {
    expect(noticesOf([covered('a', { state: 'retired' }), covered('b', { noticeDays: null }), covered('c', { boughtOn: null })], {}, '2027-01-15')).toMatchObject({ told: {} });
  });

  it('starts the month where the company is', () => {
    const moment = new Date('2027-01-01T03:00:00Z');
    expect(noticesOf([covered('a')], {}, todayIn('America/New_York', moment)).months.size).toBe(0);
    expect(noticesOf([covered('a')], {}, todayIn('Europe/Madrid', moment)).months.size).toBe(1);
  });
});

it('counts months to the last day of a shorter one', () => {
  expect(monthsAfter('2026-08-31', 6)).toBe('2027-02-28');
  expect(monthsAfter('2026-12-29', 12)).toBe('2027-12-29');
  expect(monthsAfter('2026-11-30', 3)).toBe('2027-02-28');
  expect(reviewDue(null, 12)).toBeNull();
  expect(reviewDue('2026-12-29', 0)).toBeNull();
  expect(keptSince(new Date('2026-12-29T10:00:00Z'), 5).toISOString()).toBe('2021-12-29T10:00:00.000Z');
});

it('counts what a removed field of the company held as personal', () => {
  const [id, kept] = ['0f8fad5b-d9cb-469f-a165-70867728950e', '7c9e6679-7425-40de-944b-e07fc1f90ae7'];
  expect(isPersonal(id, new Map())).toBe(true);
  expect(isPersonal(kept, new Map([[kept, { name: 'Colour', type: 'text', options: [], personal: false }]]))).toBe(false);
  expect([isPersonal('note', new Map()), isPersonal('place', new Map())]).toEqual([false, false]);
});

it('taking a change back never brings erased data back', () => {
  const now = { note: 'x', person: null, values: { use: 'Desk' } } as unknown as Kept;
  expect(undoing(now, [{ field: 'values.phone', from: null, to: null, hidden: true }, { field: 'values.use', from: 'Store', to: 'Desk' }]).values).toEqual({ use: 'Store' });
});
