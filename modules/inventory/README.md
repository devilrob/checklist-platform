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

## Plan: devices registered here

Written before any code, on 2026-12-29. The owner approved the prototype after nine rounds (the drawings are private to the
owner; what matters of them is written below). Decision: [ADR 0020](../../docs/adr/0020-inventory-register.md). Status: **parts 1 (the register), 2 (templates), 3 (add, edit, device panel, people), 4 (connections, documents, credentials), 5 (list, Excel, bringing the devices, the switch), 6 (warranty and compliance) and 7 (technical data) built**.

What was asked: create devices in the module itself, for any company, with little to fill in; bring many at once from Excel;
know what is under warranty; and leave the proof an auditor asks for.

### What changes, in one paragraph

Today a device exists only while some system reports it: the list is worked out on each read from the newest snapshots
(`consolidate.ts`), joined by name, and a device that leaves every system leaves no trace. From now on a device is a **row of its own**.
The systems stop deciding which devices exist; they confirm the ones registered and fill in their technical data. Location
Logic stops being a system a device is expected in: it is read once more, to bring its devices here.

### The screens

- **Inventory.** One search (name, Tag Ref, serial, person, address, place, maker, state), a list of kinds, folded filters (place, state,
  warranty, maker, system, age) and three views: *In inventory*, *Needs something* (a system is missing, data is missing, warranty near its
  end), *Out of service*. Ticking devices changes state or place for all of them, with Undo. Export gives what the list shows.
- **Add.** Kind (the usual five, the rest behind a search), then names: one, or many pasted. Each device asks its Tag Ref, person, place
  and state, plus what its kind needs; place and state are taken from the device above. What is the same for all is asked once. What a
  system knows is shown, not asked. A value that does not exist yet (person, place, maker) is created by writing it.
- **Device.** Opens beside the list, as today. Place and state with their Change button, connected devices, data with who gave each,
  purchase and warranty, documents and credentials, notes, history. Edit is the same form as Add.
- **Template.** A new one is a name and an icon. Then: systems it must be in, data it carries and who gives each, what else can be
  added to it, which standards apply. Location Logic is not offered.
- **Import.** Example file, upload, correct on the screen, see what will be created, confirm. Nothing is stored before confirming.

### Rules

- **State.** Each company names its own in Settings, States, and starts with Active, Spare, On loan, Needs repair, Out for repair, Retired, Donated, Sent
  for disposal and Historical (Liquidated was the same as disposal, and a sheet that says it is read so). Each one means *in service*, *kept, with nobody* or *out of service*:
  nothing is expected of a device out of service, there is no warranty notice, and it leaves the default view, but not the database until the time the company chose to keep it
  is over. A state that a device is in keeps its meaning and is hidden, not deleted. The first one, of new devices, always stays.
- **Being registered here is enough.** A device in this register is never missing from Location Logic: it is not a gap, asks for no note and
  never holds back the monthly report, whatever the note policy saved by the company says. What its template ticks (Intune, ManageEngine…)
  still does. Said by the owner on 2026-12-29.
- **A document** is asked for by the **server** on entering a state marked so (Donated and disposal, to begin with): a file, or an `http(s)` link with no user or password in it.
- Spare and out of service free the person and the connected devices; the screen says so before saving.
- An out-of-service device that a system still reports is shown as "still in …": it is an account or an agent nobody removed.
- **Required data.** A template marks which data a new device cannot go without, by hand or from a sheet. What a system gives cannot be marked: a new device is
  not in it yet. A device registered before is not held back: it shows under "needs something", and once it has the datum nobody takes it away.
  That mark is the only rule: what just a standard asks for never stops a device from being added, and shows under "needs something" too.
- **Recovery.** A server of category 1, 2 or 3 says its RTO and RPO, in hours; they start as what the company set for the category, and what it depends on.
  Its real times are the longest among its own and those of everything it depends on, however far, taking it that all start recovering at once. It says when it does not
  keep what it promises, whose times nobody wrote (not counted) and what it depends on that is out of service. Each device also lists what stops when it fails.
