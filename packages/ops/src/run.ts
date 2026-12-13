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

/**
 * A console started from PowerShell 7 hands its module folders to Windows PowerShell 5.1, which then loads modules written for 7
 * ("Cannot find drive Cert", "Cannot find an overload for ExtractToDirectory"). The 5.1 folders alone are what it needs.
 */
export const windowsPowerShellModules = () => `${process.env.ProgramFiles ?? 'C:\\Program Files'}\\WindowsPowerShell\\Modules;${process.env.SystemRoot ?? 'C:\\Windows'}\\system32\\WindowsPowerShell\\v1.0\\Modules`;
