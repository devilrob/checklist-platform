# Network status

Switches, firewalls and PDU/UPS readings from LibreNMS, which is only read.

- Permissions: `network.read` (everyone), `network.check` (admin, operator), `network.settings` (admin).
- `scope.ts`, `assess.ts` and `power.ts` are pure rules ported from V7. Missing or old data is never
  "healthy": a failed query or an empty scope is `unavailable`, an old reading is `stale`.
- The token is write-only in the secret store. It is dropped when the address changes, and only the
  fields listed in `scope.ts` leave LibreNMS records (they can hold SNMP credentials).
- Screens (`web/`): `now.tsx`, `closets.tsx`, `devices.tsx`, `history.tsx`; `device.tsx` is one device beside a list. How they are arranged and
  why: `README.md`. The shapes come from `packages/ui/src/patterns.tsx`; do not draw your own.
- `attention.ts` (pure) is the only place that decides what needs a look; the screens and the history use it.
- A check older than `OLD_AFTER_MINUTES` is never shown as how things are now, here or on Home.
- Naming rules and groups are company settings. No host names in code.
- A check every 15 minutes (`tasks.ts`); checks are kept 30 days.
