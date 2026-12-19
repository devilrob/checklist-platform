/** Compares `1.2.3` and `1.2.3-alpha.1`; a pre-release comes before its release. */
export function isNewer(candidate: string, current: string): boolean {
  const split = (value: string) => {
    const [numbers = '', ...rest] = value.split('-');
    return { numbers: numbers.split('.').map(Number), pre: rest.join('-') };
  };
  const a = split(candidate);
  const b = split(current);
  for (let index = 0; index < 3; index += 1) {
    const difference = (a.numbers[index] ?? 0) - (b.numbers[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  if (a.pre === b.pre) return false;
  if (!a.pre || !b.pre) return !a.pre;
  return a.pre.localeCompare(b.pre, 'en', { numeric: true }) > 0;
}

export type VersionComparison = 'current-unknown' | 'latest-unknown' | 'update-available' | 'local-newer' | 'up-to-date';

const VERSION = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

/** Says where the running version stands against the newest published one, including when either is not known. */
export function compareVersions(current: string | null | undefined, latest: string | null | undefined): VersionComparison {
  if (!current || !VERSION.test(current)) return 'current-unknown';
  if (!latest || !VERSION.test(latest)) return 'latest-unknown';
  if (isNewer(latest, current)) return 'update-available';
  return isNewer(current, latest) ? 'local-newer' : 'up-to-date';
}
