import { describe, expect, it } from 'vitest';
import { affectedBy, type Graph, hoursOf, isLate, type Node, NO_TARGETS, recoveryOf, supportOf, targetOf, targetsSchema } from '../src/recovery.js';

/** Each one with its RTO, its RPO and what it depends on; a name in capitals is out of service. */
const graph = (all: Record<string, [number | null, number | null, string[]?]>): Graph =>
  new Map(Object.entries(all).map(([id, [rto, rpo, dependsOn]]): [string, Node] => [id, { id, name: id, template: 't', rto, rpo, dependsOn: dependsOn ?? null, out: id === id.toUpperCase() }]));
const names = (list: Node[]) => list.map((node) => node.name);

describe('what a device can really promise', () => {
  it('is the slowest of everything it depends on, however far', () => {
    const all = graph({ app: [4, 1, ['db', 'web']], db: [2, 1, ['disk']], web: [1, 1], disk: [8, 0.5] });
    expect(recoveryOf('app', all)).toEqual({ rto: 8, rpo: 1, by: ['disk'], unknown: [], stopped: [] });
    expect(recoveryOf('web', all)).toEqual({ rto: 1, rpo: 1, by: [], unknown: [], stopped: [] });
  });

  it('counts the data that may be lost apart from the time', () => {
    const real = recoveryOf('app', graph({ app: [4, 1, ['db']], db: [2, 24] }));
    expect(real).toMatchObject({ rto: 4, rpo: 24, by: ['db'] });
    expect(isLate(real)).toBe(true);
  });

  it('holds when what it depends on takes just as long', () => {
    expect(isLate(recoveryOf('app', graph({ app: [4, 1, ['db']], db: [4, 1] })))).toBe(false);
  });

  it('ends with devices that depend on each other', () => {
    const all = graph({ a: [1, 1, ['b']], b: [3, 1, ['a', 'c']], c: [2, 1, ['c', 'a']] });
    expect(names(supportOf('a', all))).toEqual(['b', 'c']);
    expect(recoveryOf('a', all)).toMatchObject({ rto: 3, by: ['b', 'c'] });
    expect(names(affectedBy('a', all))).toEqual(['b', 'c']);
  });

  it('names what nobody has written instead of taking it as zero', () => {
    const real = recoveryOf('app', graph({ app: [4, 1, ['db']], db: [null, null, ['disk']], disk: [6, null] }));
    expect(real).toEqual({ rto: 6, rpo: 1, by: ['disk'], unknown: ['db', 'disk'], stopped: [] });
  });

  it('does not stand on something out of service, nor on what that one needed', () => {
    const real = recoveryOf('app', graph({ app: [4, 1, ['OLD']], OLD: [1, 1, ['disk']], disk: [9, 9] }));
    expect(real).toEqual({ rto: 4, rpo: 1, by: [], unknown: [], stopped: ['OLD'] });
    expect(isLate(real)).toBe(true);
  });

  it('says what stops when one fails, directly or not, among those in service', () => {
    const all = graph({ disk: [1, 1], db: [1, 1, ['disk']], app: [1, 1, ['db']], OLD: [1, 1, ['disk']], other: [1, 1, []] });
    expect(names(affectedBy('disk', all))).toEqual(['app', 'db']);
    expect(affectedBy('other', all)).toEqual([]);
  });
});

it('reads hours with a point or a comma, and nothing else', () => {
  expect(['4', '0,5', '0.25', '0', '', undefined, '-1', '4h', '1.234'].map(hoursOf)).toEqual([4, 0.5, 0.25, 0, null, null, null, null, null]);
});

it('offers the times of a category, and none without one', () => {
  const targets = { ...NO_TARGETS, 1: { rto: 4, rpo: 0 } };
  expect([targetOf(targets, '1', 'rto'), targetOf(targets, '1', 'rpo'), targetOf(targets, '2', 'rto'), targetOf(targets, 'none', 'rto'), targetOf(targets, '', 'rto')]).toEqual(['4', '0', '', '', '']);
  expect(targetsSchema.safeParse(targets).success).toBe(true);
  expect(targetsSchema.safeParse({ ...targets, 2: { rto: -1, rpo: 1 } }).success).toBe(false);
});
