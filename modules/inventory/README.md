# Inventory Master (V8)

Port of V7's `inventory-master`. Rules for agents: [`AGENTS.md`](AGENTS.md). Function-by-function table against V7:
[`docs/parity/inventory-functions.md`](../../docs/parity/inventory-functions.md).

## How the screens are arranged

Written before the change, on 2026-12-23. What was asked: open a device without going to the end of the page, take the
uploads off the main screen (the systems are read by themselves at 6:00), show what each device is with an icon, and make
the next thing to do obvious.

- **Devices** starts with the steps of the month: the data, the notes still needed, the report. One is marked as the one to
  do now, with its button. A source with trouble is said in the first step and never holds back the other two.
- **Kinds** are buttons with an icon and a count: laptop, workstation, server, point of sale, network, printer, unknown
  (`kindOf`). The counts follow the search and the other filters, so a number is always what its button shows.
- **What to show** opens on the devices that need something. Writing in the search looks through all of them, so a healthy
  device is never "not found".
- **A device** opens beside the list (over it on a narrow screen), with what is wrong, what to do, the note to write and
  which systems know it. What each system reports word for word is folded below.
- **Sources** and **Reports** are tabs of their own. Uploading by hand stays for a source that is not read by itself, and is
  folded away for one that is.
- The footer, for every module, is centred: year, company and version.

### The other tabs

Written before the change, on 2026-12-25, after reading every screen of the module. What was reported: only Devices had been
redone; Notes, Vulnerabilities, Reports, Sources and Settings kept the old look and were hard to follow. The rule for all
of them: say first what is asked of the person, show a list, open one item beside it, keep the rest folded.

- **Notes** is a list of devices, not a pile of forms. Pressing one opens it beside the list with the question "why is it
  missing?"; saving goes on to the next one without a note. Ticking several shows one box to write the same note for all.
- **Vulnerabilities** has four views named by what they answer: *To fix*, *Devices scanned*, *How it is going*, *Scans
  loaded*. *To fix* counts by severity with buttons, and a finding opens beside the list with its four steps (someone takes
  it, it is fixed, what was done is written down, the next scan confirms it); only the step that comes now has its form.
  Accepting a risk, the records and the history are folded under it.
- **Devices scanned** counts by result with buttons. The notes that hold the report back are asked for at the top. What the
  scan tasks did is folded. The rules for devices without a scan moved to Settings, where every other rule is.
- **Reports** starts with the report of this month and its two buttons, then the earlier ones.
- **Sources** puts what needs a look first.
- **Settings** has one section for each question, and each has its own way back to the factory values: which systems each
  device must be in, how a device is recognised, notes, monthly report, vulnerabilities, devices without a scan, systems,
  and the rest. The systems are buttons that say whether each is on. Nothing changes until Save, and the bar says when
  there is something to save.

## Which Greenbone scans count

Written before the change, on 2026-12-23. Two faults were reported: scans of other months were added to the current
numbers, and a failed Greenbone read could only be seen in Settings.

- **Rule.** Only scans that **ended in the current month**, in the company's time zone, say how things stand
  (`scan-month.ts`, one place). Of each task, only its newest report counts, as before.
- **Findings.** One counts when a scan of the month looked for it (`lastReportAt`), still there or not. The others stay
  stored with their history and are listed apart ("earlier months"); nothing is closed or deleted by the calendar.
- **Coverage.** A device last scanned in another month is "stale" with that date, never "clean". On the first of the
  month every device is, until its scan ends.
- **Where.** Findings and their numbers, coverage, executive summary, terms and age, Home tile, workbook and monthly
  email. The workbook and the coverage screen name the scans that count and the ones left out. The trend, the time to fix,
  the reopened ones and the calendar of accepted risks are history and keep every month.
- **Looking back.** A coverage snapshot is taken as of its report's date, so an old report loaded late does not count
  with today's month; an email sent again is of the month of its report. Its numbers are taken as of the moment the
  workbook was built, not when it was asked for, so both count the same scans. In a month already over, a finding seen
  before and after counts only if a scan of its task that ended in that month looked at its device.
- **Greenbone in Inventory.** `GET /api/inventory/scanner` says how the last read went, the last scan and how many tasks
  were scanned this month. The status line counts it as one more source, and it has its card under Sources.

## Automatic reading of the systems (porting step 4)

Each system is read by itself, read only, off until an administrator switches it on in Inventory settings. The result is
stored like an uploaded file (newest wins). Code: `src/connector-model.ts` (settings), `src/connectors/*` (one reader per
system), `src/sync.ts` (store the result, status, audit), `src/connectors-api.ts` (routes), `src/web/connectors.tsx`.

### How this step was checked

The first version of these connectors was written after a partial read of V7. On 2026-12-16 every V7 file below was
read **in full** and compared line by line with the port:

`source-adapters/{sophos,intune,defender,location-logic,manageengine,greenbone}-api.js`, `location-logic-client.js`,
`manageengine-client.js`, `greenbone-client.js`, `greenbone-transport-ssh.js`, `greenbone-secret.js`, `source-settings.js` (whole file), and in `module.js`
the `sync*` functions, `loadXConfig`, `storeSourceSettings`, `runSingleSourceSync`, `resolveXSource` and
`syncOrUseSnapshot`.

### What V7 did, and what V8 does

