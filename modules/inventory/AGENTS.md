# Inventory

Joins the exports of the company's systems (Active Directory, Location Logic, ManageEngine, Intune, Sophos,
Microsoft Defender) into one list of devices, and says what each device is missing. Replaces the sources,
consolidation and Live Inventory parts of V7 Inventory Master, plus Greenbone findings, coverage, lifecycle, SLA
and risk acceptance (ADR 0013). Also the Excel export, DOCX finding records and the analysis charts (ADR 0014). Each source can also be read automatically from its
API (and Greenbone reports over GMP, see `connectors/greenbone.ts`: only `authenticate`,
`get_tasks` and `get_reports` are ever sent).

- Permissions: `inventory.notes.write` (admin, operator), `inventory.notes.approve` (admin), `inventory.read` (admin, operator), `inventory.upload` (admin, operator), `inventory.manage` (admin);
  `inventory.vulns.read|upload|work` (admin, operator) and `inventory.vulns.approve` (admin).
- Devices registered here (ADR 0020, plan and state of each part in `README.md`): `register.ts` and `warranty.ts` hold the pure rules, `devices-api.ts` the
  routes (`inventory.devices.write`: admin, operator), `register-store.ts` what follows a device when it is renamed or the register is turned on.
  Setting `inventory.origin`: `systems` (default: everything as below) or `register`. Read the devices only through `loadInventory` and the functions
  on top of it in `store.ts`: they know which of the two is in use. With `register`, Location Logic is left out before `consolidate`, a registered
  device is listed whoever reports it, one out of service is not, and what only the systems know is `unregistered`.
- Every write of a device goes through `RegisterWriter` (`register-writer.ts`): the form, a change of many, an import. A new way in extends it and never inserts by itself.
- What a sheet means is decided in `sheet.ts` alone. An empty cell never erases, and a sheet exported here has to come back with nothing to change: a new datum needs its case in `test/sheet.test.ts`.
- States (`states.ts`): never compare with the name of one. Ask `States` what it means (`isOut`, `frees`, `asksDocument`, `offers`); the only id the code may name is `FIRST_STATE`.
- What a device cannot go without is `unwritten` in `known.ts`, for the form, the sheet and the server alike. Times and dependencies are worked out only in `recovery.ts`, never stored.
- Papers of a device (`papers.ts`, `papers-api.ts`): the address of a credential goes only to `inventory.credentials.read`, and neither the history, the audit nor an
  error carries it. Files are always sent as attachments, through their device. `part_of` is written only through `save()`, which frees what a put away device had.
- Data of a device: columns for the usual (`COLUMNS` in `known.ts`), the rest in `values` by name of the datum or id of the company's own. People go by id: never
  a name in the history, the audit or an error. Anything personal passes through `eyes`/`mayShow` in `devices-api.ts` before leaving, changes and lists included.
- Templates (`templates.ts` pure rules, `templates-api.ts`, `web/templates.tsx`; `inventory.templates.manage` and `.approve`: admin): a registered device is judged by its
  template (`judge`), one only the systems know by the matrix. `asset.counted` false: leave it out of reports, notes and coverage rows, never out of the list or of
  the matching of scans. One with open findings keeps its coverage row: what a scan found is never hidden. Location Logic is not a system of a template. A change of one with SOX, before or after, waits in `pending` for someone else (`needsApproval`).
  A new icon goes in `packages/ui/src/icons.tsx`, in `ICONS` with the words that suggest it, and in both languages of `web/template-texts.ts`.
- Every write to a device goes through `locked` and `save` (version, document of the state, history, audit) in one transaction. `inventory_device_events` is
  only inserted, except for the personal data that erasing a person empties. Deleting puts it in the trash (`trash-api.ts`), always with a note. `key` is the name whole only for the one that holds it (`names.ts`): compare names with `nameOfKey`, one in the trash loses it, with its notes, to whoever takes it (`setAside`), and call `settle` after whatever changes who is in service, who is in the trash or what one is called. Whatever reads `devices` uses `live(orgId)` from `schema.ts`; only what must also count the trash (erasing a person,
  states, templates and data in use, retention, names in the history) reads it all. A device is gone for good only by undoing its import, by the retention (`dropOldDevices`) and by joining it with another registration of the same one (`join` in
  `duplicates-api.ts`), which first moves its papers, history and names to the one that stays.
- The same device under two names: `duplicates.ts` finds them (serial number, Tag Ref, almost the name) and a person answers. `inventory_device_names` keeps the answer: `same` makes what is known under
  that name the device's, everywhere, because `currentRecords` renames the records; not `same` is not asked again. Read the records of the systems only through `currentRecords`. A name is written only after `freeNames`.
