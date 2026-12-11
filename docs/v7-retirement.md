# Retiring V7

V7 is switched off module by module, never all at once, and only when the operator decides. Nothing here is done
by the software on its own; production changes need the owner's explicit go-ahead.

## Where each module stands

| V7 module | V8 module | Import from V7 | Before V7 stops writing it |
|---|---|---|---|
| Knowledge Base | knowledge-base | yes | trial run counts match |
| Printer PIN | printer-pins | yes | trial run counts match; V7 PINs were plain text |
| Network status / LibreNMS | network-watch | rules and address only | type the token, check name patterns in the preview |
| Daily checklist | checklist | yes | trial run counts match |
| Closet inspections (IDF) | inspections | yes | trial run counts match |
| IT service notifications | notifications | yes | set mail under Mail; public address must point here |
| Create User Hybrid | provisioning | history as read-only records | cloud groups waiting in V7 and saved rules are not imported |
| Inventory Master | inventory | **none** | no importer: load the exports and Greenbone reports again in V8 |

## Not covered yet (keep V7 running for these, or accept the gap)

- Inventory: V7 history of findings, risk acceptances and generated documents does not come across; the company `.dotx`
  templates are not used. Decide whether to keep V7 read-only as the record of past findings.
- Greenbone connector, assignment policies and notifications for findings (ADR 0013, 0014).
- Settings that V7 kept encrypted (mail, directory) are typed again in V8.

## Order for each module

1. Trial run of the import and compare the counts with V7.
2. Switch the module off in V7 (Module Management), copy a fresh backup, import with `--apply`.
3. Check in V8 with the person who uses it; keep the V7 backup.
4. Observation window (suggest two weeks): V7 stays installed, off. Anything created in V8 does not go back to V7.
5. Go back, if needed, by switching the module on in V7 again; export what V8 created first.

## Closing V7

When every module above is on V8 (or knowingly left behind): take a last V7 backup, keep it where only administrators
read (it holds PINs and the rest in plain text), stop the V7 service, and leave its folder read-only. Then the
repository can be archived. Do not delete V7 data until the owner confirms the observation window ended without problems.
