# 0007: Daily operations, second delivery: the daily checklist

2026-12-08. The owner approved the review of V7's Checklist as recommended (F1-F17).

## What changed from V7

- Answers are OK / failed / not applicable with a note. A failed row needs a note; a required row
  must be answered; an empty checklist is refused. The server checks all of it.
- Templates have versions. Changing the rows makes a new version; sent checklists keep theirs.
- A draft is saved on its own, per person, with its evidence files.
- One upload path (with extension and content check and a per-person quota). The JSON editor, direct
  upload, "delete all history", the old Ping Manager and browser-chosen signer and subject are gone.
  History is trimmed by a retention period instead.
- Records are saved first; the PDF, ZIP and email follow in the background and show their status.
  Resending is explicit. Sending the same checklist twice never makes two records.
- History has filters and search; a compliance calendar shows each due day as sent, not sent or not
  yet; a notice goes to the recipients when a due checklist was not sent.
- Readings from LibreNMS are captured when the checklist is sent and kept with it. If they cannot be
  read, the record says "not verified" and a note is required.

## Choices

- PDFs are built with pdfkit (no browser engine) and are in English, like V7's reports.
- The ZIP is left out of the email above 15 MB (it stays downloadable).
- Dates and due times use the company time zone.
- The imported V7 form has no schedule; the owner sets days and time.
- Deferred: turning a failure into a task, alerts for a device down or a high temperature.
