/** The rules for turning what was typed into the account that would be created. */
import { classifyGroups, type Directory, DirectoryError, type DirectoryUser, parentDn, proxyAddressesFor, suggestUsername, type DirectoryGroup } from '@platform/directory';
import { fitText, type NormalizedPlan, type PlanInput, type Settings, cloudKey, type AllowedGroup } from './model.js';

export type PlanProblem = 'no_username' | 'no_suffix' | 'no_ou';

/**
 * What is typed wins, also when it is an empty text; what was left out comes from the person being copied, and only then from the settings.
 * The copy happens here, on the server, so the plan that was reviewed is the plan that is created.
 */
export function normalize(input: PlanInput, settings: Settings, model: DirectoryUser | null = null): { plan: NormalizedPlan } | { problem: PlanProblem } {
  const sam = input.sam || suggestUsername(input.firstName, input.lastName, input.admin);
  if (!sam) return { problem: 'no_username' };
  if (!settings.upnSuffix) return { problem: 'no_suffix' };
  const targetOu = input.targetOu || (model ? parentDn(model.dn) : '') || settings.defaultOu;
  if (!targetOu) return { problem: 'no_ou' };
  const unique = <T>(items: T[], key: (item: T) => string) => [...new Map(items.map((item) => [key(item).toLowerCase(), item])).values()];
  return {
    plan: {
      sam,
      upn: `${sam}@${settings.upnSuffix}`,
      displayName: input.admin ? `${input.firstName} ${input.lastName} (Admin)` : `${input.firstName} ${input.lastName}`,
      givenName: input.firstName,
      surname: input.lastName,
      targetOu,
      department: input.department ?? fitText(model?.department ?? '', 120),
      office: input.office ?? fitText(model?.office ?? '', 120),
      title: input.title ?? fitText(model?.title ?? '', 120),
      company: input.company ?? (fitText(model?.company ?? '', 120) || settings.company),
      description: input.description ?? fitText(model?.description ?? '', 300),
      proxyAddresses: proxyAddressesFor(sam, model?.proxyAddresses ?? [], [settings.upnSuffix]),
      adGroups: unique(input.adGroups, (entry) => entry),
      cloudItems: unique(input.cloudItems, cloudKey),
    },
  };
}

export interface Privileged { dn: string; cn: string; why: string; allowed: boolean }

/**
 * Which groups give power. Those on the authorized list may be given with confirmation; a group the company keeps out of
 * reach never is. A group on the list is treated as privileged even when the directory does not mark it.
 */
export function judge(dns: string[], known: DirectoryGroup[], settings: Settings, allowed: AllowedGroup[]): { privileged: Privileged[]; unverified: { dn: string; cn: string }[] } {
  const found = classifyGroups(dns, known, settings.protectedGroups);
  const listed = new Set(allowed.map((group) => group.dn.toLowerCase()));
  const privileged: Privileged[] = found.privileged.map((group) => ({ ...group, allowed: group.why !== 'company_list' && listed.has(group.dn.toLowerCase()) }));
  const seen = new Set([...found.privileged, ...found.unverified].map((group) => group.dn.toLowerCase()));
  const byDn = new Map(known.map((group) => [group.dn.toLowerCase(), group]));
  // Named as it was asked for, so that what is later reported as added can be matched against it.
  for (const dn of dns) {
    const key = dn.toLowerCase();
    const group = byDn.get(key);
    if (group && listed.has(key) && !seen.has(key)) {
      privileged.push({ dn, cn: group.cn, why: 'listed', allowed: true });
      seen.add(key);
    }
  }
  return { privileged, unverified: found.unverified };
}

export interface Inspection {
  privileged: Privileged[];
  unverified: { dn: string; cn: string }[];
  /** The username is already used in the directory. */
  taken: boolean;
}

/** Asks the directory what it needs to know before anything is created. Throws DirectoryError when it cannot be asked. */
export async function inspect(directory: Directory, plan: NormalizedPlan, settings: Settings, allowed: AllowedGroup[]): Promise<Inspection> {
  const known = await directory.groupsByDn(plan.adGroups);
  const { privileged, unverified } = judge(plan.adGroups, known, settings, allowed);
  const taken = (await directory.findUser(plan.sam)) !== null || (await directory.findUser(plan.upn)) !== null;
  return { privileged, unverified, taken };
}

export const isDirectoryError = (error: unknown): error is DirectoryError => error instanceof DirectoryError;
/**
 * Why the directory refused to create an account, as a code the screen can explain. What cannot be told stays as the directory's own words,
 * so nothing is hidden. The wording of a refusal comes from Windows and may be in the language of the server, so only what is stable is matched.
 */
export function failureCode(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  if (error instanceof DirectoryError && error.code === 'timeout') return 'ad_timeout';
  if (/access (is )?denied|insufficient access|unauthorizedaccess|not have permission/i.test(text)) return 'ad_insufficient_rights';
  if (/already exists|alias.*in use|entry exists|name.*in use/i.test(text)) return 'ad_already_exists';
  if (/password.*(complex|length|history|policy|requirement)|does not meet/i.test(text)) return 'ad_password_policy';
  if (/cannot find an object|no such object|directory object not found|distinguished name.*(invalid|not valid)|invalid dn|path.*not found/i.test(text)) return 'ad_ou_missing';
  if (/server is not operational|unable to contact|no logon servers|could not be contacted|connection.*(refused|failed)|did not answer|rpc server/i.test(text)) return 'ad_unreachable';
  return textOf(error);
}

export const textOf = (error: unknown): string => (error instanceof Error ? error.message : String(error)).slice(0, 500);

/** Whether an administrator account may be used, by the pattern the company set (`*` stands for any letters). */
export function operatorAllowed(settings: Pick<Settings, 'operatorPattern'>, username: string): boolean {
  const pattern = settings.operatorPattern.trim();
  if (!pattern) return true;
  const expression = new RegExp(`^${pattern.split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`, 'i');
  return expression.test(username.trim());
}