- A new place where a person or personal data is kept has to be emptied by `erase` in `compliance-api.ts`, and its test looks for the name in every table.
- Technical data (`technical.ts`, `technical-sync.ts`): a system is asked about one computer at a time, so never in a request or for the whole list. From an answer take only the
  data named there: the summary of ManageEngine also carries licence keys.
- An alert (`compliance-store.ts`) is raised again only for something new: raising one that a person closed sends another email.
- An upload (`POST snapshots?source=`) is parsed by `readers.ts` and
  `records.ts` and stored whole as a row of `inventory_snapshots`; the newest of each source is the one in
  use. Reading (`assets`) joins them on the fly in `consolidate.ts`: a GET never writes.
- Files are refused, never guessed: unknown encoding, wrong columns for the source, no rows or no device
  names. Rows without a name, repeated devices and different domains for one name are counted and shown.
- Devices join on the exact normalized name only (upper case, no domain or spaces, accents kept). A name that
  merely looks alike is another device until a person says otherwise: `similar.ts` only finds what to ask.
- Rules ported from V7 (`docs/parity/inventory-functions.md`): Intune is expected only of a confirmed Windows
  client; a Linux or Unix OS, or ESXi and appliance words in OS, type or name, route the AD expectation to the
  appliance row.
- Lookalike Sophos names are compared only for the devices being answered (it is costly). A finding kept under an
  older spelling of a name (a dash where a space was) moves to the current key on the next report.
- `classify.ts` uses type (Location Logic), then OS, then host name patterns from settings. Whole words only.
  Every server lands in a server row of the expectations matrix, never in "unknown" (`isServer` is what the
  coverage part will use).
- Settings (`inventory.settings`): which systems each kind of device must be in (MDR means Sophos or Defender),
  host name patterns, days before a system counts as not seeing a device, retention of old uploads.
- The daily task removes uploads past retention and always keeps the newest of each source.
- Vulnerabilities (`vulnerabilities-api.ts`): `greenbone.ts` reads a finished report XML, `reconcile.ts` applies it to
  `inventory_findings` inside one transaction (absence only counts from a complete host list of the same task), and
  `lifecycle.ts` holds the pure rules (scanner and person transitions, SLA). Findings, events and reports are rows;
  coverage and SLA are computed on read. This module imports its own files only: it needs the inventory assets, so
  findings live here and not in a separate module.
- Only scans that ended in the current month of the company's time zone say how things stand (`scan-month.ts`; never compare
  months anywhere else). It covers findings, coverage, terms, Home tile, workbook and email; trend, time to fix, reopened and
  the risk calendar are history. A device without a scan of the month is never "clean". `coverageOf` takes `asOf` to look
  back. `scanner-status.ts` gives the Inventory page how the Greenbone read went.
- `location-logic.ts` splits a Location Logic report as V7 does: in a mixed one only computers are devices, network
  equipment goes to its own sheet (and stays listed with nothing expected). `report.ts` says what the Excel report
  says (devices, network, summary, action lists); `export.ts` only draws it.
- Notes (`notes.ts` pure, `notes-api.ts`): keyed by device and its set of gaps; without the approve permission an
  approval is saved as "Needs Review"; each change keeps the earlier version. The report answers 400 `notes_required`
  while the policy (`settings.notes`) asks for a missing note.
- Automatic reading (`connector-model.ts`, `connectors/`, `sync.ts`, `connectors-api.ts`): one connector per source,
  off by default, read only, run by the worker daily and on request. Each answers rows with the columns of that
  source's export, so `parseRows` treats both alike. A failed or empty read keeps the last good one. All HTTP goes
  through `connections().http` and Active Directory through `@platform/directory`: tests replace both, and a
  development run is never pointed at a real system. Secrets are write-only, forgotten when their destination
  changes, and never part of an error message (the Location Logic key travels in the address).
- Screens (`web/`): `inventory.tsx` is the list, `steps.tsx` what the month asks for, `device.tsx` the panel beside the list, `sources.tsx`
  and `reports.tsx` their own tabs. `issues.ts` is shared by the API and the browser, so it imports the model only.
- Tests use the compiled `dist` of this module: run `pnpm exec tsc -b` here before the API tests.
- The daily task also reopens findings whose accepted risk has ended (`expireRisks`).
- `insights-api.ts`: analysis (`analytics.ts`, pure), Excel (`export.ts`; every cell goes through `safe`), and finding records
  (`documents.ts`, pure content + minimal DOCX; stored in `inventory_documents`, versioned by content hash).
