/** The rules for turning what was typed into the account that would be created. */
import { classifyGroups, type Directory, DirectoryError, suggestUsername } from '@platform/directory';
import { type NormalizedPlan, type PlanInput, type Settings } from './model.js';

export type PlanProblem = 'no_username' | 'no_suffix' | 'no_ou';

export function normalize(input: PlanInput, settings: Settings): { plan: NormalizedPlan } | { problem: PlanProblem } {
  const sam = input.sam || suggestUsername(input.firstName, input.lastName, input.admin);
  if (!sam) return { problem: 'no_username' };
  if (!settings.upnSuffix) return { problem: 'no_suffix' };
  const targetOu = input.targetOu || settings.defaultOu;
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
      department: input.department,
      office: input.office,
      title: input.title,
      company: input.company || settings.company,
      description: input.description,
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
