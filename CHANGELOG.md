# Changelog

What changed in each release, written for the people who install it. The section of the version being published is the text
shown before updating.

## 8.0.0-rc.13

Inventory can read Active Directory by itself. It is **off** until you switch it on.

- Under *Inventory settings*, "Read Active Directory automatically": the enabled computers are read every day at 6:00 and when you press "Read now". It only reads.
- Server, search base and account are optional; leaving them empty uses the account the service runs as. The server needs the ActiveDirectory PowerShell module.
- If a read fails or finds nothing, the earlier data stays in use and the reason is shown. Uploading a file still works.

The other systems are still uploaded as files.

## 8.0.0-rc.12

Inventory: notes about what a device is missing, and approved exceptions.

- A new *Notes* page under Inventory. A note belongs to a device and its set of gaps; several devices can be written at once, and earlier versions are kept.
- Operators write notes. Only an administrator turns one into an approved exception.
- Notes and approved exceptions appear in the Excel report.
- **The Excel report cannot be downloaded while a required note is missing**, as version 7 does by default. To turn this off, or to choose which gaps need a note, see *Inventory settings* under "Notes and exceptions".

Not there yet: notes kept in version 7 are not brought over, and nothing is fetched automatically from the systems.

## 8.0.0-rc.11

Inventory joins, classifies and reports devices more like version 7.

- Names that differ only in spaces are the same device; Linux, ESXi and appliances are expected in Active Directory only as appliances; Intune is expected only of Windows 10 and 11, and only once an Intune export is loaded.
- A Sophos record with a look-alike name is suggested, never joined.
- A Location Logic report with both kinds is split: computers are devices, network equipment has its own list.
- The Excel report follows version 7: devices, network equipment, summary and action lists. It can also be downloaded from the inventory page. *Inventory settings* can leave the action lists out or add a Debug sheet.

Not there yet: notes per device and approved exceptions. Compare the report with version 7 using the same files before relying on it.

## 8.0.0-rc.10

User provisioning now does what version 7 did. It starts in **simulation**: nothing is changed until you switch it on under *User provisioning > Settings*.

- Copying a person brings their folder (OU), description and mail domains. Groups that people in the same role already have are suggested, and the screen says why.
- Microsoft 365 groups, distribution lists and shared mailboxes can be read and, with their switches on, given to the new account.
- Privileged groups can be given after a confirmation with your password. Changes in Active Directory use your own AD administrator account, asked for when needed.
- Membership review shows more about a person before you change anything.
- New *Activity* and *Health* screens for administrators; *Health* can try the connections.
- Changes to memberships have their own switches (Active Directory and Microsoft 365), off by default.

Not tried against a real Active Directory, Microsoft 365 or Exchange. Try it first with a test account.

## 8.0.0-rc.9

- Same as 8.0.0-rc.7 (Check now button, 5-minute release check, visible check failures). Version 8.0.0-rc.8 was a trial that does not start on purpose: skip it.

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
