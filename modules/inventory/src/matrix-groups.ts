import { EXPECTED_COLUMNS, type Expectations, type ExpectedColumn, type MatrixKey } from './model.js';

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

/** Every managed endpoint and server is expected in the directory, the management tool and the protection service. */
export function requireAllManaged(expectations: Expectations): Expectations {
  let next = expectations;
  for (const group of ['managedEndpoints', 'managedServers'] as const) for (const column of ['ad', 'manageEngine', 'mdr'] as const) next = setGroup(next, group, column, true);
  return next;
}

/** Network gear, peripherals, power units and unknown devices are not expected anywhere but the location tool. */
export function excludeInfrastructure(expectations: Expectations): Expectations {
  let next = expectations;
  for (const column of EXPECTED_COLUMNS) if (column !== 'locationLogic') next = setGroup(next, 'infrastructure', column, false);
  return next;
}
