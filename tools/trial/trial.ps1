#Requires -RunAsAdministrator
<#
  A throwaway installation on this machine, with real Windows services, to try Phase 2.
  trial.ps1 -PgBin <folder> -Release <folder with the zip, manifest and release.pub>
  trial.ps1 -Remove
  Everything lives in C:\PlatformTrial and two database/app services; -Remove deletes it all.
#>
param(
  [string] $PgBin,
  [string] $Release,
  [string] $Root = 'C:\PlatformTrial',
  [switch] $Remove
)
$ErrorActionPreference = 'Stop'
$env:PSModulePath = "$env:ProgramFiles\WindowsPowerShell\Modules;$env:SystemRoot\system32\WindowsPowerShell\v1.0\Modules"
$PSNativeCommandUseErrorActionPreference = $true

$server = Join-Path $Root 'server'
$database = Join-Path $Root 'database'
$databaseService = 'PlatformTrialDatabase'
$databasePort = 54331
$appPort = 8443
$cli = Join-Path $server 'current\platform.cmd'
# A copy inside the trial folder: service accounts cannot read inside a user profile.
$tools = Join-Path $Root 'pgsql'

if ($Remove) {
  if (Test-Path $cli) {
    try { & $cli stop --root $server } catch { Write-Warning $_ }
    try { & $cli services --root $server --remove } catch { Write-Warning $_ }
  }
  if (Get-Service $databaseService -ErrorAction SilentlyContinue) {
    Stop-Service $databaseService
    & "$tools\bin\pg_ctl.exe" unregister -N $databaseService
  }
  if (Test-Path $Root) { Remove-Item -Recurse -Force $Root }
  Write-Host 'Trial removed.'
  return
}

if (-not $Release -or -not $PgBin) { throw 'Give -PgBin and -Release (the folder with the zip, its manifest and release.pub).' }
if (Test-Path $Root) { throw "$Root already exists. Run with -Remove first." }
$manifest = Get-ChildItem $Release -Filter 'platform-*.json' | Sort-Object LastWriteTime | Select-Object -Last 1
if (-not $manifest) { throw "No release manifest in $Release." }
New-Item -ItemType Directory -Force $Root | Out-Null
# PostgreSQL drops administrator rights when it runs, so the current account needs its own permission.
& icacls $Root /grant "$([Security.Principal.WindowsIdentity]::GetCurrent().Name):(OI)(CI)F" '*S-1-5-19:(OI)(CI)RX' '*S-1-5-20:(OI)(CI)RX' /Q | Out-Null
Copy-Item (Split-Path $PgBin -Parent) $tools -Recurse
$PgBin = Join-Path $tools 'bin'

# Database: its own cluster, listening on this machine only.
$secret = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
$passwordFile = Join-Path $Root 'pw.txt'
Set-Content -Path $passwordFile -Value $secret -NoNewline
& "$PgBin\initdb.exe" -D $database -U platform --pwfile=$passwordFile --auth=scram-sha-256 --encoding=UTF8 --locale=C | Out-Null
Remove-Item $passwordFile
Add-Content (Join-Path $database 'postgresql.conf') "listen_addresses = '127.0.0.1'`nport = $databasePort"
& icacls $database /grant '*S-1-5-20:(OI)(CI)F' /T /Q | Out-Null
& "$PgBin\pg_ctl.exe" register -N $databaseService -D $database -U 'NT AUTHORITY\NetworkService'
Start-Service $databaseService
$env:PGPASSWORD = $secret
& "$PgBin\createdb.exe" -h 127.0.0.1 -p $databasePort -U platform platform
Remove-Item Env:PGPASSWORD

# Application.
$unpacked = Join-Path $Root 'unpacked'
$zip = Join-Path $Release ((Get-Content $manifest.FullName -Raw | ConvertFrom-Json).file)
Add-Type -AssemblyName System.IO.Compression.FileSystem
# .NET resolves relative paths against the process folder, not PowerShell's current location.
$fullZip = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($zip)
$fullUnpacked = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($unpacked)
[IO.Compression.ZipFile]::ExtractToDirectory($fullZip, $fullUnpacked)
& "$unpacked\platform.cmd" install --root $server --manifest $manifest.FullName --key (Join-Path $Release 'release.pub')
Remove-Item -Recurse -Force $unpacked

# A certificate for localhost, valid 30 days, only for this trial.
$passphrase = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(16))
$certificate = New-SelfSignedCertificate -DnsName 'localhost' -CertStoreLocation Cert:\LocalMachine\My -NotAfter (Get-Date).AddDays(30)
$pfx = Join-Path $server 'config\server.pfx'
Export-PfxCertificate -Cert $certificate -FilePath $pfx -Password (ConvertTo-SecureString $passphrase -AsPlainText -Force) | Out-Null
Remove-Item "Cert:\LocalMachine\My\$($certificate.Thumbprint)"

# Later lines win over the template written by install.
Add-Content (Join-Path $server 'config\.env') @"
HOST=127.0.0.1
PORT=$appPort
DATABASE_URL=postgres://platform:$secret@127.0.0.1:$databasePort/platform
PG_BIN=$PgBin
TLS_PFX_PATH=$pfx
TLS_PFX_PASSPHRASE=$passphrase
"@

& $cli services --root $server
& icacls $pfx /grant '*S-1-5-19:R' /Q | Out-Null
& $cli start --root $server
Start-Sleep -Seconds 15
& $cli status --root $server
Write-Host "Open https://localhost:$appPort (the browser will warn about the trial certificate)."
Write-Host "Setup code: $server\data\setup-code.txt"
