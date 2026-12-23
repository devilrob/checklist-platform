import type { ExpectedColumn, SourceKey } from './model.js';

const NAMES: Record<ExpectedColumn, string> = { ad: 'Active Directory', locationLogic: 'Location Logic', manageEngine: 'ManageEngine', intune: 'Intune', mdr: 'Sophos or Defender' };
const SOURCE_NAMES: Record<SourceKey, string> = { ad: 'Active Directory', locationLogic: 'Location Logic', manageEngine: 'ManageEngine', intune: 'Intune', sophos: 'Sophos', defender: 'Defender' };

export interface NoteEvidence {
  name: string;
  missing: ExpectedColumn[];
  hasIp: boolean;
  /** Where the device is known, with how long ago it was last seen in each (days), when known. */
  presence: Partial<Record<SourceKey, { stale: boolean }>>;
  staleIn: SourceKey[];
  possibleSophos: string;
}

/**
 * A sentence to start from, built only from what the data shows. It is offered as help while typing:
 * it is never saved by itself, so a note always has a person behind it.
 */
export function suggestNote(device: NoteEvidence): string {
  const parts: string[] = [];
  if (device.missing.length) {
    const known = (Object.keys(device.presence) as SourceKey[]).filter((source) => device.presence[source]);
    parts.push(`${device.name} is missing from ${device.missing.map((column) => NAMES[column]).join(', ')}${known.length ? ` but appears in ${known.map((source) => SOURCE_NAMES[source]).join(', ')}` : ''}.`);
  }
  if (device.missing.includes('mdr') && device.possibleSophos) parts.push(`A Sophos record named ${device.possibleSophos} may be this device: check it.`);
  if (device.staleIn.length) parts.push(`Not seen recently in ${device.staleIn.map((source) => SOURCE_NAMES[source]).join(', ')}.`);
  if (!device.hasIp) parts.push('No valid IP address in any source.');
  if (parts.length) parts.push('Reason:');
  return parts.join(' ');
}
