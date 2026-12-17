import { ActiveDirectory, type DirectoryComputer, PowerShellRunner } from '@platform/directory';
import { join } from 'node:path';
import type { AdConnector } from './connector-model.js';
import { connectGmp, type GmpConnect } from './connectors/greenbone.js';
import { type Http, realHttp } from './connectors/http.js';

/** What the module reads from the systems by itself. Read only: there is nothing here that writes to them. */
export interface Connections {
  activeDirectory(settings: AdConnector, password: string | null): { computers(): Promise<DirectoryComputer[]> };
  http: Http;
  greenbone: GmpConnect;
}

export const realConnections: Connections = {
  activeDirectory(settings, password) {
    const runner = new PowerShellRunner({ scriptsDir: join(process.env.DATA_DIR || './data', 'inventory-scripts'), timeoutMs: 10 * 60_000 });
    const directory = new ActiveDirectory(runner, {
      server: settings.server,
      baseDn: settings.baseDn,
      credential: settings.credentialUsername && password ? { username: settings.credentialUsername, password } : undefined,
    });
    return { computers: () => directory.computers() };
  },
  http: realHttp,
  greenbone: connectGmp,
};

let current: Connections = realConnections;
/** For tests: replace the connections, or restore the real ones with no argument. */
export function useConnections(connections: Connections = realConnections): void {
  current = connections;
}
export const connections = (): Connections => current;
