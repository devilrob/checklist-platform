# 0006: Daily operations, first delivery: network status

2026-12-08. The owner approved the review of V7's Checklist and Network Watch as recommended, with
two additions now (a notice when a scheduled checklist was not sent, and a compliance dashboard) and
two later (turning a failure into a task, and alerts for a device down or a high temperature).

Phase 4 is delivered in three parts: network status, the daily checklist, and closet inspections
(which need their own keep/improve/remove review first).

## Network status

- The module stores a check every 15 minutes and on request, for 30 days. Screens read stored
  checks; only a POST asks LibreNMS and writes.
- V7's rules for scope, health and power readings are ported. With both device kinds watched they
  gave the same verdicts as V7's own code on invented data.
- Stricter than V7 on purpose: a reading without a time is old; a failed sensor query (other than
  "not found") is unread, not "no sensor"; a power group with no usable reading is not verified; and
  switching off switches or firewalls also keeps them out of the accepted types.
- V7 had company host name prefixes in its code. Here they are settings: separate firewall and switch
  name patterns, empty at first.
- The V7 import brings the rules and the LibreNMS address, never the token.
- The 24-hour availability limit is kept; it applies only where LibreNMS reports the figure, and the
  screen says for how many devices it did not.
- A private certificate authority can be pasted; certificates are verified unless switched off.
