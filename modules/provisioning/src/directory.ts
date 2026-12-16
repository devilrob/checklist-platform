import type { SecretStore } from '@platform/core';
import { ActiveDirectory, type Directory, DryRunDirectory, type Exchange, ExchangeOnline, GraphClient, PowerShellRunner } from '@platform/directory';
import { join } from 'node:path';
import type { Settings } from './model.js';
import { CREDENTIAL_SECRET, GRAPH_SECRET } from './store.js';

/** What the module needs from Microsoft 365. */
export type Cloud = Pick<GraphClient, 'addMember' | 'removeMember' | 'memberships' | 'searchGroups' | 'group'>;

/** What the module needs from the outside world. Tests replace it; production builds it from the saved settings. */
export interface Connections {
  directory(orgId: string, settings: Settings, secrets: SecretStore): Promise<Directory>;
  cloud(orgId: string, settings: Settings, secrets: SecretStore): Promise<Cloud | null>;
  exchange(orgId: string, settings: Settings, secrets: SecretStore): Promise<Exchange | null>;
}

const scriptsDir = () => join(process.env.DATA_DIR || './data', 'provisioning-scripts');

export const realConnections: Connections = {
  async directory(orgId, settings, secrets) {
    const configured = settings.server !== '' || settings.baseDn !== '';
    const password = settings.credentialUsername ? await secrets.get(orgId, CREDENTIAL_SECRET) : null;
    const reader = configured
      ? new ActiveDirectory(new PowerShellRunner({ scriptsDir: scriptsDir(), executable: settings.powershellPath || undefined }), {
        server: settings.server,
        baseDn: settings.baseDn,
        credential: settings.credentialUsername && password ? { username: settings.credentialUsername, password } : undefined,
      })
      : null;
    // Nothing in a directory changes until an administrator has switched to live changes.
    if (settings.mode === 'live' && reader) return reader;
    return new DryRunDirectory(reader);
  },
  async exchange(_orgId, settings) {
    if (!settings.exchangeAppId || !settings.exchangeOrganization || !settings.exchangeThumbprint) return null;
    // A company with many shared mailboxes takes many minutes to read: two calls to Exchange for each.
    const runner = new PowerShellRunner({ scriptsDir: scriptsDir(), executable: settings.powershellPath || undefined, timeoutMs: 30 * 60_000 });
    // Adding is given ten minutes: less than what the quarter-hour task waits before it takes a write for lost.
    const writer = new PowerShellRunner({ scriptsDir: scriptsDir(), executable: settings.powershellPath || undefined, timeoutMs: 10 * 60_000 });
    return new ExchangeOnline(runner, { appId: settings.exchangeAppId, organization: settings.exchangeOrganization, thumbprint: settings.exchangeThumbprint }, writer);
  },
  async cloud(orgId, settings, secrets) {
    const secret = await secrets.get(orgId, GRAPH_SECRET);
    if (!settings.graphTenantId || !settings.graphClientId || !secret) return null;
    return new GraphClient({ tenantId: settings.graphTenantId, clientId: settings.graphClientId, clientSecret: secret });
  },
};

let current: Connections = realConnections;
/** For tests: replace the connections, or restore the real ones with no argument. */
export function useConnections(connections: Connections = realConnections): void {
  current = connections;
}
export const connections = (): Connections => current;
