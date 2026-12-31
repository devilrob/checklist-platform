import { adRowOf, classify, isWindowsClient } from './classify.js';
import { issuesOf } from './issues.js';
import { splitLocationLogic } from './location-logic.js';
import {
  type Asset, type AssetClass, type ExpectedColumn, EXPECTED_COLUMNS, type Gap, GAPS, type Issue, ISSUES, type Settings, type SourceKey, type SourceRecord, SOURCES,
} from './model.js';
import { osDiffers, timeOf } from './normalize.js';
import { CLASS_OF, type Registered } from './register.js';
import { lookalikes } from './similar.js';
import { isComputer, judge } from './templates.js';

export interface SourceInput {
  source: SourceKey;
  records: SourceRecord[];
}

/** Name shown for a device: the first source in this order that has it. */
const NAME_ORDER: SourceKey[] = ['ad', 'manageEngine', 'sophos', 'locationLogic', 'intune', 'defender'];
/** Whose OS wins: the management agent knows best, a directory attribute least. */
const OS_ORDER: SourceKey[] = ['manageEngine', 'sophos', 'ad', 'locationLogic', 'intune', 'defender'];
const DAY = 86_400_000;

export function chooseOs(records: Partial<Record<SourceKey, SourceRecord>>): Pick<Asset, 'os' | 'osSource' | 'osConflict'> {
  const options = OS_ORDER.flatMap((source) => {
    const os = records[source]?.os;
    return os ? [{ source, os }] : [];
  });
  if (!options.length) return { os: '', osSource: '', osConflict: false };
  // The first source in priority order that reports one.
  const best = options[0]!;
  return { os: best.os, osSource: best.source, osConflict: options.some((option, index) => options.slice(index + 1).some((other) => osDiffers(option.os, other.os))) };
}

/** The address of the agent that spoke last (Sophos or ManageEngine), then the directory, then the asset record. */
function chooseIp(records: Partial<Record<SourceKey, SourceRecord>>, own?: Registered): Pick<Asset, 'ip' | 'ipSource' | 'ipValidation'> {
  const agents = (['sophos', 'manageEngine'] as const)
    .flatMap((source) => (records[source]?.ips[0] ? [{ source, ip: records[source]!.ips[0]!, at: timeOf(records[source]!.lastSeen) }] : []))
    // The one with a later date first; undated loses to dated; a tie goes to Sophos, the more real-time agent.
    .sort((a, b) => (Number.isFinite(b.at) ? b.at : -Infinity) - (Number.isFinite(a.at) ? a.at : -Infinity) || (a.source === 'sophos' ? -1 : 1));
  if (agents[0]) return { ip: agents[0].ip, ipSource: agents[0].source, ipValidation: 'OK' };
  if (records.ad?.ips[0]) return { ip: records.ad.ips[0], ipSource: 'ad', ipValidation: 'From AD' };
  if (records.locationLogic?.ips[0]) return { ip: records.locationLogic.ips[0], ipSource: 'locationLogic', ipValidation: 'From Location Logic' };
  if (own?.ips[0]) return { ip: own.ips[0], ipSource: '', ipValidation: 'From register' };
  return { ip: '', ipSource: '', ipValidation: 'Missing' };
}

/**
 * One row per device, joined on the exact normalized name. A name that merely looks alike is another device:
 * nothing is merged by similarity.
 *
 * A registered device is listed once, whoever reports it, with what was written here first and its template saying where it must be; one out
 * of service is not listed. What only the systems know is listed too. With `alone`, the register is the source of the list: Location Logic
 * then says nothing, this application is the inventory, and what is not registered is missing from it. `deleted`: when each name was deleted here.
 */
