import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, readdir, readFile, writeFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import { join } from 'node:path';
import { createBundledCluster } from './postgres.js';
import { install, paths, readState, type Report, waitForHealth } from './installation.js';
import { run, windowsPowerShellModules } from './run.js';
import { registerServices, startUpdater, windowsServices } from './windows-services.js';

export interface Answers {
  root: string;
  pgBin: string;
  pgHost: string;
  pgPort: string;
  pgAdmin: string;
  pgAdminPassword: string;
  /** Names for the new role and database; both `platform` when empty. */
  role?: string;
  database?: string;
  /** What people type in the browser. */
  serverName: string;
  port: string;
  /** An existing certificate, or empty to make a self-signed one. */
  pfx: string;
  pfxPassphrase: string;
  firewall: boolean;
  /** Install the PostgreSQL the release carries (from this folder) instead of using an existing server. */
  bundled?: { source: string; port: string };
  /** Where updates are published (`owner/name`) and a read-only token; empty to update by hand. */
  updateRepository?: string;
  updateToken?: string;
}

/** Asks one question; `secret` hides what is typed. */
export type Ask = (question: string, options?: { fallback?: string; secret?: boolean }) => Promise<string>;

/** The newest PostgreSQL found in the usual place, or null. */
export async function findPostgres(programFiles = process.env.ProgramFiles ?? 'C:\\Program Files'): Promise<string | null> {
  const base = join(programFiles, 'PostgreSQL');
  const versions = await readdir(base).catch(() => [] as string[]);
  const found = versions
    .filter((name) => /^\d+$/.test(name) && existsSync(join(base, name, 'bin', 'psql.exe')))
    .sort((left, right) => Number(right) - Number(left));
  return found[0] ? join(base, found[0], 'bin') : null;
}

/** The way the settings parser reads it back: anything that is not plain goes in quotes the value does not contain. */
export function quoted(value: string): string {
  if (/^[\w@%+=:,./\\-]*$/.test(value)) return value;
  if (/[\r\n]/.test(value)) throw new Error('A setting cannot contain a line break');
  // Double quotes turn a written \n into a line break, so they are the last choice.
  const quote = ["'", '`', '"'].find((mark) => !value.includes(mark) && (mark !== '"' || !value.includes('\\n')));
  if (!quote) throw new Error('This value cannot be written to the settings file safely');
  return `${quote}${value}${quote}`;
}

/** Replaces `KEY=value` lines of a settings file, keeping everything else. */
export async function setSettings(file: string, values: Record<string, string>): Promise<void> {
  const remaining = new Map(Object.entries(values));
  const lines = (await readFile(file, 'utf8')).split(/\r?\n/).map((line) => {
    const key = /^([A-Z0-9_]+)=/.exec(line)?.[1];
    if (!key || !remaining.has(key)) return line;
    const value = remaining.get(key)!;
    remaining.delete(key);
    return `${key}=${quoted(value)}`;
  });
  while (lines.at(-1) === '') lines.pop();
  for (const [key, value] of remaining) lines.push(`${key}=${quoted(value)}`);
  await writeFile(file, lines.join('\n').replace(/\n*$/, '\n'));
}

const NAME = /^[a-z][a-z0-9_]{0,30}$/;

/**
 * Creates the application's role and database through an administrator account of PostgreSQL.
 * A database that already holds tables is never touched.
 */