- **Place** is required. **Compliance category** is 1, 2, 3 or not applicable, and is the classification used for ISO 27001.
- **Tag Ref** is the sticker: unique in the organization, never filled in from a serial number.
- **Warranty** is years from the purchase date (29 February ends on the 28th). Its end is worked out, never typed.
- **Credentials** are links to the company's password manager. A password is never stored, and a link that carries one is refused.
- A monitor or docking station is on one device at a time; linking it elsewhere moves it. The link is seen from both ends.
- A value comes from the system the template chose; if that one has none, from another system of the template, and the screen names it.
- A template asked to meet SOX is changed by one person and approved by another. Until then the approved version is the one in use.
- Personal data (the person) needs its own permission, is left out of exports unless ticked, and ticking it is audited.

### Data

Every table has `org_id`; every unique index starts with it.

| Table | Holds | Notes |
|---|---|---|
| `inventory_devices` | key, name, template, Tag Ref, serial, state, place, person, area in charge, category, purchase date, warranty years and end, days of notice, other values, addresses, note, the devices it depends on (null: nobody said; empty: none), version, who and when | Unique: key; Tag Ref when there is one. `key` is `normalizeName(name)`, the one findings and notes use already. `version` refuses a save over someone else's change |
| `inventory_templates` | name, icon, systems, the ones asked for with Linux, ESXi or an appliance, whether either MDR is enough, whether nothing is asked until a system reports the device, data and who gives each, extras, standards, row of the matrix it counts as, counted in the report and the scan coverage, pending change, version | Never deleted while a device uses it: archived. Unique: name, without regard to case |
| `inventory_fields` | the company's own data: text, number, date or options; personal or not | |
| `inventory_values` | places, makers, models, areas, suppliers, uses | Unique without regard to case; the first way it was written stays |
| `inventory_people` | name, email | The history keeps the id, not the name, so a person can be erased without breaking it |
| `inventory_files`, `inventory_papers` | content with its hash; document, credential or disposal of a device, as file or link | Same shape as `kb_files`, checked with `refusal()` |
| `inventory_device_events` | when, who, what changed (from, to), request | Only inserted; erasing a person empties the personal data in it |
| `inventory_device_facts` | device, system, its number there, data, when it was read and tried | The last good answer of each system, replaced by the next |
| `inventory_reviews` | when, who, what the register held, note | Only inserted |

### Permissions

`inventory.devices.write` (admin, operator), `inventory.people.read` (admin, operator), `inventory.credentials.read` (admin),
`inventory.templates.manage` (admin), `inventory.templates.approve` (admin). Reading the rest stays in `inventory.read`; places, settings and the
switch below in `inventory.manage`.

### What was found in the code, and what the plan does about it

1. **Notes would come loose.** A note is stored under the device *and its set of gaps* (`noteKey`). Without Location Logic, "Location Logic + Intune"
   becomes "Intune", the note no longer matches and, with `requireBeforeReport`, the monthly report stops. The switch copies those notes to
   the set of gaps without it and leaves the first ones where they are, so turning it off finds them as they were.
2. **Two tables of expectations.** Settings already says what each kind must be in (`expectations`). The templates replace it. They start from **what
   the company has saved**, not from the prototype: there, servers ask for ManageEngine and MDR, and the factory values here do not, so
   copying the prototype would open gaps on every server in one day. Afterwards each company ticks what it wants.
3. **The person may be wrong.** `user` takes Active Directory first, whose column is the account's *description*. A registered person wins;
   otherwise Intune, and never the description.
4. **Tag Ref falls back to the serial number** in `connectors/location-logic.ts`. They are separated before anything is brought.
5. **Most kinds are dropped on read.** In a mixed report `location-logic.ts` keeps computers and network only, and a row without a name
   is never a device (at most a line of the network sheet). Bringing the devices reads the answer in full, not the stored snapshot, and lists what cannot be brought.
   Many rows may share one name (the reader keeps one and sets the others beside it), and here a name is unique: the preview proposes one made
   from the kind and the Tag Ref for those and for the ones with none, and a person accepts or corrects it.
