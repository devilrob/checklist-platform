# Install, update, roll back, back up

Windows server. A release built with `--pgsql` carries its own PostgreSQL, so nothing has to be installed on the server first (no Node.js, no package install, no database server). Without it, an existing PostgreSQL is needed.

## Once: the signing key

Run this yourself, on a machine you trust, with a folder outside the repository:

```
node tools/release/keygen.mjs C:\keys\platform
```

`release.key` signs releases: keep it off the servers and out of the repository. `release.pub`
goes to each server at installation.

## Build a release

```
pnpm release --key C:\keys\platform\release.key --winsw <path to WinSW-x64.exe 2.14.2> --pgsql <PostgreSQL folder with bin, lib, share>
```

`--pgsql` is the unpacked PostgreSQL binaries (the EDB zip). It adds about 150 MB and makes the installation one step.

It writes `release\platform-<version>.zip`, its signed manifest, `latest.json`, `release.pub` and the two
installer files: that folder is what you copy to a server.

## First installation (the easy way)

Copy the whole release
folder (the zip, `latest.json`, `release.pub`, `Install.cmd`, `Install.ps1`) to the server and
double-click `Install.cmd`. It asks for administrator rights and then asks:

| Question | Notes |
|---|---|
| Install the PostgreSQL included in this release? | Yes (default): it is copied to `C:\Platform\pgsql`, its data goes to `C:\Platform\pgdata`, it listens on this machine only (port 5433), runs as the Windows service `PlatformDatabase` that starts before the application, and its administrator password is generated and saved in `config\postgres-admin.txt` (administrators only). The questions below about PostgreSQL are then skipped |
| PostgreSQL bin folder (existing server) | Found by itself under `Program Files\PostgreSQL` |
| PostgreSQL host, port, administrator and its password (existing server) | The password is typed hidden and never saved. The installer creates a role and a database named `platform` with a generated password; a database that already holds tables is never touched |
| Server name people will type | Used for the address shown at the end and the certificate |
| Port | 443 |
| Company certificate (.pfx) and its passphrase | Leave empty to make a self-signed one; browsers will warn until you put the company certificate in `C:\Platform\config\.env` |
| Open the firewall for the port? | Only if you answer yes |

It then installs, writes `config\.env`, registers and starts the two Windows services, waits until the
application answers, and prints the address and the first sign-in code. If something fails it says
what. A failure before the application starts leaves a partial installation: remove the services
(`platform.cmd services --remove`, which also removes the included PostgreSQL service), delete the folder (or, with an
existing PostgreSQL, drop the new database and role) before running it again;
an installation that finished is changed only with `update`.

Back up `config\.env` apart from the database: without `APP_MASTER_KEY` the stored secrets cannot be read.

Everything can also be given as flags (`platform.cmd setup --root C:\Platform --manifest ... --key ...
--pg-bin ... --pg-host ... --pg-port ... --pg-admin ... --server-name ... --port ... --pfx ... --firewall`);
the passwords go in the environment variables `PGADMINPASSWORD` and `PFXPASSPHRASE`.

## First installation (by hand)

Same result, step by step:

1. Create an empty database and a role that owns it.
2. Copy the zip, its manifest and `release.pub` to the server. Extract the zip to a temporary folder.
3. From that folder:
   `platform.cmd install --root C:\Platform --manifest <manifest.json> --key <release.pub>`
4. Edit `C:\Platform\config\.env`: `DATABASE_URL`, `PG_BIN`, `TLS_PFX_PATH`, `TLS_PFX_PASSPHRASE`,
   `PORT`. The certificate file must be readable by `LOCAL SERVICE`.
5. `C:\Platform\current\platform.cmd services --root C:\Platform`
6. `C:\Platform\current\platform.cmd start --root C:\Platform`
7. Open the site and use the code in `C:\Platform\data\setup-code.txt`.

Back up `config\.env` apart from the database: without `APP_MASTER_KEY` the stored secrets cannot be
read.

## Publishing a release (development)

1. Merge the changes into `main`. Raise `version` in `package.json` and add a `## <version>` section to `CHANGELOG.md`:
   what changed, in words an administrator understands. A migration must always keep the previous version working, so that
   an automatic return to it is possible.
