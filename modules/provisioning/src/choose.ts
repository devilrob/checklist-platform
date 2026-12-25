/** What a new person is given, while it is being chosen. Pure: the screen only draws it. */
import { itemOf } from './cloud-read.js';
import { type CloudItem, cloudKey, fitText, type LookedUpUser, type MailboxView, MAX_AD_GROUPS, MAX_CLOUD_ITEMS, type Recommendations } from './model.js';

export interface Choice {
  key: string;
  name: string;
  /** Came with the person copied or the role, and leaves with them. What somebody adds by hand is theirs and stays. */
  auto: boolean;
  /** An Active Directory group, by its full name; otherwise a cloud group or a permission on a shared mailbox. */
  dn?: string;
  item?: CloudItem;
}

export const adChoice = (dn: string, name: string): Choice => ({ key: dn.toLowerCase(), name, auto: false, dn });
export const cloudChoice = (item: CloudItem): Choice => ({ key: cloudKey(item), name: item.name, auto: false, item });
/** One permission on one shared mailbox. */
export const mailboxChoice = (box: { smtp: string; name: string }, right: NonNullable<CloudItem['right']>): Choice => cloudChoice({ graphId: box.smtp, name: fitText(box.name, 200) || box.smtp, kind: 'mailbox', right });

const boxesOf = (view: MailboxView) => (view.assignable && (view.status === 'ok' || view.status === 'stale') ? view.items.flatMap((box) => box.auto.map((right) => mailboxChoice(box, right))) : []);
const cloudOf = (view: Recommendations['cloud']) => (view.status === 'ok' ? view.groups.filter((group) => group.auto).flatMap((group) => { const item = itemOf(group); return item ? [cloudChoice(item)] : []; }) : []);

/** What goes in without being asked: what the person copied has, or what nearly everybody in the role has. Never a group that gives power. */
export const fromPerson = (user: LookedUpUser): Choice[] => [...user.groups.filter((group) => group.copy).map((group) => adChoice(group.dn, group.cn)), ...cloudOf(user.cloud), ...boxesOf(user.mailboxes)];
export const fromRole = (role: Recommendations): Choice[] => [...role.groups.filter((group) => group.copy && group.decision === 'required').map((group) => adChoice(group.dn, group.cn)), ...cloudOf(role.cloud), ...boxesOf(role.mailboxes)];

/** Whether one more fits in a plan. */
export function fits(chosen: Choice[], choice: Choice): boolean {
  const same = chosen.filter((entry) => Boolean(entry.dn) === Boolean(choice.dn)).length;
  return same < (choice.dn ? MAX_AD_GROUPS : MAX_CLOUD_ITEMS);
}

/**
 * The choices after another person or role was picked: what came with the earlier one leaves, what comes with this one arrives,
 * except what was taken out by hand, whoever is picked afterwards. What does not fit is left out, and `capped` says so.
 */
export function follow(chosen: Choice[], declined: string[], wanted: Choice[]): { chosen: Choice[]; capped: boolean } {
  const keys = new Set(wanted.map((entry) => entry.key));
  const next = chosen.filter((entry) => !entry.auto || keys.has(entry.key));
  let capped = false;
  for (const entry of wanted) {
    if (declined.includes(entry.key) || next.some((have) => have.key === entry.key)) continue;
    if (fits(next, entry)) next.push({ ...entry, auto: true });
    else capped = true;
  }
  return { chosen: next, capped };
}

/** Adds it, or takes it out when it is there. From then on it is the person's decision, whatever the role says. */
export function toggle(chosen: Choice[], declined: string[], choice: Choice): { chosen: Choice[]; declined: string[] } {
  if (chosen.some((entry) => entry.key === choice.key)) return { chosen: chosen.filter((entry) => entry.key !== choice.key), declined: [...declined, choice.key] };
  if (!fits(chosen, choice)) return { chosen, declined };
  return { chosen: [...chosen, { ...choice, auto: false }], declined: declined.filter((key) => key !== choice.key) };
}

const parts = (dn: string) => dn.split(/(?<!\\),/).map((part) => part.trim().replace(/\\(.)/g, '$1'));
/** The short name of a group or a person, from its full name. */
export const nameOf = (dn: string): string => (/^CN=/i.test(dn) ? parts(dn)[0]!.slice(3) : dn);
/** A container as a path a person can read, from the outside in. */
export const pathOf = (dn: string): string => parts(dn).filter((part) => /^(OU|CN)=/i.test(part)).map((part) => part.slice(3)).reverse().join(' › ') || dn;