6. **Findings, notes and scans hang from the name.** Once the register is in use, renaming a device moves them in the same transaction, with its
   place in the scans kept and the kind of scan pinned to it, and refuses a name in use. Where the new name already has the same finding or
   note, both stay where they are. Before that, the name written here is a draft and moves nothing.
7. **What only the systems know is not hidden.** Such a device stays listed, marked as not registered: an unknown machine is what a scan or an
   auditor should find.
8. **The report has a Location Logic column and a network sheet made from it.** Both are taken from the register after the switch. New kinds
   (televisions, locks…) do not count in the monthly report until the template says so, or its percentages would jump.
9. **Audit can be kept for only 30 days** (`retentionSchema`). PCI DSS 10.5.1 asks for twelve months. Part 6 raises the minimum to 365.
10. **The export has nine fixed English columns, and the person is one of them** for anyone with `inventory.read`. The new one carries the person only
   with its permission and when ticked. It keeps `safe()` against formulas and the audit entry it already writes.

### The switch

The setting `inventory.origin` (apart from `inventory.settings`, which an earlier version would save without it): `systems` (the default) or `register`.
With `systems`, the list joins what the systems and Location Logic know with what is registered here, each device once: a registered one answers to its
template and is not asked to be in Location Logic, and one out of service is not listed. Asked for by the owner on 2026-12-30; before, what was registered
did not count until the switch. With `register`, Location Logic is not read and
this application is the inventory in its place (owner, 2026-12-31): one more system, that any device can be missing from,
whatever its kind. Location Logic is then on no screen: not among the sources, the connections, the matrix or the import. The note asked for when it lacked a device is
asked for when it is not registered. The notes there were are kept under the new gap, but for exceptions approved for other gaps, which do not excuse this one.
An administrator brings the devices, reviews them, and turns it on; turning it off goes back to today's list without losing what was
registered. Nothing of Location Logic is removed until a later release, so an update can always be rolled back (AGENTS.md).

### The same device under two names

Asked for by the owner on 2026-12-31. `duplicates.ts` compares serial numbers and Tag Refs without dashes, spaces or case, leaves out what makers write
where there is no number and what more than four devices share, and takes two names for alike only when their numbers are the same. Two serial numbers that are
known and differ are two machines, however alike their names. A serial number written in the place of the Tag Ref, as some lists do, is found too.

- **Adding**: the form says which systems have that name, Location Logic too, and offers what they say. One that looks like another asks "Is it this one?" before saving.
- **Importing**: the rows that may be here under another name are answered first. The name in the row is kept with the device.
- **Registered devices** shows how many may be twice, and compares each pair side by side.
- **Settings, Source of the list**: the steps to stop needing Location Logic, with what is left of each. There are three and not four: with the register as the source
  it is no longer read by itself, so there is nothing to turn off, and going back is one step.

Two devices that only the systems know are not compared: neither is registered, so there is nowhere to keep the other name. Joining two registrations cannot be
undone; a name that a system uses can be separated again, and the notes already moved stay. Serial numbers of Location Logic are kept from its first read with this
version. Not tried against a real Location Logic.

### The trash

Asked for by the owner on 2026-12-31: a device registered by mistake is deleted with a note that says why, and can be recovered. Whoever may write devices deletes
and recovers. It leaves every list, note and report. Its history and documents stay, and the history and the audit say who
did it. What was connected to it is left free and is connected again when it comes back, unless somebody connected it since. Nothing
empties the trash by hand: it follows how long the company keeps what left service, from the day of the deletion, and each one says its date.

- **Still in a system.** Deleting here changes nothing there. While a system reports one that was deleted, or one out of service, it is among what needs something, with
  who reports it, and in Devices it is marked. It leaves by itself once it is recovered, registered again or gone from those systems.
