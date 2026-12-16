/** Cleaning of the values sources report. Pure. */

/** The key devices are joined on: letters (any alphabet), digits, dash and underscore-as-dash, upper case, no domain, no spaces. */
export function normalizeName(value: unknown): string {
  let text = String(value ?? '').trim().replace(/\$$/, '');
  if (!text) return '';
  // A device named by its address keeps every octet.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(text)) return text;
  if (text.includes('.')) text = text.split('.')[0]!;
  return text.normalize('NFC').toUpperCase().replace(/[^\p{L}\p{M}\p{N}\-_]/gu, '').replace(/_+/g, '-').replace(/^-+|-+$/g, '');
}

const unknownText = new Set(['', 'nan', 'none', 'null', 'undefined', 'n/a', 'na', '-', 'unknown']);
export function clean(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = value instanceof Date ? value.toISOString() : String(value).trim();
  return unknownText.has(text.toLowerCase()) ? '' : text;
}

export function isIPv4(text: string): boolean {
  const parts = text.split('.');
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

export function extractIps(value: unknown): string[] {
  const found = String(value ?? '').match(/\d{1,3}(?:\.\d{1,3}){3}/g) ?? [];
  return [...new Set(found.filter(isIPv4))];
}

/** Milliseconds, or NaN when the text is not a date. */
export function timeOf(text: string): number {
  if (!text) return Number.NaN;
  // A raw Windows FILETIME (100 ns ticks since 1601), as Active Directory stores lastLogonTimestamp.
  if (/^\d{17,19}$/.test(text)) return Number(BigInt(text) / 10000n) - 11644473600000;
  // Day/month/year and month/day/year, with optional time, as exports in the wild write them (always as UTC).
  const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(text);
  if (!match) return Date.parse(text);
  const [, first, second, year, hour = '0', minute = '0', secs = '0'] = match;
  // The first part is the month only when the second cannot be one.
  const monthFirst = Number(second) > 12;
  const month = monthFirst ? Number(first) : Number(second);
  const day = monthFirst ? Number(second) : Number(first);
  return Date.UTC(Number(year), month - 1, day, Number(hour), Number(minute), Number(secs));
}

export const isoOf = (text: string): string => {
  const time = timeOf(text);
  return Number.isFinite(time) ? new Date(time).toISOString() : '';
};

/** "WindowsServer2022" is written "Windows Server 2022", so every rule sees words. */
export function spaced(text: string): string {
  return text.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').replace(/(\p{L})(\d)/gu, '$1 $2').replace(/\s+/g, ' ').trim();
}

export function cleanOs(value: unknown): string {
  return spaced(clean(value));
}

/** Whether two descriptions of an OS contradict each other: another family, or two different versions of one family. */
export function osDiffers(first: string, second: string): boolean {
  const split = (family: string) => {
    const match = /^(windows server|windows|macos|linux)\s*(\d+)?$/.exec(family);
    return match ? { name: match[1]!, version: match[2] ?? '' } : { name: family, version: '' };
  };
  const [x, y] = [split(osFamily(first)), split(osFamily(second))];
  return x.name !== y.name || Boolean(x.version && y.version && x.version !== y.version);
}

/** The family and generation, so "Microsoft Windows 11 Pro" and "Windows 11 Enterprise" do not read as a conflict. */
export function osFamily(os: string): string {
  const low = os.toLowerCase();
  if (!low) return '';
  if (/\bwindows\b.*\bserver\b|\bserver\b.*\b(20\d\d)\b/.test(low)) return `windows server ${/\b(2008|2012|2016|2019|2022|2025)\b/.exec(low)?.[1] ?? ''}`.trim();
  if (/\bwindows\b/.test(low)) return `windows ${/\b(11|10|8|7)\b/.exec(low)?.[1] ?? ''}`.trim();
  if (/mac|os x|darwin/.test(low)) return 'macos';
  if (/\b(linux|ubuntu|debian|red\s*hat|rhel|centos|suse|fedora)\b/.test(low)) return 'linux';
  return low;
}

/** How much a name of an OS says: more words, a version, an edition. */
export function osDetail(os: string): number {
  if (!os) return 0;
  let score = 1 + Math.min(os.split(/[\s/()]+/).length, 8);
  if (/\d/.test(os)) score += 3;
  if (/\b(pro|enterprise|server|ltsc|datacenter|home|education)\b/i.test(os)) score += 2;
  return score;
}
