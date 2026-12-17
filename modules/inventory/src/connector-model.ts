import { z } from 'zod';
import { SOURCES, type SourceKey } from './model.js';

/** The inventory sources, and the vulnerability scanner. */
export const CONNECTORS = [...SOURCES, 'greenbone'] as const;
export type ConnectorKey = SourceKey | 'greenbone';

/**
 * How each source is read by itself. Every connector is off until an administrator switches it on, only reads,
 * and has one secret (a password, client secret, key or token) kept apart from these settings.
 */
const text = (max: number) => z.string().trim().max(max).regex(/^[^\0\r\n]*$/);
const identifier = z.string().trim().max(100).regex(/^[A-Za-z0-9._-]*$/, 'invalid_id');
/** An https server without path, user or query: what a secret may be sent to. */
const origin = z.string().trim().max(300).regex(/^$|^https:\/\/[A-Za-z0-9.-]+(:\d{1,5})?\/?$/i, 'invalid_url');
const names = z.array(text(100).min(1)).max(100);
const days = z.union([z.literal(0), z.literal(7), z.literal(30), z.literal(60), z.literal(90)]);
/** Location Logic puts these inside its query: nothing that could change what the query means. */
const filterValues = z.array(z.string().regex(/^[A-Za-z0-9 _./-]{1,60}$/, 'invalid_filter')).max(50);

export const SOPHOS_HEALTH = ['good', 'suspicious', 'bad', 'unknown'] as const;
export const INTUNE_PLATFORMS = ['windows', 'ios', 'macos', 'android', 'linux', 'other'] as const;
export const DEFENDER_ONBOARDING = ['onboarded', 'canBeOnboarded', 'unsupported', 'insufficientInfo'] as const;
export const DEFENDER_PLATFORMS = ['windowsClient', 'windowsServer', 'macos', 'linux', 'other'] as const;
export const DEFENDER_HEALTH = ['Active', 'Inactive', 'ImpairedCommunication', 'NoSensorData', 'NoSensorDataImpairedCommunication'] as const;

export const CONNECTOR_SCHEMAS = {
  ad: z.object({
    enabled: z.boolean(),
    /** A domain controller; empty lets Windows choose. */
    server: z.string().trim().max(200).regex(/^[A-Za-z0-9.-]*$/, 'invalid_server'),
    /** Where to look; empty means the whole domain. */
    baseDn: z.string().trim().max(500).regex(/^$|^(OU|CN|DC)=[^\0\r\n]+$/i, 'invalid_dn'),
    /** Only when the service's own account may not read. */
    credentialUsername: text(200),
  }),
  sophos: z.object({
    enabled: z.boolean(), clientId: identifier,
    /** Empty asks Sophos which tenant and region the credential belongs to. */
    tenantId: identifier,
    apiHost: z.string().trim().max(200).regex(/^$|^https:\/\/([a-z0-9-]+\.)*sophos\.com\/?$/i, 'invalid_url'),
    includeComputers: z.boolean(), includeServers: z.boolean(), lastSeenDays: days, healthStatuses: z.array(z.enum(SOPHOS_HEALTH)),
  }),
  intune: z.object({ enabled: z.boolean(), tenantId: identifier, clientId: identifier, platforms: z.array(z.enum(INTUNE_PLATFORMS)).min(1) }),
  defender: z.object({
    enabled: z.boolean(),
    /** Both empty uses the application and secret saved for Intune. */
    tenantId: identifier, clientId: identifier,
    onboardingStatuses: z.array(z.enum(DEFENDER_ONBOARDING)).min(1), osPlatforms: z.array(z.enum(DEFENDER_PLATFORMS)).min(1), lastSeenDays: days,
    healthStatuses: z.array(z.enum(DEFENDER_HEALTH)), includeRbacGroups: names, includeTags: names, excludeTags: names,
  }),
  locationLogic: z.object({
    enabled: z.boolean(), baseUrl: origin, accountId: identifier, appName: text(100).min(1),
    operationPath: z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9._/-]+$/, 'invalid_id'), typeFilters: filterValues, statusFilters: filterValues,
  }),
  manageEngine: z.object({
    enabled: z.boolean(), baseUrl: origin, verifyTls: z.boolean(),
    /** The certificate of a private authority, in PEM form. */
    trustedCa: z.string().trim().max(20_000),
  }),
  greenbone: z.object({
    enabled: z.boolean(), host: z.string().trim().max(200).regex(/^[A-Za-z0-9.-]*$/, 'invalid_server'), port: z.number().int().min(1).max(65535), username: text(200),
    verifyTls: z.boolean(), trustedCa: z.string().trim().max(20_000),
  }),
} satisfies Record<ConnectorKey, z.ZodObject>;

export type ConnectorSettings = { [Key in ConnectorKey]: z.infer<(typeof CONNECTOR_SCHEMAS)[Key]> };
export type AdConnector = ConnectorSettings['ad'];

export const CONNECTOR_DEFAULTS: ConnectorSettings = {
  ad: { enabled: false, server: '', baseDn: '', credentialUsername: '' },
  sophos: { enabled: false, clientId: '', tenantId: '', apiHost: '', includeComputers: true, includeServers: true, lastSeenDays: 0, healthStatuses: [] },
  intune: { enabled: false, tenantId: '', clientId: '', platforms: ['windows'] },
  defender: { enabled: false, tenantId: '', clientId: '', onboardingStatuses: ['onboarded'], osPlatforms: ['windowsClient'], lastSeenDays: 30, healthStatuses: ['Active'], includeRbacGroups: [], includeTags: [], excludeTags: [] },
  locationLogic: {
    enabled: false, baseUrl: 'https://apps.location-logic.com', accountId: '', appName: 'Hardware Asset', operationPath: 'API/select.json',
    typeFilters: ['Ethernet Switch', 'Firewall', 'Laptop', 'PDU', 'POS Windows', 'Server', 'UPS', 'VM Server', 'Desktop'], statusFilters: ['In Active Use'],
  },
  manageEngine: { enabled: false, baseUrl: '', verifyTls: true, trustedCa: '' },
  greenbone: { enabled: false, host: '', port: 9390, username: '', verifyTls: true, trustedCa: '' },
};

/** A saved secret is for the place it was typed for: changing any of these forgets it. */
export const SECRET_BOUND_TO: { [Key in ConnectorKey]: (keyof ConnectorSettings[Key])[] } = {
  ad: ['server', 'credentialUsername'],
  sophos: ['clientId'],
  intune: ['tenantId', 'clientId'],
  defender: ['tenantId', 'clientId'],
  locationLogic: ['baseUrl', 'accountId'],
  manageEngine: ['baseUrl', 'verifyTls', 'trustedCa'],
  greenbone: ['host', 'port', 'username', 'verifyTls', 'trustedCa'],
};

export const settingKey = (source: ConnectorKey) => `inventory.connector.${source}`;
export const statusKey = (source: ConnectorKey) => `inventory.connector.${source}.status`;
export const secretName = (source: ConnectorKey) => `inventory.${source}.password`;

export interface ConnectorStatus {
  state: 'queued' | 'ok' | 'failed';
  at: string;
  count: number;
  /** Why it failed; empty otherwise. */
  error: string;
}
export interface ConnectorAnswer<Key extends ConnectorKey = ConnectorKey> {
  settings: ConnectorSettings[Key];
  status: ConnectorStatus | null;
  hasSecret: boolean;
}
