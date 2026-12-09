# 0008: Daily operations, third delivery: closet inspections

2026-12-09. The owner approved the review of V7's Inspect IDF as recommended (I1-I20). The three
open questions got no answer, so these defaults were chosen and are reported back:

- Rotation: one criterion, the closet that has waited longest since its last inspection.
- Compliance: a daily target (`perDay`, capped by the closets eligible that day) plus days since each
  closet's last inspection.
- Reports: filters kept in the address and a CSV download. No saved presets and no XLSX.

## What changed from V7

- Closets and option sets are company data. V7 seeded company-specific option sets; V8 seeds nothing
  and the importer brings the company's own. Fields can follow a reading with value ranges, replacing
  V7's hard-coded label mapping.
- Required fields, valid values and the inspector are enforced by the server (V7 only checked in the
  browser).
- Readings are captured by the server when the inspection is sent. Stale or missing readings are
  "unknown": the person must choose, and a choice against the reading is recorded.
- One upload path for photos (content check, quota, limit per inspection); drafts saved per person.
- Sending is idempotent; a repeat inspection of the same closet on the same day asks for confirmation.
- PDF, ZIP and email run in the background with a visible status; resending is explicit.
- History has filters and CSV export; a compliance calendar and closet table replace V7's three
  contradicting rotation and coverage screens. A notice is sent when a day's inspection was not made.
- "Purge" is replaced by a retention period. The temperature unit setting is now used. V7's dead
  dashboard code and loose scripts are not carried over.

## Choices

- PDFs are built with pdfkit and are in English, like V7's reports. A photo that cannot be drawn
  stays in the ZIP and the report is drawn without it.
- The ZIP is left out of the email above 15 MB (it stays downloadable).
- Temperatures are stored in °F and shown in the company's unit.
- Known limit: eligibility of past days uses the closets' current allowed days.
- Deferred: charts beyond the calendar and statistics, turning a finding into a task.
