# 0014: Excel export, finding records and analysis

2026-12-11. Third part of the inventory phase.

## Decisions

- One Excel file (`GET /api/inventory/export.xlsx`) with Summary, Devices, Findings and Coverage, as of now. A cell that starts like a
  formula (`= + - @`) is stored as text with a leading apostrophe, because the values come from other systems. Dates are UTC text.
  Reading needs `inventory.vulns.read`; the export is audited but changes nothing.
- Finding records (remediation, accepted risk) are plain DOCX files built from recorded facts only: scanner data, what people entered,
  who approved and when. They never claim a signature, a confirmation the scanner has not given, or controls nobody wrote (V7 C2-C4, N1, M25, M26).
  A remediation record needs recorded evidence; a risk record needs an approved acceptance. The same facts give the same version back; a
  change makes version n+1; old versions stay. Files live in the database with their SHA-256.
- Analysis (trend after each scan, age, terms, time to fix) is replayed from findings and events at read time; scanner events count at the
  date of their report. Charts are small accessible SVG (distinct colours and dashes, a table alternative), with no chart library.

## Deferred

- Company DOCX templates with marker replacement (V7 used the company's `.dotx`); today's record has its own plain layout.
- Excel with company styling, charts inside Excel, scheduled reports and e-mail delivery.
- Coverage over time and per-scope breakdowns; trend limited to the last 26 scan days.
- Greenbone connector, assignment policies, notifications (see ADR 0013).
