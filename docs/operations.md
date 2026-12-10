# Install, update, roll back, back up

Windows server with PostgreSQL installed. No Node.js or package install is needed on it.

## Once: the signing key

Run this yourself, on a machine you trust, with a folder outside the repository:

```
node tools/release/keygen.mjs C:\keys\platform
```

`release.key` signs releases: keep it off the servers and out of the repository. `release.pub`
goes to each server at installation.

## Build a release

```
pnpm release --key C:\keys\platform\release.key --winsw <path to WinSW-x64.exe 2.14.2>
```

It writes `release\platform-<version>.zip`, its signed manifest and `latest.json`.

## First installation (elevated console)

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

## Day to day (elevated console)

| Command | What it does |
|---|---|
| `platform.cmd status --root C:\Platform` | Version and whether it answers |
| `platform.cmd update --root C:\Platform --manifest <file>` | Verifies, backs up, switches, checks. Undoes itself, database included, if the new version does not answer |
| `platform.cmd rollback --root C:\Platform --yes` | Previous version with the database from before the update. Later data is saved to a backup, not kept in the app |
| `platform.cmd backup --root C:\Platform` | A backup now |
| `platform.cmd restore --root C:\Platform --file <dump> --yes` | Replaces the database; all or nothing |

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
