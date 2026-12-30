import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_STATES, problemOfStates, type StateInput, States, stateWord } from '../src/states.js';

const made = (more: Partial<StateInput> = {}): StateInput => ({ id: null, name: 'In transit', meaning: 'in', document: false, hidden: false, ...more });
const problem = (next: StateInput[], used: string[] = [], now = DEFAULT_STATES) => problemOfStates(next, now, new Set(used));
const without = (id: string) => DEFAULT_STATES.filter((state) => state.id !== id);
const but = (id: string, more: Partial<StateInput>): StateInput[] => DEFAULT_STATES.map((state) => (state.id === id ? { ...state, ...more } : state));

describe('the states a company starts with', () => {
  const states = new States();
  it('ask for a document when the device leaves for good', () => {
    expect(DEFAULT_STATES.filter((state) => state.document).map((state) => state.id)).toEqual(['donated', 'disposal']);
    expect(states.has('liquidated')).toBe(false);
  });
  it('say who may have the device and what is expected of it', () => {
    expect([states.frees('active'), states.frees('spare'), states.frees('retired')]).toEqual([false, true, true]);
    expect([states.isOut('active'), states.isOut('spare'), states.isOut('retired')]).toEqual([false, false, true]);
    expect([states.isOut('unknown'), states.offers('unknown'), states.asksDocument('unknown')]).toEqual([false, false, false]);
  });
});

describe('changing the states', () => {
  it('lets a company rename, add, hide and remove', () => {
    expect(problem([...DEFAULT_STATES])).toBeNull();
    expect(problem([...without('historical'), made()])).toBeNull();
    expect(problem(but('retired', { name: 'Written off', hidden: true, document: true }), ['retired'])).toBeNull();
  });
  it('keeps the one of new devices in service', () => {
    expect(problem(without('active'))).toBe('state_first');
    expect(problem(but('active', { meaning: 'out' }))).toBe('state_first');
    expect(problem(but('active', { hidden: true }))).toBe('state_first');
    expect(problem(but('active', { name: 'Deployed' }))).toBeNull();
  });
  it('never takes away, nor changes the meaning of, one that a device is in', () => {
    expect(problem(without('donated'), ['donated'])).toBe('state_in_use');
    expect(problem(but('donated', { meaning: 'in' }), ['donated'])).toBe('state_in_use');
    expect(problem(but('donated', { meaning: 'in' }))).toBeNull();
  });
  it('refuses one without a name, one that does not exist and one twice', () => {
    expect(problem([...DEFAULT_STATES, made({ name: '' })])).toBe('state_unnamed');
    expect(problem([...DEFAULT_STATES, made({ id: randomUUID() })])).toBe('state_unknown');
    expect(problem([...DEFAULT_STATES, DEFAULT_STATES[0]!])).toBe('state_unknown');
  });
  it('refuses two with the same word in either language', () => {
    expect(problem([...DEFAULT_STATES, made({ name: 'donated' })])).toBe('state_repeated');
    expect(problem([...DEFAULT_STATES, made({ name: 'DONADO' })])).toBe('state_repeated');
    expect(problem([...DEFAULT_STATES, made(), made({ name: 'in transit' })])).toBe('state_repeated');
  });
});

it('says the word of the company, or its own in each language', () => {
  expect([stateWord({ id: 'donated', name: '' }, 'en'), stateWord({ id: 'donated', name: '' }, 'es'), stateWord({ id: 'donated', name: 'Given away' }, 'es')]).toEqual(['Donated', 'Donado', 'Given away']);
});
