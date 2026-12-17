import { Client, type ClientChannel } from 'ssh2';
import type { ConnectorSettings } from '../connector-model.js';
import type { GmpSecrets, GmpSession } from './greenbone.js';
import { ConnectorError } from './http.js';

/**
 * Reaches the scanner as its own Linux account: SSH, then `gvm-cli` against the local gvmd socket. Each command is one
 * `gvm-cli` run, so the GMP password travels on its standard input, never in a command line another user could list.
 */
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_STDERR = 8 * 1024;
const CONNECT_MS = 30_000;
/** A report page can take minutes on a busy scanner. */
const REPORT_MS = 5 * 60_000;

/** The key as `ssh-keygen -l` prints it ("SHA256:…") or as 64 hex digits, as hex. Empty when it is neither. */
export function hostKeyHex(value: string): string {
  const text = value.trim().replace(/^SHA256:/i, '');
  if (/^[0-9a-f]{64}$/i.test(text)) return text.toLowerCase();
  if (/^[A-Za-z0-9+/]{43}=?$/.test(text)) return Buffer.from(text, 'base64').toString('hex');
  return '';
}
export const hostKeyText = (hex: string) => `SHA256:${Buffer.from(hex, 'hex').toString('base64').replace(/=+$/, '')}`;

const quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;

/** Why `gvm-cli` failed, from what it said, without repeating it. */
function cliFailure(stderr: string, code: number | null): ConnectorError {
  if (code === 127 || /command not found/i.test(stderr)) return new ConnectorError('The gvm-cli program was not found at the configured path.');
  if (/permission denied/i.test(stderr)) return new ConnectorError('The Linux account cannot use the gvmd socket. Check its group (for example _gvm) and the socket path.');
  if (/no such file or directory/i.test(stderr)) return new ConnectorError('The gvmd socket or gvm-cli was not found at the configured path.');
  if (/auth|login|credential/i.test(stderr)) return new ConnectorError('Greenbone did not accept the user and password.');
  return new ConnectorError(`gvm-cli failed (exit ${code ?? 'none'}).`);
}

export type SshClient = Pick<Client, 'on' | 'once' | 'connect' | 'exec' | 'end'>;

export function connectSsh(settings: ConnectorSettings['greenbone'], secrets: GmpSecrets, makeClient: () => SshClient = () => new Client()): Promise<GmpSession> {
  return new Promise((resolve, reject) => {
    const pinned = hostKeyHex(settings.hostKey);
    const client = makeClient();
    let seen = '';
    let settled = false;
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    client.on('ready', () => {
      settled = true;
      resolve({
        send: (command) => {
          // The login is done by gvm-cli on every run, with the password on its input.
          if (command.startsWith('<authenticate')) return Promise.resolve('<authenticate_response status="200" status_text="OK"/>');
          // gvm-cli gives up after 60 seconds unless told otherwise, and a report page can take longer.
          const wait = command.startsWith('<get_reports') ? REPORT_MS : CONNECT_MS;
          const line = [quote(settings.cliPath), '--timeout', String(Math.ceil(wait / 1000)), '--gmp-username', quote(settings.username), 'socket', '--socketpath', quote(settings.socketPath), '--xml', quote(command)].join(' ');
          return new Promise((done, failed) => {
            client.exec(line, (error, stream: ClientChannel) => {
              if (error) return failed(new ConnectorError('The command could not be run on the Greenbone server.'));
              const chunks: Buffer[] = [];
              let size = 0;
              let stderr = '';
              let over = false;
              const timer = setTimeout(() => { over = true; stream.close(); failed(new ConnectorError('Greenbone did not answer in time.')); }, wait);
              stream.on('data', (chunk: Buffer) => {
                size += chunk.length;
                if (size > MAX_BYTES && !over) { over = true; clearTimeout(timer); stream.close(); failed(new ConnectorError('The Greenbone answer was too large.')); } else chunks.push(chunk);
              });
              stream.stderr.on('data', (chunk: Buffer) => { if (stderr.length < MAX_STDERR) stderr += chunk.toString('utf8').slice(0, MAX_STDERR - stderr.length); });
              stream.on('close', (code: number | null) => {
                clearTimeout(timer);
                if (over) return;
                over = true;
                if (code !== 0) failed(cliFailure(stderr, code));
                else done(Buffer.concat(chunks).toString('utf8'));
              });
              stream.stdin.write(`${secrets.password}\n`);
              stream.stdin.end();
            });
          });
        },
        close: () => client.end(),
      });
    });
    client.on('error', (error: Error & { level?: string }) => {
      if (seen && pinned !== seen) return fail(new ConnectorError(pinned ? 'The Greenbone server key is not the one saved.' : `The Greenbone server key is ${hostKeyText(seen)}. If that is the right server, save it as the server key.`));
      if (error.level === 'client-authentication') return fail(new ConnectorError('The Linux account was not accepted over SSH. Check the user and the password or key.'));
      return fail(new ConnectorError(`The Greenbone server could not be reached over SSH${(error as NodeJS.ErrnoException).code ? ` (${(error as NodeJS.ErrnoException).code})` : ''}.`));
    });
    client.connect({
      host: settings.host, port: settings.sshPort, username: settings.sshUsername, readyTimeout: CONNECT_MS, keepaliveInterval: 0,
      ...(settings.sshAuth === 'key' ? { privateKey: secrets.ssh, ...(secrets.passphrase ? { passphrase: secrets.passphrase } : {}) } : { password: secrets.ssh }),
      // Only a server whose key was saved is trusted: the key it presents is kept to say what it was when it does not match.
      hostHash: 'sha256',
      hostVerifier: (hash: string) => {
        seen = String(hash).toLowerCase();
        return pinned !== '' && seen === pinned;
      },
    });
  });
}
