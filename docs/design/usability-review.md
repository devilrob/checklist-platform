# Usability review, first-time walk (2026-12-22)

Method: a clean installation, every screen opened as the first administrator at 1280 px, with no data. "Rules" are the ones proposed in `docs/design/review.md` (PR 113, not merged). Not yet seen: screens with real data, the phone view of the modules, the screens of a person who is not an administrator.

## Problems that repeat on many screens

1. **An empty screen does not lead anywhere.** Checklist, Inspections, Network, Notices, Provisioning and Printer PINs say "nothing yet" or "an administrator adds it in Settings" in a plain line. Only the Knowledge Base shows a button. Fix: one empty-state component with a sentence, one button to the first step, and a note when the person lacks permission.
2. **The first tab is often the wrong one.** Checklist opens on "Run checklist" and Inspections on "Inspect" even when there is nothing to run, and the way out is a sentence pointing at another tab. Show the empty state above, or open on the tab that has something to do.
3. **Home does not say what to do.** "Choose a section from the menu", cards of different height, dashes where a value should be. A new installation needs a list of first steps (mail, groups, modules, first checklist, first closet), each marked done or not.
4. **Settings are mixed with daily work.** Every module has Settings as one more tab beside its daily tabs, and Inventory Settings is one page of about 7,300 px with seven provider forms, rules, mail and vulnerability thresholds. Fix: group settings by purpose with a side list, and give each provider its own page.
5. **Two kinds of navigation.** Network still has plain underlined links. Printer PINs and Knowledge Base put underlined links beside the search ("Import people", "Activity", "Departments, email and settings", "Lists, files and trash"). These should be tabs or a menu like the rest.
6. **Long forms with no order.** New notice and New user are one column of 10 to 14 fields; required fields are mixed with optional ones, and the main button is at the very bottom. Fix: required first, optional folded away, buttons in the action bar.
7. **Filters take more room than the content.** Printer PINs and Knowledge Base show 3 to 6 selects before the first row. Show a search and a "Filters" fold.
8. **Blockers without a way to act.** "Set the public address under Settings first" and "Before creating users, an administrator must set..." appear after the form, in red, with no link. They should come first and link to the exact field.
9. **Words the user must know.** "Simulation: nothing is created in Active Directory..." is drawn as a success (green) although it is a limitation. Names such as Memberships, Health, Compliance, Fields and Closets are not explained anywhere.
10. **Dates** use the browser format (mm/dd/yyyy) while the company language may be Spanish.

## By screen (priority: A first)

| Screen | Problem | Priority |
|---|---|---|
| Home | No first steps, uneven cards, empty values | A |
| Inventory settings | One page of 7,300 px, no way to find a provider | A |
| New user | 14 fields, a red blocker below the form, Review disabled without saying why | A |
| New notice | Blocker at the bottom, optional fields first | A |
| Checklist, Inspections | Empty first tab, setup hidden in other tabs | A |
| Network | Plain links, no button to connect | A |
| Printer PINs, Knowledge Base | Links beside the search, many filters | B |
| Notices list | Five filters and two dates before an empty list | B |
| Provisioning | Six tabs; Activity and Health are for administrators and sit beside daily work | B |

## Proposed order of work

1. Shared pieces: empty state with button, setup banner that links to the field, section list for settings, filter fold.
2. Home with first steps.
3. Daily-work screens of the four operations modules, then their settings.
4. Inventory settings split by provider.
5. Help: each module ships its own help pages and the Help module collects them. Written after the flows above are fixed.
