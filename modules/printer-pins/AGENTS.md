# Printer PINs

People with a PIN and a username for HP printers. Administrators only (`printers.manage`).

- The PIN is in the secret store, never in a list, a log or the audit. Showing or copying one is an
  audited POST.
- Username, domain and PIN are what the printers know: an edit never changes the username.
- `export.ts` writes the file HP imports. Its columns and names must not change.
- Emails go through the queue (`job.ts`), at most one on its way per person, only the published
  template, never retried. Inactive people get no email and are not exported.
- `import.ts` reads V7's database and never sends email.
- `loaded_at` and `told_at` say whether the printers and the person have what is current; Now, the lists and Home read only them.
  A new PIN empties both; a change of what is in the file (name, address, domain) empties `loaded_at`. Making the file fills it only
  for people who did not change meanwhile.
- `GET now` and the lists only read: a send that never finished is shown as interrupted, and closed when the next one is queued.
- A template is drawn in the browser by `render` with somebody invented; no PIN is read for it.
