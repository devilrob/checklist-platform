import { spaced } from './normalize.js';
import type { AssetClass, MatrixKey, Settings } from './model.js';

export interface Classification {
  assetClass: AssetClass;
  subClass: string;
  matrixKey: MatrixKey;
  isServer: boolean;
  confidence: number;
  evidence: string;
  source: 'type' | 'os' | 'hostname' | 'none';
}

const KEYWORDS = {
  server: ['server'],
  virtualServer: ['virtual', 'vmware', 'hyper-v', 'kvm', 'virtual machine', 'vm server'],
  physicalServer: ['poweredge', 'proliant', 'thinksystem', 'server hardware'],
  pos: ['pos', 'register', 'terminal'],
  laptop: ['laptop', 'notebook', 'portable'],
  workstation: ['desktop', 'workstation', 'computer', 'pc'],
  switch: ['switch', 'ethernet switch'],
  firewall: ['firewall'],
  router: ['router'],
  accessPoint: ['access point', 'wireless access point'],
  controller: ['wireless lan controller', 'controller'],
  ups: ['ups'],
  pdu: ['pdu'],
  networkAppliance: ['network appliance', 'wireless'],
  printer: ['printer', 'mfp', 'copier'],
  scanner: ['scanner'],
};

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whole words only, plurals included: "Backups" is not a UPS and "PCI" is not a PC. */
export function hasWord(text: string, words: string[]): string | null {
  for (const word of words) {
    if (new RegExp(`(?<!\\p{L})${escape(word)}(?:e?s)?(?!\\p{L})`, 'u').test(text)) return word;
  }
  return null;
}

/** [asset class, sub class, keywords]. The specific kinds come before the generic ones. */
const BY_TYPE: [AssetClass, string, string[]][] = [
  ['network', 'switch', KEYWORDS.switch], ['network', 'firewall', KEYWORDS.firewall], ['network', 'router', KEYWORDS.router],
  ['network', 'access_point', KEYWORDS.accessPoint], ['network', 'controller', KEYWORDS.controller], ['network', 'ups', KEYWORDS.ups],
  ['network', 'pdu', KEYWORDS.pdu], ['network', 'network_appliance', KEYWORDS.networkAppliance],
  ['peripheral', 'printer', KEYWORDS.printer], ['peripheral', 'scanner', KEYWORDS.scanner],
  ['endpoint', 'pos', KEYWORDS.pos],
  ['server', 'virtual_server', KEYWORDS.virtualServer], ['server', 'physical_server', KEYWORDS.physicalServer],
  ['endpoint', 'laptop', KEYWORDS.laptop], ['endpoint', 'workstation', KEYWORDS.workstation],
  ['server', 'physical_server', KEYWORDS.server],
];

const isLinux = (os: string) => /\b(linux|ubuntu|debian|red\s*hat|rhel|centos|suse|oracle\s+linux|fedora)\b/.test(os);
const isUnix = (os: string) => /\b(unix|aix|solaris|freebsd|openbsd|netbsd)\b/.test(os);
const isEsxi = (text: string) => /\b(vmware\s*)?(esx|esxi)\b/.test(text);
const isAppliance = (text: string) => /\b(appliance|mitel|ruckus|qvsa|qnap|synology|nas|ups|pdu|controller|vcenter)\b/.test(text);

/**
 * Linux, Unix, ESXi or an appliance is often a backup box or a host that never joins the domain: whatever
 * else the device looks like, Active Directory is expected of it only as the appliance row says.
 */
export function adRowOf(matrixKey: MatrixKey, evidence: { type: string; os: string; name: string }): MatrixKey {
  const os = spaced(evidence.os).toLowerCase();
  const all = [os, evidence.type.toLowerCase(), evidence.name.toLowerCase()].join(' ');
  return isLinux(os) || isUnix(os) || isEsxi(all) || isAppliance(all) ? 'esxi_appliance' : matrixKey;
}