- **The Tag Ref is never of two**, and one in the trash keeps its own. Written on another device, the application says whose it is: recover that one, or pass the
  Tag Ref on, which the history of both tells.
- **The name may be of several, with only one in service** (`names.ts`). What the systems, the notes and the scans say of a name is of the one in service, then of one
  that is kept, then of one that left. One that comes back to find its name in use comes back kept, or under another name.
- **Going back to an older version** shows the deleted ones again, because it does not know the mark, and it cannot tell apart two with one name. The way back is the copy made
  before updating. The notes of the release say so.

### Parts

One branch and one pull request each, in this order. A part is finished when `pnpm check` passes, its tests below exist, and this README says
what was not tried against anything real.

**1. The register.** Tables, ADR, rules in pure files (`register.ts`, `warranty.ts`), create, read, edit, change of state and place, history, `origin`,
`consolidate` reading registered devices. No new screen: with `origin` at `systems` everything answers as before.
*Tests:* the current inventory tests pass untouched; two organizations never see each other's; a stale `version` is refused; disposal without a document,
with a `javascript:` link and with a password in the link is refused by the API; rename moves notes and findings; 5,000 devices answer
in under a second on the test database; the migration leaves the previous version working.

What part 1 leaves for later, on purpose: the person comes with its permission in part 3; the document of a disposal is a link until part 4 adds files; places
are plain text until part 3 keeps a list of them. The answer of `/devices` counts and filters in memory, like `/assets`.
Not tried against anything real: no real company's devices were registered, and the register has only been turned on in tests.

**2. Templates.** Seeds (34 kinds, in English as they are data and can be renamed), icons in `packages/ui`, own fields, systems, standards, approval by another
person. The matrix in Settings gives way to a link here once `origin` is `register`.
*Tests:* the templates made from a saved matrix expect exactly what the matrix did, device by device, except Location Logic; nobody approves
their own change; a template in use cannot be deleted; every icon has a name that a screen reader says.

Built (`templates.ts`, `templates-api.ts`, `web/templates.tsx`). What was decided while building it:

- A device names its template; the row of the matrix it carried in part 1 is gone (migration 0009; neither had been released).
- A company starts with none and makes the usual ones with one button, so nothing is written by installing a version. They ask for what the matrix asks at that moment;
  a later change of the matrix does not reach them.
- The rules that depend on the OS stay, but in sight: for computers and servers, another list of systems with Linux, ESXi or an appliance, and Intune only with
  Windows 10 and 11. For anything else a tick is a tick, so an iPad can be asked to be in Intune.
- Network equipment that no system reports had nothing asked of it, whatever the matrix said. A template made from such a row keeps that as *Only once one of the
  systems reports it*, which can be unticked.
