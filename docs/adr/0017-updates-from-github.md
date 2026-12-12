# 0017: Updates from a private GitHub release

2026-12-12.

- Releases are published as GitHub releases of the private repository: the signed zip, `platform-<version>.json`, `release.pub`,
  `Install.cmd` and `Install.ps1`. The notes are the section of `CHANGELOG.md` for that version.
- A server reads `UPDATE_REPOSITORY` (`owner/name`), `UPDATE_TOKEN` (a fine-grained token with read access to the repository's
  contents only) and `UPDATE_CHANNEL` (`stable` follows full releases, `next` also pre-releases) from `config\.env`. The
  installer offers the repository the release was built from and asks for the token, which is typed hidden.
- The token only finds and downloads files. Trust stays where it was: `update` verifies the signature against the public key
  fixed at installation and the checksum of the archive before it unpacks anything, so a changed or foreign release is refused
  even if GitHub or the token were compromised.
- `Update.cmd` (written to the installation folder) asks for administrator rights, runs `update --github`, and then
  `update-database` when the included PostgreSQL has a newer minor version in the installed release. `check-update` only looks.
- The application announces a new version on its status page; it asks GitHub at most every six hours and tries again after ten
  minutes if it failed. It never installs anything: installation stays a command on the server (ADR 0004).
- PostgreSQL: a newer minor version of the same major version replaces the programs after a backup and is undone if the
  application does not answer. A different major version is refused: it needs a migration.
- `pnpm publish-release` builds the signed release and, only with `--yes`, publishes it. It refuses a dirty tree, a branch other
  than `main`, a branch not pushed, an existing tag and a version without a changelog section.
- Not done: the button in the application and the separate updater service, the migration to a new PostgreSQL major version,
  rotating the signing key.

## Update from the application (button)

The API must never replace itself: it would stop in the middle of its own update. So a third service, `platform-updater`, does the work. The application writes `data\updates\request.json` (id, who asked, when; never a version or path) and the updater, which looks every few seconds and reports in through `updater.json`, claims it (deletes it first, so a crash never repeats an update), runs the same signed GitHub update as `Update.cmd` and writes progress to `status.json`. Files rather than a socket or database table: the updater works when the database is stopped, and the web user cannot make it run anything but the update it is configured for. Endpoints `GET /api/system/updates` and `POST /api/system/updates/install` need `settings.manage`; the second is audited. After an update the updater exits with code 3 so the service manager starts it again from the new files.
