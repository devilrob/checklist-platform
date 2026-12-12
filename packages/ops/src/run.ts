import { spawn } from 'node:child_process';

export function run(command: string, args: string[], options: { cwd?: string; env?: Record<string, string> } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    // The folder this was started from may be one the account that PostgreSQL's tools run as cannot enter (another user's Downloads, for one).
    const child = spawn(command, args, { cwd: options.cwd ?? (process.platform === 'win32' ? process.env.SystemRoot : undefined), env: { ...process.env, ...options.env }, windowsHide: true });
    let output = '';
    let errors = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (errors += chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve(output);
      else reject(new Error(`${command} failed (${code}): ${errors.trim().slice(0, 2000)}`));
    });
  });
}
