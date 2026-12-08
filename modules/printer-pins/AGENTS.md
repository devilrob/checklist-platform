# Printer PINs

People with a PIN and a username for HP printers. Administrators only (`printers.manage`).

- The PIN is in the secret store, never in a list, a log or the audit. Showing or copying one is an
  audited POST.
- Username, domain and PIN are what the printers know: an edit never changes the username.
- `export.ts` writes the file HP imports. Its columns and names must not change.
- Emails go through the queue (`job.ts`), at most one on its way per person, only the published
  template, never retried. Inactive people get no email and are not exported.
- `import.ts` reads V7's database and never sends email.
