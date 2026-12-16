/**
 * The shared mailboxes a person may use, worked out from what was last read from Exchange. Pure, and read only: it says
 * what somebody has so it can be seen while creating someone like them; it grants nothing.
 */
import type { MailboxGrant, MailboxRead, MailboxRight, SharedMailbox } from '@platform/directory';

export interface Person { upn: string; sam: string; addresses: string[] }
export interface PersonMailbox { name: string; smtp: string; rights: MailboxRight[] }

const clean = (value: string) => value.trim().replace(/^smtp:/i, '').toLowerCase();
const ORDER: MailboxRight[] = ['FullAccess', 'SendAs', 'SendOnBehalf'];

/**
 * Whether a permission's holder is this person. Exchange names holders as an address, as DOMAIN\name or as a bare name.
 * An address must be one of the person's own, whole: the same name at another domain is somebody else.
 */
export function isHolder(trustee: string, person: Person): boolean {
  const who = clean(trustee);
  if (!who) return false;
  const sam = clean(person.sam);
  const addresses = new Set([person.upn, ...person.addresses].map(clean).filter(Boolean));
  if (who.includes('@')) return addresses.has(who);
  if (who.includes('\\')) return who.slice(who.lastIndexOf('\\') + 1) === sam;
  return who === sam || who === clean(person.upn).split('@')[0];
}

export function mailboxesOf(read: Pick<MailboxRead, 'mailboxes' | 'grants'>, person: Person): PersonMailbox[] {
  const rights = new Map<string, Set<MailboxRight>>();
  for (const grant of read.grants) {
    if (!isHolder(grant.trustee, person)) continue;
    const key = grant.mailbox.toLowerCase();
    rights.set(key, (rights.get(key) ?? new Set()).add(grant.right));
  }
  return read.mailboxes
    .flatMap((box): PersonMailbox[] => {
      const held = rights.get(box.identity.toLowerCase());
      return held ? [{ name: box.name || box.smtp, smtp: box.smtp || box.identity, rights: ORDER.filter((right) => held.has(right)) }] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Mailboxes at least half of the people compared may use, with the share who do. */
export function recommendMailboxes(read: Pick<MailboxRead, 'mailboxes' | 'grants'>, people: Person[]): (PersonMailbox & { auto: MailboxRight[]; coverage: number })[] {
  if (!people.length) return [];
  const counted = new Map<string, { box: PersonMailbox; count: number; rights: Map<MailboxRight, number> }>();
  for (const person of people) {
    for (const box of mailboxesOf(read, person)) {
      const entry = counted.get(box.smtp.toLowerCase()) ?? { box, count: 0, rights: new Map<MailboxRight, number>() };
      entry.count += 1;
      for (const right of box.rights) entry.rights.set(right, (entry.rights.get(right) ?? 0) + 1);
      counted.set(box.smtp.toLowerCase(), entry);
    }
  }
  return [...counted.values()]
    .filter((entry) => entry.count / people.length >= 0.5)
    // A right is named only when half of the people have that right, not just any on the mailbox.
    .map((entry) => {
      const held = (share: number) => ORDER.filter((right) => (entry.rights.get(right) ?? 0) / people.length >= share);
      // Only what nearly everybody has goes in by itself.
      return { ...entry.box, rights: held(0.5), auto: held(0.9), coverage: entry.count / people.length };
    })
    .sort((a, b) => b.coverage - a.coverage || a.name.localeCompare(b.name));
}

/**
 * What the cache holds after a read. A read that failed keeps what was known, and an empty answer never wipes mailboxes that
 * were there: that is far more often a broken read than a company that removed all of them.
 */
export function mergeRead(previous: MailboxRead | null, fresh: MailboxRead): MailboxRead {
  if (previous?.mailboxes.length && !fresh.mailboxes.length) throw new Error('Exchange returned no shared mailboxes; what was known was kept.');
  if (!previous || !fresh.failed.length) return fresh;
  const unread = new Set(fresh.failed.map((entry) => `${entry.right}\n${entry.mailbox.toLowerCase()}`));
  const key = (grant: MailboxGrant) => `${grant.right}\n${grant.mailbox.toLowerCase()}`;
  const still = new Set(fresh.mailboxes.map((box: SharedMailbox) => box.identity.toLowerCase()));
  const kept = previous.grants.filter((grant) => unread.has(key(grant)) && still.has(grant.mailbox.toLowerCase()));
  // What a partly failed read did see is added to what was known, so a new holder is not held back by one that cannot be read.
  const same = (grant: MailboxGrant) => `${key(grant)}\n${grant.trustee.toLowerCase()}`;
  const known = new Set(kept.map(same));
  return { ...fresh, grants: [...fresh.grants.filter((grant) => !known.has(same(grant))), ...kept] };
}