export async function prepareDatabase(
  options: { pgBin: string; host: string; port: string; admin: string; adminPassword: string; role?: string; database?: string },
): Promise<string> {
  const role = options.role ?? 'platform';
  const database = options.database ?? 'platform';
  if (!NAME.test(role) || !NAME.test(database)) throw new Error('The database names are not valid');
  const password = randomBytes(24).toString('hex');
  const env = { PGHOST: options.host, PGPORT: options.port, PGUSER: options.admin, PGPASSWORD: options.adminPassword };
  const psql = (sql: string, name = 'postgres') =>
    run(join(options.pgBin, 'psql'), ['--no-psqlrc', '--tuples-only', '--no-align', '--set=ON_ERROR_STOP=1', '--dbname', name, '--command', sql], { env });
  await psql('select 1').catch((error: Error) => {
    throw new Error(`Cannot connect to PostgreSQL at ${options.host}:${options.port} as ${options.admin}: ${error.message}`);
  });
  const exists = (await psql(`select 1 from pg_database where datname = '${database}'`)).trim() === '1';
  if (exists) {
    const tables = Number((await psql("select count(*) from information_schema.tables where table_schema not in ('pg_catalog','information_schema')", database)).trim());
    if (tables > 0) throw new Error(`The database "${database}" already holds data; remove it or pick another name`);
  }
  // The password is ours (hexadecimal) and the names are checked above, so nothing needs quoting.
  const hasRole = (await psql(`select 1 from pg_roles where rolname = '${role}'`)).trim() === '1';
  // A role belongs to the whole cluster: only one that already owns this database is ours to reset.
  if (hasRole && (!exists || (await psql(`select pg_get_userbyid(datdba) from pg_database where datname = '${database}'`)).trim() !== role)) {
    throw new Error(`The role "${role}" already exists and is not the owner of "${database}"; choose other names for the new role and database`);
  }
  await psql(hasRole ? `alter role ${role} login password '${password}'` : `create role ${role} login password '${password}'`);
  if (!exists) await psql(`create database ${database} owner ${role} encoding 'UTF8'`);
  else await psql(`alter database ${database} owner to ${role}`);
  const host = options.host.includes(':') && !options.host.startsWith('[') ? `[${options.host}]` : options.host;
  return `postgres://${role}:${password}@${host}:${options.port}/${database}`;
}

/**
 * A self-signed certificate for the server name, valid two years, exported with a passphrase. Windows only.
 * Made with .NET directly: the New-SelfSignedCertificate cmdlet needs the Cert: drive and the PKI module, which fail to load on
 * some machines ("Cannot find drive. A drive with the name 'Cert' does not exist"), and it leaves the key in the machine store.
 */
