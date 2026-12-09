# 0009: Communications, first delivery: IT service notifications

2026-12-09. The owner approved the review of V7's IT Service Notifications (F1-F18 plus a test email
and scheduled send) as recommended. Create User Hybrid is the second delivery of this phase.

## What changed from V7

- One module route instead of 1,700 lines of overlapping handlers; the duplicate routes and token
  endpoints (F17, F18) are gone. The module's own SMTP is gone (F16): the platform mail is used.
- The server numbers notices; the person can still type a change number. Idempotent send.
- Templates are validated on save and snapshotted per notice. Text is escaped exactly once, which
  removes V7's double escaping and stripped `{{...}}`.
- Real dates with the company time zone, in the form and in the email (F2). Scheduled send.
- Emails are queued rows with visible state, per-address rejections, threading headers and a
  never-repeat rule for ambiguous sends. A test email goes to the sender only.
- Public page: revocable and renewable link, one route, readable on a phone, no recipients or
  internal notes. Links already sent keep working after import.
- "Delete selected" became archive with a reason; "Delete all" became retention (F11, F12).

## Deferred

- A block-based visual editor (F13): the editor is HTML with protected variable chips and a preview.
- Reminders before a maintenance window (F2).

## Operations

Before using live notices set the public address under Settings; without it outage and maintenance
notices are refused, as V7 refused live-status emails.
