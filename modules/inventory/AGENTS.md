# Inventory

Joins the exports of the company's systems (Active Directory, Location Logic, ManageEngine, Intune, Sophos,
Microsoft Defender) into one list of devices, and says what each device is missing. Replaces the sources,
consolidation and Live Inventory parts of V7 Inventory Master. Vulnerabilities, coverage, lifecycle, the
Excel report and the connectors that fetch from the systems' APIs come in later parts.

- Permissions: `inventory.read` (admin, operator), `inventory.upload` (admin, operator), `inventory.manage` (admin).
- Nothing here contacts a system. An upload (`POST snapshots?source=`) is parsed by `readers.ts` and
  `records.ts` and stored whole as a row of `inventory_snapshots`; the newest of each source is the one in
  use. Reading (`assets`) joins them on the fly in `consolidate.ts`: a GET never writes.
- Files are refused, never guessed: unknown encoding, wrong columns for the source, no rows or no device
  names. Rows without a name, repeated devices and different domains for one name are counted and shown.
- Devices join on the exact normalized name only (upper case, no domain, accents kept). A name that merely
  looks alike is another device; suggestions for possible duplicates are not built yet.
- `classify.ts` uses type (Location Logic), then OS, then host name patterns from settings. Whole words only.
  Every server lands in a server row of the expectations matrix, never in "unknown" (`isServer` is what the
  coverage part will use).
- Settings (`inventory.settings`): which systems each kind of device must be in (MDR means Sophos or Defender),
  host name patterns, days before a system counts as not seeing a device, retention of old uploads.
- The daily task removes uploads past retention and always keeps the newest of each source.