| V7 function | V8 | Decision |
|---|---|---|
| Sophos: token, WhoAmI, tenant/host resolution (host must be `*.sophos.com`), paging by key or page, repeated page → whole read fails, filters (computers/servers, last seen, health) | `connectors/sophos.ts` | Kept. Improved: V7 compared `health` as text although Sophos sends `{overall}`, so its health filter never matched |
| Sophos: field aliases, other list names, repeated next-page key, `dataRegion` setting, page size / timeout / max pages settings | | Added aliases, list names and the repeated-key check. `dataRegion` and the size settings are dropped (host and fixed limits cover them) |
| Sophos: counts total / kept / computers / servers; last result stored in settings | `status.details` | Done (`received`, `kept`, `computers`, `servers`; shown under each card) |
| Intune: Graph managed devices, platforms filter, `Forbidden` inside a 401 means missing permission, next link must stay on Graph, partial pages are discarded and the count said | `connectors/microsoft.ts` | Kept; the discarded count is added to the message |
| Intune: uses the Create User app registration | own tenant, client and secret | Different on purpose: a module does not read another module's settings |
| Defender: filters (onboarding, platform incl. Linux distributions, last seen, health, groups, tags), `$skip` when no next link, repeated page, **reasons for excluding** counted, **lookup** of one device against the filters | `connectors/microsoft.ts` | Kept; reasons counted in `status.details`; lookup: `GET …/connectors/defender/lookup?name=`, box on the Defender card |
| Defender: uses the Create User app registration | its own, or the one saved for Intune | Different on purpose (same reason) |
| Location Logic: key in the address path, type/status filters with a safe-character list, all-unsafe refuses, unknown answer shape fails | `connectors/location-logic.ts` | Kept |
| Location Logic: extra columns Status / Location / Department / Description | | Dropped: V8 does not read them |
| ManageEngine: two queries merged by `resource_id`, `installstatusfilter=22`, provider error code and text kept without the token, TLS verify or private CA | `connectors/manage-engine.ts` | Kept |
| ManageEngine: if one query fails V7 kept a "partial" status and did not replace the saved snapshot | | V8 fails the whole read and keeps the last good one (same effect, said plainly) |
| Greenbone over TLS (9390): authenticate, tasks, latest report per task, pages of 1000 results, only read commands allowed | `connectors/greenbone.ts` | Kept |
| Greenbone over SSH + `gvm-cli` on the gvmd socket (the East server): own SSH host/port/user, GMP user, password or private key (+ passphrase), pinned host key, CLI and socket paths | `connectors/greenbone-ssh.ts`, settings `transport`, `sshPort`, `sshUsername`, `sshAuth`, `hostKey`, `cliPath`, `socketPath`; three secret slots `password`, `ssh`, `passphrase` | Kept with `ssh2`. Differences: the SSH host is the same as the Greenbone host (V7 allowed another one); the server key must be saved first (V7 also had trust on first use) and the error shows the key presented so it can be copied; the key is accepted as `SHA256:…` or 64 hex digits; paths must be absolute with safe characters |
| Greenbone secrets encrypted at rest, blank input keeps the saved one | `SecretStore`, route `PUT …/secrets/:slot` | Kept; an empty value removes. All three are forgotten when host, users, transport or socket change |
| Greenbone trusted CA stored as an encrypted secret | `trustedCa` setting | A certificate is public: kept with the settings, PEM limits unchanged by the schema (20 KB) |
| Greenbone allowed commands `authenticate, get_version, get_tasks, get_targets, get_reports, get_report_formats` | `authenticate, get_version, get_tasks, get_reports` | Narrower on purpose until targets are read |
| Greenbone statistics (tasks, targets, reports, report hosts, results, truncated, `reportHostsComplete`) | `status.details`: tasks, loaded, failed | **Partly.** Targets and host counts are not shown; an incomplete report is refused as a whole instead of being kept with a flag |
| Greenbone: targets (hosts and excluded hosts) for the V7 "not targeted" coverage state | | **Not read.** V8 decides coverage from the hosts listed in each report. Revisit in step 7 |
| Greenbone: scanner version, counts, truncated reports | `status.details`, test | Added |
| "Test connection" for every source (first page only) | `POST …/connectors/:source/test`, button on each card | Done (not for Active Directory: it would run the PowerShell read twice). Greenbone: signs in, version and task count, no report read |
| Secrets forgotten when their destination changes | `SECRET_BOUND_TO` | Kept |
| Settings for page size, timeouts and maximum pages | | Dropped: fixed safe limits |
| Sync again when a report is generated (`autoSyncOnGenerate`, `allowStaleSnapshotOnGenerateFailure`) | | **Pending, step 5/6** (live inventory and the report). Today: daily at 6:00 and "Read now" |
| Run snapshot: every source read once per report run, so review and the file agree | | **Pending, step 5/6** |
| `includeUnmatchedIntuneOnlyDevices` / `…DefenderOnlyDevices` (default **off** in V7 API mode) | `includeIntuneOnly` / `includeDefenderOnly` in Inventory settings | Exists, default **on** (V7: uploads always included them, API only if enabled). Decided 2026-12-17: keep on, because hiding a device is worse than showing one more |
| Optional DNS check of names (`dnsLookup`) | | Pending (consolidation), unchanged |

### Still open after this pass

- Greenbone targets and the report-host completeness flag (see table). Not read, not shown.
- V7 settings for timeouts, page sizes and maximum pages are fixed in V8; if a real system needs other values, they become settings then.
- The result parser (`src/greenbone.ts`) belongs to the earlier upload step; it was not compared again line by line against `greenbone-api.js` in this pass.
- Sync when a report is generated, run snapshot, DNS check (steps 5/6, see table).
- `includeIntuneOnly` / `includeDefenderOnly` default stays on (decided 2026-12-17).

### Not tried against anything real

Everything above was tested with fake answers (456 unit tests; the SSH path with a fake SSH client, not a real server; `gvm-cli` reading the password from its standard input is the way V7's transport does it; V8's copy has not been run). No real Sophos, Microsoft, Location Logic, ManageEngine, Greenbone or
SSH server was contacted, and no result was compared with V7's.