/** Where a classification lands in the expectations matrix. Every server lands in a server row, never in "unknown". */
export function matrixKeyOf(assetClass: AssetClass, subClass: string, os: string): MatrixKey {
  if (subClass === 'laptop') return 'laptop';
  if (subClass === 'workstation') return 'workstation';
  if (subClass === 'pos') return 'pos';
  if (subClass === 'virtual_server') return 'virtual_server';
  if (subClass === 'ups' || subClass === 'pdu') return 'ups_pdu';
  if (assetClass === 'network') return 'network';
  if (assetClass === 'peripheral') return 'peripheral';
  if (assetClass === 'server') return subClass === 'linux' || isLinux(os.toLowerCase()) || isEsxi(os.toLowerCase()) || isAppliance(os.toLowerCase()) ? 'esxi_appliance' : 'physical_server';
  return 'unknown';
}

function byType(type: string): Omit<Classification, 'matrixKey' | 'isServer'> | null {
  const low = type.toLowerCase().trim();
  if (!low) return null;
  // "Terminal Server" is a server: the word outranks the endpoint classes.
  const namesServer = hasWord(low, KEYWORDS.server) !== null;
  for (const [assetClass, subClass, words] of BY_TYPE) {
    if (namesServer && assetClass === 'endpoint') continue;
    const hit = hasWord(low, words);
    if (hit) return { assetClass, subClass, confidence: 0.9, evidence: `type:${hit}`, source: 'type' };
  }
  return null;
}

function byOs(raw: string): Omit<Classification, 'matrixKey' | 'isServer'> | null {
  const os = spaced(raw);
  const low = os.toLowerCase().trim();
  if (!low) return null;
  if (isEsxi(low)) return { assetClass: 'server', subClass: 'esxi', confidence: 0.6, evidence: 'os:esxi', source: 'os' };
  if (/\bserver\b/.test(low)) return { assetClass: 'server', subClass: 'physical_server', confidence: 0.6, evidence: 'os:server', source: 'os' };
  if (isLinux(low) && !low.includes('desktop')) return { assetClass: 'server', subClass: 'linux', confidence: 0.4, evidence: 'os:linux', source: 'os' };
  if (/windows|mac|os x|linux|ubuntu/.test(low)) return { assetClass: 'endpoint', subClass: 'workstation', confidence: 0.5, evidence: 'os:client', source: 'os' };
  return null;
}

function byHostname(name: string, patterns: Settings['hostnamePatterns']): Omit<Classification, 'matrixKey' | 'isServer'> | null {
  const upper = name.toUpperCase();
  if (!upper) return null;
  for (const [subClass, list] of Object.entries(patterns)) {
    for (const pattern of list) {
      let expression: RegExp;
      try {
        expression = new RegExp(pattern);
      } catch {
        continue; // a pattern someone mistyped must not stop the inventory
      }
      if (expression.test(upper)) {
        return { assetClass: subClass === 'server' ? 'server' : 'endpoint', subClass: subClass === 'server' ? 'physical_server' : subClass, confidence: 0.4, evidence: `hostname:${pattern}`, source: 'hostname' };
      }
    }
  }
  return null;
}

/** Type (from Location Logic) beats OS, which beats the host name. Being managed by a product is never evidence. */
export function classify(evidence: { type: string; os: string; name: string }, patterns: Settings['hostnamePatterns']): Classification {
  const found = byType(evidence.type) ?? byOs(evidence.os) ?? byHostname(evidence.name, patterns);
  if (!found) return { assetClass: 'unknown', subClass: 'other', matrixKey: 'unknown', isServer: false, confidence: 0, evidence: 'none', source: 'none' };
  return { ...found, matrixKey: matrixKeyOf(found.assetClass, found.subClass, evidence.os), isServer: found.assetClass === 'server' };
}

export const isWindowsClient = (os: string) => /\bwin(dows)?\s*(10|11)\b/i.test(os) && !/\bserver\b/i.test(os);
