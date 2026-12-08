# 0005 Knowledge Base and Printer PINs

Accepted 2026-12.

- **Files in the database.** Knowledge Base attachments are stored in PostgreSQL, so one backup and one
  restore cover articles and files together. Revisit if their size makes nightly backups too large.
- **PINs in the secret store.** Each PIN is a company secret bound to its record; the table keeps only a
  keyed hash for uniqueness. They cannot be searched.
- **Module work** (daily tasks, queued jobs, V7 imports) is declared by the module and listed in one file
  of the worker or the API. Queued jobs are never retried, so an email is not sent twice.
- **Import** is a command on the server that reads a copy of the V7 folder, runs without writing unless
  asked, and never overwrites a record changed in this platform.
- **Editor** is Markdown with a toolbar, preview and pasted images, not a what-you-see editor, so V7 text
  is never rewritten by opening it. PDF is the browser's print.
- **Later**, with the parts they need: directory search and sync for PIN users and PIN self-service
  (directory, phase 5); links from articles to equipment, inspections and checklists (phases 4 and 6);
  platform-wide search (phase 7).
