/**
 * Brings V7's Network Watch settings across: which devices are watched and the LibreNMS address.
 * The token is encrypted with a V7 key and is typed again here. What is already set here is kept.
 */
import { audit, type ImportReport, type ModuleImport, readSetting, writeSetting } from '@platform/core';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CONNECTION_KEY, RULES_KEY, type StoredConnection } from './check.js';
import { manifest } from './manifest.js';
import { connectionSchema, DEFAULT_RULES, type Rules, rulesSchema } from './model.js';

type V7 = Record<string, unknown>;

const strings = (value: unknown) =>
  (Array.isArray(value) ? value : []).map((item) => String(item ?? '').trim()).filter(Boolean);

const compiles = (pattern: string) => {
  try {
    new RegExp(pattern, 'i');
    return true;
  } catch {
    return false;
  }
};

/** V7 keeps these in a file of their own; the first path is an extracted backup, the second the application folder. */
async function readFileSettings(folder: string): Promise<V7 | null> {
  const path = [join(folder, 'network-watch-settings.json'), join(folder, 'data', 'network-watch-settings.json')].find((candidate) => existsSync(candidate));
  if (!path) return null;
  const content = await readFile(path, 'utf8');
  return JSON.parse(content.charCodeAt(0) === 0xfeff ? content.slice(1) : content) as V7;
}

function readConfig(folder: string): V7 {
  const path = [join(folder, 'data', 'app.sqlite3'), join(folder, 'main-app.sqlite')].find((candidate) => existsSync(candidate));
  if (!path) throw new Error(`No V7 database in ${folder}. --from must be an extracted V7 backup or a copy of the V7 application folder.`);
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    const row = database.prepare("select v from kv_json where k = 'config'").get() as { v: string } | undefined;
    return row ? ((JSON.parse(row.v) ?? {}) as V7) : {};
  } finally {
    database.close();
  }
}

function toRules(v7: V7): Rules {
  const number = (value: unknown, fallback: number, max: number) => Math.min(max, Math.max(1, Number(value) || fallback));
  const kept = (value: unknown, fallback: string[]) => (strings(value).length ? strings(value) : fallback);
  // V7 had one list of name patterns and told firewalls apart in its own code.
  const patterns = strings(v7.hostnamePatterns).filter(compiles);
  const firewall = patterns.filter((pattern) => /fw|firewall/i.test(pattern));
  return rulesSchema.parse({
    includeSwitches: v7.includeSwitches !== false,
    includeFirewalls: v7.includeFirewalls !== false,
    acceptedTypes: Array.isArray(v7.acceptedTypes) ? strings(v7.acceptedTypes) : DEFAULT_RULES.acceptedTypes,
    firewallPatterns: firewall,
    switchPatterns: patterns.filter((pattern) => !firewall.includes(pattern)),
    excludedDeviceIds: strings(v7.excludedDeviceIds),
    excludedHostnames: strings(v7.excludedHostnames),
    staleAfterMinutes: Math.round(number(v7.staleAfterMinutes, DEFAULT_RULES.staleAfterMinutes, 1440)),
    availabilityThresholdPct: number(v7.availabilityThresholdPct, DEFAULT_RULES.availabilityThresholdPct, 100),
    powerDeviceGroup: String(v7.powerDeviceGroup ?? '').trim(),
    pduNameMarkers: kept(v7.pduNameMarkers, DEFAULT_RULES.pduNameMarkers),
    upsNameMarkers: kept(v7.upsNameMarkers, DEFAULT_RULES.upsNameMarkers),
    powerStaleMinutes: DEFAULT_RULES.powerStaleMinutes,
  });
}

export const v7Import: ModuleImport = {
  moduleId: manifest.id,
  async run({ db, orgId, folder, apply, requestId }): Promise<ImportReport> {
    const config = readConfig(folder);
    const file = await readFileSettings(folder);
    const rules = file ? toRules(file) : null;
    const address = String(config.libreNmsUrl ?? '').trim();
    const connection = address
      ? connectionSchema.safeParse({
        url: /^https?:\/\//i.test(address) ? address : `http://${address}`,
        verifyTls: config.libreNmsVerifyTls !== false,
        ca: String(config.libreNmsCaCertificate ?? ''),
      })
      : null;

    const rulesHere = (await readSetting(db, orgId, RULES_KEY)) !== null;
    const connectionHere = (await readSetting(db, orgId, CONNECTION_KEY)) !== null;

    const counts: Record<string, number> = {
      'settings file found': file ? 1 : 0,
      'firewall name patterns': rules?.firewallPatterns.length ?? 0,
      'switch name patterns': rules?.switchPatterns.length ?? 0,
      'excluded devices': (rules?.excludedDeviceIds.length ?? 0) + (rules?.excludedHostnames.length ?? 0),
      'LibreNMS address found': connection?.success ? 1 : 0,
    };
    const notes = [
      'The LibreNMS token is not imported: type it in Network status > Settings.',
      'V7 also recognised some host names as firewalls or switches in its own code: check the name patterns and use the preview.',
    ];
    if (!connection?.success) notes.push('No usable LibreNMS address in V7 (it may be in its .env file): type it in the settings.');
    if (connection?.success && config.libreNmsVerifyTls !== true) {
      notes.push('V7 may not have verified the LibreNMS certificate. Here it is verified: if the test fails, add your certificate authority.');
    }
    if (rules && rulesHere) notes.push('Device rules already set here were kept.');
    if (connection?.success && connectionHere) notes.push('The connection already set here was kept.');
    if (!apply) return { applied: false, counts, notes };

    if (rules && !rulesHere) await writeSetting(db, orgId, RULES_KEY, rules);
    if (connection?.success && !connectionHere) {
      const { url, verifyTls, ca } = connection.data;
      await writeSetting(db, orgId, CONNECTION_KEY, { url, verifyTls, ca, tokenRef: null } satisfies StoredConnection);
    }
    await audit(db, { orgId, actor: 'import', action: 'network.imported', detail: counts, requestId: requestId ?? randomUUID() });
    return { applied: true, counts, notes };
  },
};
