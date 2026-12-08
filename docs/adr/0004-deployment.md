# 0004 Deployment

Accepted 2026-12.

A release is one signed ZIP with the built application, its dependencies, Node.js and WinSW. Servers
never install packages. The application serves HTTPS itself with the company's certificate and runs
as two Windows services under LOCAL SERVICE. Updates are installed with a command on the server, not
from the web, so the application can never replace its own code; the screen only announces them.
Updating backs up first and undoes itself, database included, if the new version does not answer.
PostgreSQL is installed natively and backed up with pg_dump.