export async function createCertificate(file: string, passphrase: string, names: string[]): Promise<void> {
  if (!names.every((name) => /^[\w.-]+$/.test(name))) throw new Error('The server name is not valid');
  const script = `
$ErrorActionPreference = 'Stop'
$names = ${names.map((name) => `'${name}'`).join(',')}
$rsa = [Security.Cryptography.RSA]::Create(2048)
$request = New-Object Security.Cryptography.X509Certificates.CertificateRequest("CN=$($names[0])", $rsa, [Security.Cryptography.HashAlgorithmName]::SHA256, [Security.Cryptography.RSASignaturePadding]::Pkcs1)
$san = New-Object Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder
foreach ($name in $names) { $san.AddDnsName($name) }
$request.CertificateExtensions.Add($san.Build())
$request.CertificateExtensions.Add((New-Object Security.Cryptography.X509Certificates.X509BasicConstraintsExtension($false, $false, 0, $false)))
$usage = [Security.Cryptography.X509Certificates.X509KeyUsageFlags]::DigitalSignature -bor [Security.Cryptography.X509Certificates.X509KeyUsageFlags]::KeyEncipherment
$request.CertificateExtensions.Add((New-Object Security.Cryptography.X509Certificates.X509KeyUsageExtension($usage, $false)))
$purposes = New-Object Security.Cryptography.OidCollection
[void]$purposes.Add((New-Object Security.Cryptography.Oid('1.3.6.1.5.5.7.3.1')))
$request.CertificateExtensions.Add((New-Object Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension($purposes, $false)))
$cert = $request.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-5), [DateTimeOffset]::UtcNow.AddYears(2))
[IO.File]::WriteAllBytes($env:PFX_FILE, $cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $env:PFX_PASSPHRASE))`;
  await run('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { env: { PFX_FILE: file, PFX_PASSPHRASE: passphrase, PSModulePath: windowsPowerShellModules() } });
}

/** `Update.cmd` asks for administrator rights, looks for a newer release on GitHub and installs it. */
export const UPDATE_COMMAND = '@echo off\r\npowershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Update.ps1" %*\r\npause\r\n';
export const UPDATE_SCRIPT = `param([switch] $Elevated)
$ErrorActionPreference = 'Stop'
# Only Windows PowerShell's own modules, whatever console this was started from.
$env:PSModulePath = "$env:ProgramFiles\\WindowsPowerShell\\Modules;$env:SystemRoot\\system32\\WindowsPowerShell\\v1.0\\Modules"
$identity = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $identity.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Start-Process powershell -Verb RunAs -Wait -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "\`"$PSCommandPath\`"", '-Elevated'
  return
}
$root = Split-Path -Parent $PSCommandPath
& (Join-Path $root 'current\\platform.cmd') update --root $root --github
if ($LASTEXITCODE -ne 0) { Write-Host 'The update did not complete; the previous version is running.' -ForegroundColor Yellow }
# A newer minor version of the included PostgreSQL comes with the release, when there is one.
elseif (Test-Path (Join-Path $root 'pgsql')) { & (Join-Path $root 'current\\platform.cmd') update-database --root $root }
if ($Elevated) { Read-Host 'Press Enter to close' | Out-Null }
`;

/** Everything from an empty server to a running application. Needs an elevated console. */
export async function setup(
  answers: Answers,
  manifestFile: string,
  publicKeyFile: string,
  report: Report,
  steps: { cluster?: typeof createBundledCluster; certificate?: typeof createCertificate; database?: typeof prepareDatabase; services?: ReturnType<typeof windowsServices>; register?: typeof registerServices; wait?: number } = {},
): Promise<{ address: string; setupCode: string | null }> {
  const layout = paths(answers.root);
  if (await readState(answers.root)) throw new Error('This folder already has an installation; use update');
  let server = { pgBin: answers.pgBin, host: answers.pgHost, port: answers.pgPort, admin: answers.pgAdmin, adminPassword: answers.pgAdminPassword };
  if (answers.bundled) {
    const cluster = await (steps.cluster ?? createBundledCluster)(answers.root, answers.bundled.source, answers.bundled.port, report);
    server = { pgBin: cluster.pgBin, host: cluster.host, port: cluster.port, admin: cluster.admin, adminPassword: cluster.adminPassword };
  }
  const databaseUrl = await (steps.database ?? prepareDatabase)({
    ...server,
    pgBin: server.pgBin, host: server.host, port: server.port, admin: server.admin, adminPassword: server.adminPassword,
    role: answers.role || undefined, database: answers.database || undefined,
  });
  report('Database ready');
  await install(answers.root, manifestFile, publicKeyFile, report);
  const pfx = join(layout.root, 'config', 'server.pfx');
  let passphrase = answers.pfxPassphrase;
  if (answers.pfx) {
    // The services read it from inside the installation, whatever protected folder it came from.
    await copyFile(answers.pfx, pfx);
  } else {
    passphrase = randomBytes(16).toString('hex');
    await (steps.certificate ?? createCertificate)(pfx, passphrase, [...new Set([answers.serverName, hostname()])]);
    report('Self-signed certificate made: browsers will warn until you replace it with the company one');
  }
  await setSettings(layout.env, {
    DATABASE_URL: databaseUrl, PG_BIN: server.pgBin, PORT: answers.port, TLS_PFX_PATH: pfx, TLS_PFX_PASSPHRASE: passphrase,
    ...(answers.updateRepository && answers.updateToken ? { UPDATE_REPOSITORY: answers.updateRepository, UPDATE_TOKEN: answers.updateToken } : {}),
  });
  // What a person double-clicks later to update.
  await writeFile(join(layout.root, 'Update.ps1'), UPDATE_SCRIPT);
  await writeFile(join(layout.root, 'Update.cmd'), UPDATE_COMMAND);
  await (steps.register ?? registerServices)(answers.root);
  report('Windows services registered');
  if (answers.firewall) {
    await run('netsh', ['advfirewall', 'firewall', 'add', 'rule', 'name=Checklist Platform', 'dir=in', 'action=allow', 'protocol=TCP', `localport=${answers.port}`]);
    report(`Firewall open for port ${answers.port}`);
  }
  const services = steps.services ?? windowsServices(answers.root);
  await services.start();
  // The real services also start the one that installs updates; the tests start their own processes.
  if (!steps.services) await startUpdater(answers.root);
  if (!(await waitForHealth(answers.root, steps.wait ?? 90))) {
    throw new Error(`The application did not answer; read the logs in ${join(layout.data, 'logs')}. To start the installation over, run "platform.cmd services --remove --root ${answers.root}", delete ${answers.root} and drop the new database and role in PostgreSQL`);
  }
  const setupCode = (await readFile(join(layout.data, 'setup-code.txt'), 'utf8').catch(() => null))?.trim() ?? null;
  const address = `https://${answers.serverName}${answers.port === '443' ? '' : `:${answers.port}`}`;
  return { address, setupCode };
}
