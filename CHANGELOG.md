# Changelog

What changed in each release, written for the people who install it. The section of the version being published is the text
shown before updating.

## 8.0.0-rc.8

- TRIAL ONLY, DO NOT KEEP: this version does not start on purpose. Installing it should end with the application back on the previous version and the card saying it did not start. If it ever stays running, something is wrong.

## 8.0.0-rc.7

- The Updates card has a **Check now** button, and a new release shows up within 5 minutes without restarting the service (it used to take 6 hours).
- If GitHub cannot be reached or refuses the token, the card now says so instead of claiming this is the latest version.

## 8.0.0-rc.6

- Version used to try the update button: no functional change.

## 8.0.0-rc.5

- Fixed: the self-signed certificate could not be made on some machines ("Cannot find drive. A drive with the name 'Cert' does not exist"). It is now made with .NET directly and no longer touches the machine's certificate store.
- A setup that stopped after unpacking (the application never started) can now be started over: it offers to delete what it left, including its PostgreSQL service.
- The installer and update scripts use only Windows PowerShell's own modules, whatever console started them.

## 8.0.0-rc.4

- Fixed: the installer failed to unpack the release in Windows PowerShell 5.1 ("Cannot find an overload for ExtractToDirectory").

## 8.0.0-rc.3

- The installer now shows every question (they were being erased on screen), asks for the install folder, and checks the update token against GitHub as soon as it is typed.
- A setup that stopped halfway offers to clean up its PostgreSQL files instead of refusing to start again.
- Fixed: the bundled PostgreSQL could not be set up when the installer was started from another user's folder ("The current directory is invalid").

## 8.0.0-rc.2

- Administrators can update from the application: System status shows what the new version brings and an *Update now* button. A new service, `platform-updater`, installs it.

## 8.0.0-rc.1

First release candidate of Checklist V8.

- Knowledge Base, Printer PIN, Network status, Daily checklist, Closet inspections, IT service notifications, User provisioning
  and Inventory with vulnerabilities, on one platform.
- One guided installation (`Install.cmd`) that also installs PostgreSQL.
- Updates from a private GitHub release: `Update.cmd` on the server.
- Importers from V7 for seven modules; Inventory has none yet.
