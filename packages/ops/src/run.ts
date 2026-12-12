import { spawn } from 'node:child_process';

export function run(command: string, args: string[], options: { cwd?: string; env?: Record<string, string> } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: options.cwd, env: { ...process.env, ...options.env }, windowsHide: true });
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

/**
 * PostgreSQL's own tools give up administrator rights and then cannot enter the folder they were started from when it is
 * another user's (their Downloads, for one): "The current directory is invalid". They start from the Windows folder.
 * Not a default for every command: backups and others take paths relative to where the process runs.
 */
export const neutralDirectory = process.platform === 'win32' ? process.env.SystemRoot : undefined;
