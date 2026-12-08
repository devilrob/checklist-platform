# 0002 Company configuration lives in the app

Accepted 2026-12.

`.env` holds only what the server needs before it can read the database. Everything a company sets
is stored per `org_id` and edited in the interface. Secrets are encrypted with `APP_MASTER_KEY`,
shown only as "configured". Mail has one main SMTP profile; a module may override it only if it
needs to. Provider writes are off by default and need a server-side switch as well.
