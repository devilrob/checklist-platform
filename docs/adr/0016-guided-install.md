# 0016: One guided installation

2026-12-11.

- A release folder holds the signed zip, `latest.json`, `release.pub`, `Install.cmd` and `Install.ps1`. Double-clicking
  `Install.cmd` asks for administrator rights, unpacks the zip to a temporary folder and runs `platform.cmd setup`.
- `setup` asks only what it cannot find out: the PostgreSQL administrator, the server name, the port and the
  certificate. It creates the application's own role and database with a generated password; the administrator
  password is read hidden and never written. A database that already holds tables is never touched, and a folder
  that already has an installation is refused (use update).
- No certificate given: a self-signed one is made for the server name, and the installer says browsers will warn
  until the company's is put in `config\.env`.
- The firewall is opened only on an explicit yes.
- It ends by waiting until the application answers and printing the address and the first sign-in code. If it does not
  answer, the message points to the logs; nothing is rolled back: starting over means removing the services, the folder and the new database and role, and the message says so.
- The manual steps stay documented (`docs/operations.md`) and the flags make the same setup scriptable.
- A release built with `--pgsql` carries PostgreSQL. Setup then offers to install it (default yes): copied to `<root>\pgsql`, data in
  `<root>\pgdata`, 127.0.0.1 only, Windows service `PlatformDatabase` (the application services depend on it), generated
  administrator password kept in `config\postgres-admin.txt` for administrators only. It is outside `releases\`, so switching
  application versions never changes the database server. Updating PostgreSQL itself is not automated.
- Not done: updating the included PostgreSQL, uninstaller, a graphical installer, installing over an existing V8 folder (use update).
