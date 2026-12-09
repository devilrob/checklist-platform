# Network status

Switches, firewalls and PDU/UPS readings from LibreNMS, which is only read.

- Permissions: `network.read` (everyone), `network.check` (admin, operator), `network.settings` (admin).
- `scope.ts`, `assess.ts` and `power.ts` are pure rules ported from V7. Missing or old data is never
  "healthy": a failed query or an empty scope is `unavailable`, an old reading is `stale`.
- The token is write-only in the secret store. It is dropped when the address changes, and only the
  fields listed in `scope.ts` leave LibreNMS records (they can hold SNMP credentials).
- Naming rules and groups are company settings. No host names in code.
- A check every 15 minutes (`tasks.ts`); checks are kept 30 days.
