# 0012: Inventory sources and consolidation

2026-12-10. First part of the inventory phase (V7 Inventory Master).

## Decisions

- Each system's export is an upload, kept whole; the newest upload of a source is what the inventory uses, so a
  bad upload is removed and the previous one returns. Every source shows its own date (F7, M7).
- Devices join on the exact normalized name. V7's fuzzy matching of Sophos names is not ported (M13): two
  machines named `…01` and `…02` are never merged.
- Nothing is dropped silently: rows without a name, repeated devices, and a name under several domains are counted and
  shown, and a file with rows but no devices is refused (M15, M17, M18).
- Classification matches whole words, and a server word outranks an endpoint word (M23). Every server falls in a server
  row, so none is left out of coverage later (M22).
- Reading never writes and never reaches a provider (M53).

## Deferred

- Connectors that fetch from the systems' APIs, with schedule and per-source state (Sophos paging M24, ManageEngine partial M27).
- Possible-duplicate suggestions, DNS address check, and importing V7 history.
- Greenbone, coverage, lifecycle, SLA, documents, the Excel report and analytics (parts 2 and 3).