2. `pnpm publish-release --key C:\keys\platform\release.key --winsw <WinSW-x64.exe> --pgsql <PostgreSQL folder>`
   builds the signed release and shows what would be published. Leave `--pgsql` out for a lighter release that only updates
   the application. A version with a hyphen (`8.1.0-rc.1`) is published as a pre-release.
3. Run it again with `--yes` to publish the GitHub release. Servers on the `stable` channel see full releases; servers on
   `next` also see pre-releases. Try a pre-release on a test server first.

The signing key never leaves your machine: GitHub only stores the already signed files.

## Updating a server

Create once a fine-grained GitHub token with read-only access to the repository's contents, and give it to the installer
(or put `UPDATE_REPOSITORY`, `UPDATE_TOKEN` and `UPDATE_CHANNEL` in `config\.env`).

- **From the application:** an administrator opens *System status*, reads what the new version brings and presses *Update now*. The application only asks; a separate service, `platform-updater` (it runs as the system account because it stops and starts the others), finds the release, checks the signature and carries out the update. The page follows the steps and comes back by itself when the application restarts. The request holds only who asked: it names no version, file or address. One update at a time; a request older than ten minutes is ignored. The updater's progress is in `data\updates\status.json` and the request is recorded in the audit log.
- If that service is not running (or the update source is not set up) the page says so; use the next option.
- Double-click `C:\Platform\Update.cmd`: it finds the newest release, downloads it, checks the signature, backs up, switches
  and checks that the application answers, undoing everything if it does not. Then it applies a newer minor version of the
  included PostgreSQL if the release carries one.
- `platform.cmd check-update --root C:\Platform` only says whether there is something newer (and its notes).
- `platform.cmd update-database --root C:\Platform` applies the PostgreSQL step by itself. Moving to a new major
  version of PostgreSQL is not covered: it needs a migration.

## Day to day (elevated console)

| Command | What it does |
|---|---|
| `platform.cmd status --root C:\Platform` | Version and whether it answers |
| `platform.cmd update --root C:\Platform --manifest <file>` | Verifies, backs up, switches, checks. Undoes itself, database included, if the new version does not answer |
| `platform.cmd rollback --root C:\Platform --yes` | Previous version with the database from before the update. Later data is saved to a backup, not kept in the app |
| `platform.cmd backup --root C:\Platform` | A backup now |
| `platform.cmd restore --root C:\Platform --file <dump> --yes` | Replaces the database; all or nothing |

The included PostgreSQL is part of the backup routine like any other, but it is not updated by `update`: a new PostgreSQL version means a new installation and a restore (not automated yet).

Backups are in `data\backups`: one each night (14 kept) and one before every update, rollback and
restore. They are not encrypted and are on the same machine: copy them elsewhere.

Set `UPDATE_SOURCE` to a folder holding `latest.json` to have the app announce new versions.

## Bringing data from V7 (elevated console)

Finish the first setup before. In V7, create a backup (Admin > Backup & Recovery) and extract the zip
(it is in `data\backups` on the V7 server) into a folder. It is a consistent copy taken while V7 runs,
and `--from` is that folder. It holds PINs in plain text and the rest of V7's data: keep it where only
administrators read, and delete it afterwards.

```
platform.cmd import knowledge-base --root C:\Platform --from <copy folder>
platform.cmd import printer-pins --root C:\Platform --from <copy folder>
platform.cmd import network-watch --root C:\Platform --from <copy folder>
platform.cmd import checklist --root C:\Platform --from <copy folder>
platform.cmd import provisioning --root C:\Platform --from <copy folder>
```

Each is a trial run that writes nothing and prints the counts; add `--apply` to import. No email is
sent. For Network status only the device rules and the LibreNMS address come across: type the token
in its settings, and check the name patterns with the preview. For IT notifications the mail server
settings are not imported (set them under Mail); the public links already sent keep working once the
public address under the module Settings points to this server. For user provisioning only the history of
accounts created comes across, as read-only records: cloud groups still waiting in V7 and saved rules are
counted in the trial run and not imported, and nothing is ever created or changed in a directory by an import.

To move a module: trial run and compare the counts, switch the module off in V7, copy again, import
with `--apply`, check, and start using it here. Running it again follows V7 (new, changed and deleted
records) except for records already changed here.
