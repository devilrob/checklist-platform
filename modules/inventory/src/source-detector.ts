import { type Field, SOURCE_COLUMNS, SOURCES, type SourceKey } from './model.js';

/** Words in a file name that point to a source. */
const NAME_HINTS: Record<SourceKey, RegExp> = {
  ad: /\b(ad|active[\s_-]*directory|computers?)\b/i,
  locationLogic: /location[\s_-]*logic|\bll\b/i,
  manageEngine: /manage[\s_-]*engine|endpoint[\s_-]*central|\bme\b/i,
  intune: /intune|managed[\s_-]*devices?/i,
  sophos: /sophos/i,
  defender: /defender|\bmde\b|microsoft[\s_-]*365/i,
};

export interface Detection {
  source: SourceKey;
  /** 0 to 1: how much of what the source's exports have is in this file, and the name. */
  confidence: number;
}

export interface Suggestion {
  best: Detection | null;
  /** Everything that scored, best first. */
  candidates: Detection[];
  /** The next best is almost as good: a person has to choose. */
  ambiguous: boolean;
}

/** The least confidence at which a source is proposed at all. */
export const MIN_CONFIDENCE = 0.5;
const CLOSE = 0.1;

const norm = (header: string) => header.trim().toLowerCase().replace(/\s+/g, ' ');

/** Headers only one source's export uses: finding one is worth more than finding a common one like "name". */
const OWN = (source: SourceKey): Set<string> => {
  const others = new Set(SOURCES.filter((other) => other !== source).flatMap((other) => Object.values(SOURCE_COLUMNS[other]).flat()));
  return new Set(Object.values(SOURCE_COLUMNS[source]).flat().filter((alias) => !others.has(alias)));
};
const SIGNATURE_BONUS = 0.3;

/**
 * The share of the fields a source's export has that this file has, plus a bonus for a header no other source uses.
 * Zero when its required name column is missing.
 */
export function columnScore(source: SourceKey, headers: string[]): number {
  const have = new Set(headers.map(norm));
  const fields = Object.entries(SOURCE_COLUMNS[source]) as [Field, string[]][];
  if (!fields.some(([field, aliases]) => field === 'host' && aliases.some((alias) => have.has(alias)))) return 0;
  const found = fields.filter(([, aliases]) => aliases.some((alias) => have.has(alias))).length;
  const signature = [...OWN(source)].some((alias) => have.has(alias));
  return Math.min(1, found / fields.length + (signature ? SIGNATURE_BONUS : 0));
}

export const nameScore = (source: SourceKey, fileName: string) => (NAME_HINTS[source].test(fileName) ? 1 : 0);

/** Which source a file is most likely from, by its columns and its name. It only proposes: the person confirms. */
export function detectSource(headers: string[], fileName: string, unread: SourceKey | null = null): Suggestion {
  const candidates = SOURCES.filter((source) => source !== unread).flatMap((source): Detection[] => {
    const columns = columnScore(source, headers);
    if (columns === 0) return [];
    return [{ source, confidence: Math.round((columns * 0.8 + nameScore(source, fileName) * 0.2) * 100) / 100 }];
  }).sort((a, b) => b.confidence - a.confidence);
  const best = candidates[0];
  if (!best || best.confidence < MIN_CONFIDENCE) return { best: null, candidates, ambiguous: false };
  const next = candidates[1];
  return { best, candidates, ambiguous: Boolean(next && best.confidence - next.confidence < CLOSE) };
}
