# IT notifications

Notices to staff about outages, planned maintenance, general messages and data-loss alerts, with a
public status page for the first two.

- Permissions: `notifications.read` (admin, operator), `notifications.send` (admin), `notifications.manage` (admin).
- Four kinds (`model.ts` `SPECS` is the one list of fields; the keys are also the template variables).
  Outage and maintenance are "live": status changes, updates and a public link. General and DLP are
  single messages: only internal notes.
- Templates are HTML with `{{variable}}`. Saving validates them: unknown variables and a missing
  content variable are refused (`templateRefusal`). A notice stores a snapshot of the template it was
  sent with; editing a template never rewrites a sent notice.
- Text is escaped once, at render time (`render.ts`). Stored values are plain text; the `html` field
  kind (DLP details) is sanitized on save. Subjects are plain text.
- The number is assigned by the server under an advisory lock (`INC-yyyymmdd-nn`), or typed by the
  person (unique, case-insensitive). A send is idempotent by client id + request hash.
- Times typed in forms are in the company clock and stored as instants; the email shows the company
  clock with its abbreviation.
- Emails are rows (`notifications_emails`) delivered by `job.ts` / `tasks.ts` frequent: claimed
  pending to sending, then sent/failed. `sending` is never retried on its own (it may have left).
  Follow-ups carry `In-Reply-To`/`References`, so the thread stays together. Scheduled sends wait
  for `dueAt`. A test email goes only to the person who asks.
- The public page (`public.ts`, `api/notifications/public/:token`) shows `PUBLIC_FIELDS` and public
  updates only; same 404 for unknown, revoked, archived or switched-off. Rate limited per address,
  `no-store`, `noindex`. The link is revocable and renewable.
- Nothing is deleted by hand: archive with a reason; `tasks.ts` daily removes finished/archived
  notices past the retention period (default 36 months) and old test emails.
- `import.ts` brings V7's templates, notices, updates, email log, default recipients and public
  links (token kept). Escaped V7 text is decoded once. It never sends email and does not bring SMTP settings.
  It is a one-time move: notices already here are left alone, so a second import adds only what is new.
