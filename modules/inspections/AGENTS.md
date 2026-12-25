# Closet inspections

Closets (IDF/MDF rooms) inspected on a rotation, with fields the company defines, photos, a report
sent by email and a compliance view.

- Permissions: `inspections.read` (everyone), `inspections.run` (admin, operator), `inspections.manage` (admin).
- Closets and fields are company data, never seeded. A field has values (label, color, optional range);
  a field tied to a reading (`temperature`, `humidity`, `charge`) is matched to what LibreNMS measured.
- Readings come from `EnvironmentSource`s injected by the API app (token `ENVIRONMENT`); this module
  never imports another module. Only current readings count. No reading means "unknown" and the
  person chooses; a choice that differs from the reading is recorded as `overridden`. Readings are
  stored in °F; the unit setting only changes what is shown.
- Screens (`web/`): `today.tsx` chooses, `run.tsx` fills in, `detail.tsx` is one inspection (page and side panel). The shapes come from
  `packages/ui/src/patterns.tsx`; do not draw your own. How they are arranged and why: `README.md`. A *field* of the code is a
  *point* on the screen, and its *values* are the *answers*.
- `GET today` gives each active closet's state and the caller's own draft; it never shows another person's draft.
- The server decides what a send means: required fields, valid values, photo ownership and the
  inspector (session user) are checked there, never trusted from the browser.
- A send is idempotent: the browser picks the id, the server keeps a hash of the request. Same id and
  content = the first result; same id and other content = `submission_id_used`. A second inspection of
  a closet on the same company day needs `confirmRepeat`.
- Photos have one path: upload first (image content checked, per-person quota), then send with `fileIds`.
  Drafts (per person and closet, with photos) are saved on their own.
- The record is saved first. PDF, ZIP and email run in the background (`job.ts`), each with a visible
  status. An email that may have left (`sending`) is never repeated on its own.
- One rotation (`rotation.ts`): closets allowed on that weekday, longest since last inspection first,
  then fewest inspections, priority, code. Compliance is the daily target (`perDay`, capped by closets
  eligible) plus days since each closet's last inspection.
- Days and due times follow the company time zone. `tasks.ts`: catch-up of waiting reports/emails,
  "not made" notice (once a day), retention (default 24 months), cleanup of unused photos and drafts.
- `import.ts` brings V7's closets, option sets (as fields), finished inspections, photos, PDFs and
  ZIPs. Unfinished and planned V7 entries are left out. It never sends email.
