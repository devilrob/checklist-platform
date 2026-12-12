<#
  Installs Checklist Platform on this server. Keep this file next to the release zip,
  its manifest (latest.json or platform-<version>.json) and release.pub. Needs PostgreSQL already installed.
  Install.cmd, or:  .\Install.ps1 [-Root C:\Platform]  (without -Root it asks)
#>
param([string] $Root = '', [switch] $Elevated)
$ErrorActionPreference = 'Stop'
# Only Windows PowerShell's own modules, whatever console this was started from (a PowerShell 7 console passes its own).
$env:PSModulePath = "$env:ProgramFiles\WindowsPowerShell\Modules;$env:SystemRoot\system32\WindowsPowerShell\v1.0\Modules"
$identity = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $identity.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Start-Process powershell -Verb RunAs -Wait -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", '-Root', "`"$Root`"", '-Elevated'
  return
}
# PostgreSQL's tools run without administrator rights and cannot always enter the folder this was started from.
Set-Location $env:SystemRoot
$here = Split-Path -Parent $PSCommandPath
# A downloaded GitHub release carries only the versioned manifest; a built folder also has latest.json.
$manifest = Join-Path $here 'latest.json'
if (-not (Test-Path $manifest)) { $found = Get-ChildItem $here -Filter 'platform-*.json' | Sort-Object LastWriteTime | Select-Object -Last 1; if ($found) { $manifest = $found.FullName } }
$key = Join-Path $here 'release.pub'
foreach ($file in $manifest, $key) { if (-not (Test-Path $file)) { throw "Missing $file. Copy the whole release folder." } }
$zip = Join-Path $here ((Get-Content $manifest -Raw | ConvertFrom-Json).file)
if (-not (Test-Path $zip)) { throw "Missing $zip. Copy the whole release folder." }
$temporary = Join-Path ([IO.Path]::GetTempPath()) ('platform-setup-' + [Guid]::NewGuid().ToString('N'))
try {
  # Not Expand-Archive: in Windows PowerShell 5.1 it can fail ("Cannot find an overload for ExtractToDirectory") and is very slow on a large zip.
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [IO.Compression.ZipFile]::ExtractToDirectory($zip, $temporary)
  $rootArgs = if ($Root) { @('--root', $Root) } else { @() }
  & (Join-Path $temporary 'platform.cmd') setup @rootArgs --manifest $manifest --key $key
  if ($LASTEXITCODE -ne 0) { throw "Setup stopped (code $LASTEXITCODE). Read the message above." }
} finally {
  Remove-Item -Recurse -Force $temporary -ErrorAction SilentlyContinue
  # The elevated window is a new one: keep it open so the address, the code or the error can be read.
  if ($Elevated) { Read-Host 'Press Enter to close' | Out-Null }
}
