import { spawn, execFile } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SCRIPTS, type ScriptName } from './scripts.js';

const WINDOWS_POWERSHELL = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
// Escape sequences a console adds to its output (colours and the like).
const ANSI = new RegExp(`${String.fromCharCode(27)}(?:[@-Z\\\\-_]|\\[[0-?]*[ -/]*[@-~])`, 'g');

export interface Launch {
  /** The script file to run. */
  file: string;
  /** What goes to standard input: base64 of a JSON document. */
  stdin: string;
  timeoutMs: number;
}
export interface LaunchResult {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}
/** How a script file is started. Replaceable so tests never need PowerShell. */
export type Launcher = (launch: Launch) => Promise<LaunchResult>;

export interface RunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  exitCode: number | null;
}

function kill(child: ReturnType<typeof spawn>) {
  if (process.platform === 'win32' && child.pid) execFile('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true }, () => undefined);
  else child.kill('SIGKILL');
}

export function powerShellLauncher(executable?: string): Launcher {
  const exe = executable || (existsSync(WINDOWS_POWERSHELL) ? WINDOWS_POWERSHELL : 'powershell.exe');
  return ({ file, stdin, timeoutMs }) => new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const child = spawn(exe, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    // A process that dies before reading its input reports the failure through 'close'.
    child.stdin.on('error', () => undefined);
    child.stdin.end(stdin, 'utf8');
    const timer = setTimeout(() => { timedOut = true; kill(child); }, timeoutMs);
    // A character can be split between two chunks: the decoders hold the half until the rest arrives.
    const out = new StringDecoder('utf8');
    const err = new StringDecoder('utf8');
    child.stdout.on('data', (chunk: Buffer) => { stdout += out.write(chunk); });
    child.stderr.on('data', (chunk: Buffer) => { stderr += err.write(chunk); });
    child.on('error', (error) => { stderr += error.message; });
    child.on('close', (code) => { clearTimeout(timer); stdout += out.end(); stderr += err.end(); resolve({ code: timedOut ? null : code, stdout, stderr, timedOut }); });
  });
}

/** Runs only the scripts in `scripts.ts`: nothing else can be named, and values travel as data, never as arguments. */
export class PowerShellRunner {
  private readonly ready = new Map<ScriptName, string>();

  constructor(private readonly options: { scriptsDir: string; launcher?: Launcher; executable?: string; timeoutMs?: number }) {}

  /** The script is written under the platform's data folder once per content, so an edited file is never run. */
  private async fileFor(name: ScriptName): Promise<string> {
    const cached = this.ready.get(name);
    if (cached) return cached;
    const content = SCRIPTS[name];
    const hash = createHash('sha256').update(content).digest('hex').slice(0, 12);
    const file = join(this.options.scriptsDir, `${name.replace(/\.ps1$/, '')}-${hash}.ps1`);
    await mkdir(this.options.scriptsDir, { recursive: true });
    // Windows PowerShell 5.1 reads a script without a byte order mark as ANSI.
    const wanted = `\uFEFF${content}`;
    if ((await readFile(file, 'utf8').catch(() => '')) !== wanted) await writeFile(file, wanted, 'utf8');
    this.ready.set(name, file);
    return file;
  }

  async run(name: ScriptName, input: Record<string, unknown>, secrets: string[] = []): Promise<RunResult> {
    if (!(name in SCRIPTS)) throw new Error('That script is not allowed.');
    const launcher = this.options.launcher ?? powerShellLauncher(this.options.executable);
    const stdin = Buffer.from(JSON.stringify(input), 'utf8').toString('base64');
    const result = await launcher({ file: await this.fileFor(name), stdin, timeoutMs: this.options.timeoutMs ?? 120_000 });
    const mask = (text: string) => secrets.filter(Boolean).reduce((out, secret) => out.split(secret).join('[REDACTED]'), text.replace(ANSI, ''));
    return { ok: !result.timedOut && result.code === 0, stdout: mask(result.stdout), stderr: mask(result.stderr), timedOut: result.timedOut, exitCode: result.code };
  }
}
