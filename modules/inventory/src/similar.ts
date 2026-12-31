/** Names that look like another device's. Only ever a suggestion for a person: nothing is joined by likeness. Pure. */

/** Ratcliff/Obershelp similarity (Python's difflib ratio), from 0 to 1. */
export function ratio(a: string, b: string): number {
  if (!a.length && !b.length) return 1;
  const matching = (aLo: number, aHi: number, bLo: number, bHi: number): number => {
    let [bestA, bestB, size] = [aLo, bLo, 0];
    let lengths = new Map<number, number>();
    for (let i = aLo; i < aHi; i++) {
      const next = new Map<number, number>();
      for (let j = bLo; j < bHi; j++) {
        if (a[i] !== b[j]) continue;
        const length = (lengths.get(j - 1) ?? 0) + 1;
        next.set(j, length);
        if (length > size) [bestA, bestB, size] = [i - length + 1, j - length + 1, length];
      }
      lengths = next;
    }
    if (!size) return 0;
    return size
      + (aLo < bestA && bLo < bestB ? matching(aLo, bestA, bLo, bestB) : 0)
      + (bestA + size < aHi && bestB + size < bHi ? matching(bestA + size, aHi, bestB + size, bHi) : 0);
  };
  return (2 * matching(0, a.length, 0, b.length)) / (a.length + b.length);
}

const CLASS_TOKENS = new Set(['WS', 'SRV', 'LPT', 'POS', 'PRN', 'TAB', 'MOB', 'KSK', 'AP', 'SW', 'RTR', 'FW']);
/** `ORG-SRV-01` says what it is in the middle: a server never looks like a workstation. */
function classOf(name: string): string {
  const parts = name.split('-');
  return parts.length >= 3 && CLASS_TOKENS.has(parts[1]!) ? `${parts[0]}-${parts[1]}` : '';
}
/** DESK01 and DESK02 are two machines; DESK3 and DESK03 write one the same way twice. */
const numbersOf = (name: string) => (name.match(/\d+/g) ?? []).map(Number).join(',');

function shared(a: string, b: string): number {
  const left = new Map<string, number>();
  for (const letter of a) left.set(letter, (left.get(letter) ?? 0) + 1);
  let count = 0;
  for (const letter of b) {
    const remaining = left.get(letter) ?? 0;
    if (remaining) { count += 1; left.set(letter, remaining - 1); }
  }
  return count;
}

const THRESHOLD = 0.92;
/** The best has to stand out from the second by this much, or neither is suggested. */
const GAP = 0.03;

/** For a name, the others that write it the same but for dashes and leading zeros, however short it is. */
export function sameSpelling(candidates: string[]): (name: string) => string[] {
  // A dash between two numbers is what tells them apart.
  const plain = (name: string) => name.replace(/0*(\d+)/g, '$1').replace(/-(?!\d)|(?<!\d)-/g, '');
  const spelled = new Map<string, string[]>();
  for (const candidate of candidates) spelled.set(plain(candidate), [...(spelled.get(plain(candidate)) ?? []), candidate]);
  return (name) => (spelled.get(plain(name)) ?? []).filter((candidate) => candidate !== name);
}

/** Returns, for a name, the one candidate that looks like it, or empty. A name that is among them is found already, unless `others` are what is asked for. */
export function lookalikes(candidates: string[], others = false): (name: string) => string {
  const byNumbers = new Map<string, string[]>();
  for (const candidate of candidates) {
    const key = numbersOf(candidate);
    byNumbers.set(key, [...(byNumbers.get(key) ?? []), candidate]);
  }
  return (name) => {
    let [best, second, found] = [0, 0, ''];
    const own = classOf(name);
    for (const candidate of byNumbers.get(numbersOf(name)) ?? []) {
      if (candidate === name) { if (others) continue; return ''; }
      const other = classOf(candidate);
      if (own && other && own !== other) continue;
      // The ratio cannot exceed this, so shorter or longer names are skipped without comparing.
      if ((2 * Math.min(name.length, candidate.length)) / (name.length + candidate.length) < THRESHOLD - GAP) continue;
      // Nor can it exceed what the two names share letter by letter, which is far cheaper to count.
      if ((2 * shared(name, candidate)) / (name.length + candidate.length) < THRESHOLD - GAP) continue;
      const score = ratio(name, candidate);
      if (score > best) [second, best, found] = [best, score, candidate];
      else if (score > second) second = score;
    }
    return best >= THRESHOLD && best - second >= GAP ? found : '';
  };
}
