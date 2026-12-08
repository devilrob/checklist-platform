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