export function consolidate(systems: SourceInput[], settings: Settings, now = Date.now(), register?: Registered[], alone = true, deleted: ReadonlyMap<string, string> = new Map()): Asset[] {
  const only = register !== undefined && alone;
  const inputs = only ? systems.filter((input) => input.source !== 'locationLogic') : systems;
  const registered = new Map(register?.map((device) => [device.key, device]));
  const byName = new Map<string, Partial<Record<SourceKey, SourceRecord>>>();
  const join = (source: SourceKey, record: SourceRecord) => {
    const device = byName.get(record.name) ?? {};
    device[source] = record;
    byName.set(record.name, device);
  };
  const locationLogic = splitLocationLogic(inputs.find((input) => input.source === 'locationLogic')?.records ?? []);
  for (const { source, records } of inputs) {
    for (const record of source === 'locationLogic' ? locationLogic.devices : records) join(source, record);
  }
  // A device only Intune or only Defender knows is often a phone or a stray: listed unless the company turned that off.
  const leftOut = (records: Partial<Record<SourceKey, SourceRecord>>) => {
    const sources = SOURCES.filter((source) => records[source]);
    return sources.length === 1 && ((sources[0] === 'intune' && !settings.includeIntuneOnly) || (sources[0] === 'defender' && !settings.includeDefenderOnly));
  };
  // Network equipment no other system lists is still a thing to scan and to look at, but nothing is expected of it.
  const networkOnly = new Set<string>();
  const inReport = new Map(inputs.find((input) => input.source === 'locationLogic')?.records.map((record) => [record.name, record]));
  for (const row of locationLogic.network) {
    const other = byName.get(row.key);
    if (!row.key || (other && !leftOut(other))) continue;
    join('locationLogic', inReport.get(row.key)!);
    networkOnly.add(row.key);
  }

  for (const { key, out } of registered.values()) {
    if (out) byName.delete(key);
    else if (!byName.has(key)) byName.set(key, {});
  }

  const intuneLoaded = inputs.some((input) => input.source === 'intune');
  const assets: Asset[] = [];
  for (const [key, records] of byName) {
    const sources = SOURCES.filter((source) => records[source]);
    const own = registered.get(key);
    if (!own && leftOut(records)) continue;

    const presence: Asset['presence'] = {};
    const staleIn: SourceKey[] = [];
    for (const source of sources) {
      const seen = timeOf(records[source]!.lastSeen);
      const stale = Number.isFinite(seen) && now - seen > settings.staleDays * DAY;
      presence[source] = { lastSeen: records[source]!.lastSeen, stale };
      if (stale) staleIn.push(source);
    }
    const first = (field: 'user' | 'model' | 'serial', order = NAME_ORDER) => order.map((source) => records[source]?.[field]).find(Boolean) ?? '';
    const name = own?.name ?? NAME_ORDER.map((source) => records[source]?.display).find(Boolean) ?? key;
    const os = chooseOs(records);
    const type = records.locationLogic?.type ?? '';
    const kind = own
      ? { ...CLASS_OF[own.rules.kind], matrixKey: own.rules.kind, isServer: CLASS_OF[own.rules.kind].assetClass === 'server', evidence: 'register', confidence: 1 }
      : classify({ type, os: os.os, name: key }, settings.hostnamePatterns);
    const mdr = records.sophos && records.defender ? 'Sophos + Defender' : records.sophos ? 'Sophos' : records.defender ? 'Defender' : '';

    const row = settings.expectations[kind.matrixKey];
    const adRow = settings.expectations[adRowOf(kind.matrixKey, { type, os: os.os, name: key })];
    const asked = EXPECTED_COLUMNS.filter((column) => {
      if (networkOnly.has(key) || (only && column === 'locationLogic')) return false;
      if (!(column === 'ad' ? adRow : row)[column]) return false;
      // Intune is expected only of a device confirmed to run a Windows client: without an OS, it is not.
      return !(column === 'intune' && !(intuneLoaded && isWindowsClient(os.os)));
    });
    const present = (column: ExpectedColumn) => (column === 'mdr' ? Boolean(records.sophos || records.defender) : Boolean(records[column]));
    // A registered device answers to its template; one only the systems know, to the matrix of Settings.
    const { expected, missing }: { expected: ExpectedColumn[]; missing: ExpectedColumn[] } = own ? judge(own.rules, { os: os.os, name: key }, (system) => Boolean(records[system]), intuneLoaded) : { expected: asked, missing: asked.filter((column) => !present(column)) };
    // What asks for Location Logic asks for the inventory, whichever it is; what is registered is in it.
    const inventory: Gap[] = only && (own || row.locationLogic) ? ['register'] : [];
    assets.push({
      key, name, ...(own?.names?.length ? { names: own.names } : {}), presence, mdr, possibleSophos: '', ...os, ...chooseIp(records, own),
      assetClass: kind.assetClass, subClass: kind.subClass, matrixKey: kind.matrixKey, isServer: kind.isServer, evidence: kind.evidence, confidence: kind.confidence,
      expected: [...inventory, ...expected], missing: own ? missing : [...inventory, ...missing], staleIn,
      // The directory's column is the description of the account, which is not always a person: the register does not repeat it.
      user: own?.person || first('user', only ? NAME_ORDER.filter((source) => source !== 'ad') : NAME_ORDER), model: own?.model || first('model'), serial: own?.serial || first('serial'),
      // What is registered answers to its template also here: a computer that Location Logic takes for network equipment is a computer.
      network: own ? (!sources.length || networkOnly.has(key)) && !expected.length && !isComputer(own.rules.kind) : networkOnly.has(key), counted: own?.rules.inReport ?? true,
      ips: [...new Set([...Object.values(records).flatMap((record) => record?.ips ?? []), ...(own?.ips ?? [])])],
      deviceId: own?.id ?? null, icon: own?.icon ?? null, addressed: own?.addressed ?? true, unregistered: only && !own, deletedAt: own ? null : deleted.get(key) ?? null,
    });
  }
  // The most complete devices first, then by name: a stable order, so a page does not shuffle between reads.
  return assets.sort((a, b) => Object.keys(b.presence).length - Object.keys(a.presence).length || a.name.localeCompare(b.name));
}

