import type { Expectations, ExpectedColumn, MatrixKey } from './model.js';

/** The kinds of device that one shared switch of the simple view covers. */
export const SIMPLE_GROUPS = {
  managedEndpoints: ['laptop', 'workstation', 'pos'],
  managedServers: ['physical_server', 'virtual_server'],
  infrastructure: ['network', 'peripheral', 'ups_pdu', 'esxi_appliance', 'unknown'],
} as const satisfies Record<string, readonly MatrixKey[]>;
export type SimpleGroup = keyof typeof SIMPLE_GROUPS;
export const SIMPLE_GROUP_NAMES = Object.keys(SIMPLE_GROUPS) as SimpleGroup[];

/** On only when every kind in the group is on; a mixed group shows off, since the full matrix is the one that counts. */
export const groupState = (expectations: Expectations, group: SimpleGroup, column: ExpectedColumn): boolean =>
  SIMPLE_GROUPS[group].every((key) => expectations[key][column]);

/** Sets one column for every kind in the group, leaving the rest as they were. */
export function setGroup(expectations: Expectations, group: SimpleGroup, column: ExpectedColumn, value: boolean): Expectations {
  const next = { ...expectations };
  for (const key of SIMPLE_GROUPS[group]) next[key] = { ...next[key], [column]: value };
  return next;
}
