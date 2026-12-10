# 0010: Communications, second delivery: user provisioning

2026-12-10. The owner approved the review of V7's Create User Hybrid (U1-U24, F1-F18) with real group
removals kept for Membership Review ("bajas reales").

## What changed from V7

- Simulation is the default and is visible on every screen and every request. A simulated request
  creates nothing, in any provider (U2, F16).
- "Created" is only said when the account exists. A failure after that is "partial" (U1, U6).
- Privileged and unconfirmed groups are refused by the server, not only hidden on the screen (U3).
- The plan the person reviewed has a version; a request for another plan is refused (U4).
- Usernames drop accents and map other letters before anything else (U7).
- The password is made server-side, encrypted while it waits and shown once; it is never in a table,
  a log or an audit row. The account must change it at first sign-in.
- PowerShell is only a transport: embedded scripts, base64 JSON on standard input, a fixed list, output
  masked. The module has no login of its own (F15): it uses the platform session and permissions.
- Cloud groups are a queue with automatic retries and a readable state (F8). Microsoft Graph is called
  with an application token; a person can retry or cancel.

## Deferred

- Membership Review (reading and changing existing memberships, shared mailboxes): next delivery.
- LDAPS reads (F17): reads still use the same PowerShell script, so a real directory needs the Windows
  server. The `Directory` port allows an LDAP implementation later.
- Per-role templates, offboarding and second-person approval of sensitive access (proposed in the review).

## Operations

Nothing here has been run against a real Active Directory or Microsoft 365. Before switching to real
changes: set the connection in Settings, create a user in simulation, then try one disposable account.
