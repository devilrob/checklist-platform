/** The rules for turning what was typed into the account that would be created. */
import { classifyGroups, type Directory, DirectoryError, type DirectoryUser, parentDn, proxyAddressesFor, suggestUsername } from '@platform/directory';
import { fitText, type NormalizedPlan, type PlanInput, type Settings } from './model.js';

export type PlanProblem = 'no_username' | 'no_suffix' | 'no_ou';

/**
 * What is typed wins; what is empty comes from the person being copied, and only then from the settings.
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
      department: input.department || fitText(model?.department ?? '', 120),
      office: input.office || fitText(model?.office ?? '', 120),
      title: input.title || fitText(model?.title ?? '', 120),
      company: input.company || fitText(model?.company ?? '', 120) || settings.company,
      description: input.description || fitText(model?.description ?? '', 300),
      proxyAddresses: proxyAddressesFor(sam, model?.proxyAddresses ?? [], [settings.upnSuffix]),
      adGroups: unique(input.adGroups, (entry) => entry),
      cloudItems: unique(input.cloudItems, (item) => item.graphId),
    },
  };
}

export interface Inspection {
  privileged: { dn: string; cn: string; why: string }[];
  unverified: { dn: string; cn: string }[];
  /** The username is already used in the directory. */
  taken: boolean;
}

/** Asks the directory what it needs to know before anything is created. Throws DirectoryError when it cannot be asked. */
export async function inspect(directory: Directory, plan: NormalizedPlan, settings: Settings): Promise<Inspection> {
  const known = await directory.groupsByDn(plan.adGroups);
  const { privileged, unverified } = classifyGroups(plan.adGroups, known, settings.protectedGroups);
  const taken = (await directory.findUser(plan.sam)) !== null || (await directory.findUser(plan.upn)) !== null;
  return { privileged, unverified, taken };
}

export const isDirectoryError = (error: unknown): error is DirectoryError => error instanceof DirectoryError;
export const textOf = (error: unknown): string => (error instanceof Error ? error.message : String(error)).slice(0, 500);
