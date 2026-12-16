import type { SourceRecord } from './model.js';

/**
 * A Location Logic report may hold computers, network equipment or both. The words and the way they match
 * (anywhere inside the type) are V7's: in a mixed report only what matches a computer word is a device.
 */
const NETWORK_WORDS = ['ethernet switch', 'firewall', 'pdu', 'ups', 'wireless lan controller', 'router', 'access point', 'wireless', 'controller', 'switch', 'network appliance'];
const COMPUTE_WORDS = ['desktop', 'laptop', 'vm server', 'server', 'workstation', 'mac', 'pos'];
const has = (words: string[], type: string) => words.some((word) => type.toLowerCase().includes(word));

export interface NetworkRow {
  /** Empty when the report gives an address and no name. */
  key: string;
  name: string;
  type: string;
  ip: string;
}

export interface LocationLogic {
  /** The records that make a device of the inventory. */
  devices: SourceRecord[];
  /** Every network row, repeated names included: they can be different ports or units. */
  network: NetworkRow[];
}

export function splitLocationLogic(records: SourceRecord[]): LocationLogic {
  // Each row the file had: the kept record of a name and the ones it replaced.
  const rows = records.flatMap((record) => [{ record, type: record.type, ip: record.ips[0] ?? '' }, ...(record.also ?? []).map((other) => ({ record, ...other }))]);
  const compute = rows.some((row) => !has(NETWORK_WORDS, row.type) && has(COMPUTE_WORDS, row.type));
  const network = rows.some((row) => has(NETWORK_WORDS, row.type));
  const onlyNetwork = network && !compute;
  const mixed = network && compute;
  const isComputer = (record: SourceRecord) => has(COMPUTE_WORDS, record.type) || (record.also ?? []).some((other) => has(COMPUTE_WORDS, other.type));
  return {
    devices: onlyNetwork ? [] : records.filter((record) => record.name && (!mixed || isComputer(record))),
    network: rows
      .filter((row) => (onlyNetwork || has(NETWORK_WORDS, row.type)) && (row.record.name || row.ip))
      .map((row) => ({ key: row.record.name, name: row.record.display, type: row.type, ip: row.ip })),
  };
}
