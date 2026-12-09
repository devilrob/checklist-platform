# Daily checklist

Checklists people fill in, with a report sent by email and a history to prove it was done.

- Permissions: `checklist.read` (everyone), `checklist.run` (admin, operator), `checklist.manage` (admin).
- The server decides what a send means: rows come from the template version, never from the browser.
  The signer is the session user; the email subject comes from settings.
- A send is idempotent: the browser picks the submission id, the server keeps a hash of the request.
  Same id and same content = the first result; same id and other content = `submission_id_used`.
- The record is saved first. PDF, ZIP and email run in the background (`job.ts`), each with a visible
  status. An email that may have left (`sending`) is never repeated on its own.
- Rows with a source (`network`, `power`) get their evidence from `EvidenceSource`s injected by the
  API app; this module never imports another module. A source that cannot answer is `unverified`
  and the person must write a note.
- Days and due times follow the company time zone. A template without days has no schedule.
- `tasks.ts`: catch-up of waiting reports and emails, "not sent" notice (once a day per template),
  retention (default 24 months).
- `import.ts` brings V7's form and history; V7's inspection entries are left for the inspection module.