/**
 * Fills in, for the devices about to be shown, a Sophos record under a lookalike name that no other system knows.
 * Comparing names costs far more than joining them, so it is not done for devices nobody is looking at.
 */
export function suggestSophos(all: Asset[], shown: Asset[]): Asset[] {
  const sophos = all.filter((asset) => asset.presence.sophos);
  const similar = lookalikes(sophos.map((asset) => asset.key));
  const alone = new Set(sophos.filter((asset) => Object.keys(asset.presence).length === 1).map((asset) => asset.key));
  return shown.map((asset) => {
    const found = asset.presence.sophos ? '' : similar(asset.key);
    return alone.has(found) ? { ...asset, possibleSophos: found } : asset;
  });
}

export function summarize(assets: Asset[]) {
  const bySource = Object.fromEntries(SOURCES.map((source) => [source, 0])) as Record<SourceKey, number>;
  const byClass: Record<AssetClass, number> = { endpoint: 0, server: 0, network: 0, peripheral: 0, unknown: 0 };
  const byIssue = Object.fromEntries(ISSUES.map((issue) => [issue, 0])) as Record<Issue, number>;
  const missingBy = Object.fromEntries(GAPS.map((gap) => [gap, 0])) as Record<Gap, number>;
  let withIssue = 0;
  for (const asset of assets) {
    for (const source of Object.keys(asset.presence) as SourceKey[]) bySource[source] += 1;
    byClass[asset.assetClass] += 1;
    const issues = issuesOf(asset);
    if (issues.length) withIssue += 1;
    for (const issue of issues) byIssue[issue] += 1;
    for (const column of asset.missing) missingBy[column] += 1;
  }
  return { devices: assets.length, bySource, byClass, byIssue, withIssue, missingBy };
}