- One difference with today: network equipment that a system also reports loses its Location Logic type and is judged as *Unknown*. With a template it is judged as what it is.
- The matrix is not removed after the switch: it stays folded in Settings, for the devices only the systems know, which have no template.
- A template left out of the report is also left out of the notes and the scan coverage, but a device on which a scan found something is always in the coverage.
- With SOX the whole template waits, also to take SOX away. A company with one administrator needs a second person with `inventory.templates.approve` to change one.
- What a template says about data (who gives it, the company's own, once for all, extras) is kept and shown, and nothing fills it in yet: parts 3, 4 and 7 do.

Not tried against anything real: no company's saved matrix was read, only generated ones.

**3. Add, edit and the device panel.** The form, pasted names, values created by writing, people, change of state for many with Undo, notes.
*Tests:* e2e in English and Spanish, with keyboard and at phone width; duplicates of name and Tag Ref; a person is never shown without the permission;
Undo restores only what that action changed, and is refused if someone edited since.

Built as: `known.ts` (pure: what the systems give, types, merging, what is pasted), `devices-api.ts` (`/devices/look`, `/devices/undo`, `/lists`),
`web/register.tsx` (list and panel) and `web/register-form.tsx` (the one form that adds and edits). A save sends only the own values that changed, so
nobody erases what they were not shown. Spare or out of service frees the person, and the screen says so before saving. Undo works for whoever made the
change, by its request, while every device keeps the version it left; the document of a disposal stays on record after an Undo.
Once the list comes from the register, `/assets` and its file leave out who has each device for whoever lacks `inventory.people.read`; before, they answer as always.
Left for later, on purpose: a place has no `site_id` and values have no screen to rename them: nothing needs them yet.
Not tried against anything real.

**4. Connections, documents and credentials.** Links seen from both ends, files (25 MB, the platform's limit) with a quota per company, links.
*Tests:* a monitor moves and never stays on two; a file whose content is not its extension is refused; downloads are attachments; a file of
another organization answers 404; a credential link is not shown, exported or audited in clear without its permission.

Built as: `papers.ts` (pure), `papers-api.ts` (`/files`, `/files/quota`, `/devices/:id/papers`), `/devices/:id/links` in `devices-api.ts`, `web/register-papers.tsx`.
A connection is `part_of` on the device that goes with the other, not a table of its own: it cannot be on two, and the history and Undo work as for any other
datum. The peripheral is the part; between two of the same sort, the one that was added. Putting a device away frees both ends, in the same save.
The quota is 2,048 MB until an administrator changes it in Settings, Attached files. A file that no device ended up with is deleted with the first upload a day later.
A paper can be added or removed while someone else edits the device: it does not change its version. The proof of a disposal is never removed.
Not tried against anything real: no password manager was opened.

**5. List, Excel and bringing the devices.** New list and filters, export, example file made from the
company's templates and values, import with preview, one-time read of Location Logic through the same preview, the switch.
*Tests:* what is exported can be imported with no change; two rows with the same Tag Ref; hundreds of rows with one name, or none; formulas in cells; an empty cell never erases; a disposal
without its link is refused by row; importing twice creates nothing; notes still match after the switch; a registered
device that Location Logic does not have, with *Missing Location Logic* among the required notes, does not hold the report back, and the same device
missing from Intune does.

Built as: `sheet.ts` (pure: headings in both languages, what each row would do, proposed names), `device-list.ts` (pure: filters and views), `device-sheets.ts` (files),
`import-api.ts` (`/devices/export`, `/devices/import/example|file|location-logic|check`, `/devices/import`), `register-writer.ts` (the one way to write a device, shared with
the form), `web/register-import.tsx`, `web/register-origin.tsx`. No table and no migration.
The preview is kept nowhere: the browser holds the rows and sends them back, 250 at a time, and the server judges them again when they are brought in. Each request is all
or nothing; if one is refused, the ones before it are in, and Undo takes back everything that came in. Undo deletes a device that an import registered, only while
nobody has changed it, attached anything to it or connected anything to it. 5,000 rows a sheet at most.
What many rows have wrong in common is corrected once. The rows that stay wrong stay out, and the screen says how many.
Location Logic is read without the filters of the daily read, and its serial number is never taken for a Tag Ref. Its words for a kind that no template has are corrected on the screen.
Not tried against anything real: the field names of a full answer of Location Logic are the ones of its exports, and a column that is not recognised is named on the screen.

**6. Warranty and compliance.** In the daily task, one alert for the devices entering their notice that month (`raiseAlert`, key `inventory.warranty.<month>`),
closed when none is left; review of the register every so often with who did it; retention of out-of-service devices; erasing a person; audit
minimum. *Tests:* time zones and month ends; the same month does not email twice; no alert for a device out of service; an erased person is gone
from tables, exports and history; history survives.

Built as: `compliance.ts` (pure: which warranties to tell of and when, review dates), `compliance-store.ts` (the daily work), `compliance-api.ts`
(`/compliance`, `/compliance/reviews`, `/people`), table `inventory_reviews`, Settings > Compliance. The daily task tells on its first run of a month of every device whose
notice starts in that month; one registered later, with its notice already started, joins the month it is found in. An alert that a person closed opens again only for another device.
Its title is in English, as the other alerts of the platform.
Review: every 12 months until the company says otherwise, counted from the last one or from the first device. Recording one keeps who, when, what the register held and a note.
Retention: devices out of service are kept for ever until the company chooses 3, 5, 7 or 10 years, counted from their last change of state. Then they go with their history and
papers, the disposal document included, and the screen says how many before saving. The audit keeps how many went, not which.
Erasing a person frees their devices, and empties the personal data of the company's own fields in the whole history of every device that they had, because whose it was is not kept. It is the
one thing that changes a row of the history. Free text (notes, area) is not touched: the answer names the devices where the name is still written. Reports already made and
the snapshots of the systems keep theirs until their own retention.
The audit of the whole platform is kept a year at least; a shorter time chosen before counts as a year.

**7. Technical data by itself.** Built as: `technical.ts` (pure: what is taken from each answer, which computers are due), `technical-sync.ts`, table
`inventory_device_facts`. A template that names ManageEngine or Intune as who gives a datum is what turns it on: until rc.37 there was also a box in the connection, off, and
nothing said why the data did not come. Registering or editing a device, an import and a change of a template ask for what is new at once (`ask-technical.ts`), and the device says
whether it is being asked for or why it did not come.
ManageEngine is asked for `GET /api/1.4/inventory/compdetailssummary?resid=` (processor, memory, disk, serial, maker, model, end of warranty) and Intune for the managed device
with `$select` (memory; its list always answers 0), one computer at a time. Only registered devices in service whose template expects some of it are asked about, again
after 30 days, and at most 200 or two minutes a day for each system; three failures in a row stop it until the next day, or until a person presses Read now. A failure keeps the last value and its date.
What Intune's list already says (maker, model, disk, Wi-Fi address) needs no extra call. A value belongs to the number the system gives the machine: when it is enrolled again, the old one is
forgotten. What a person typed always wins. None of this changes what a device is taken for in the matrix or in the report. The end of warranty that ManageEngine gives is shown,
and does not start the notice: for that, the purchase date and the years are written. Of an answer only those data are kept, never the rest (it carries Windows keys).
**Not checked against a real server.** The names are the ones of the public documentation, which gives no units: memory is taken as megabytes and disk as gigabytes, as its example suggests.
*Test connection* asks about one computer and says what was understood; if anything is missing it lists the names of the fields received, never their values. Do that first.

**8. States, required data and recovery.** Built as: `states.ts` and `recovery.ts` (pure), `register-settings-api.ts` (`PUT states`, `PUT recovery`, `inventory.manage`), column
`depends_on`, `web/states.tsx`, `web/recovery.tsx`, the mark of each datum in the template. The settings `inventory.states` and `inventory.recovery` hold what the company chose; without
them, the usual states and no times. Saving a device and changing the states wait for each other (`statesLock`), so no device ends in a state that was just deleted.

A later release removes what the switch replaced: the matrix, the Location Logic column and, if no company uses it, its connector.

### Decisions the owner still has to take

| Question | Until answered |
|---|---|
| How long are out-of-service devices kept? | For ever, until an administrator chooses a time in Settings, Compliance |
| Which of the new kinds count in the monthly report? | None beyond today's; each template has a box for it |

### Not checked while writing this

- Location Logic: the names under which its API gives place, status, purchase date and warranty. V8 does not read them today.
- ManageEngine and Intune: which technical data the company's own servers return.
- ISO 27001, NIS2 and SOX were read in summaries of others, not in the standards; PCI DSS 4.0.1 was read in its text. Whoever is in charge of compliance
  should confirm the list of required data.
- The vulnerability, coverage and report code was searched for what depends on the name and on Location Logic, not read in full. Part 1
  starts by reading it.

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
