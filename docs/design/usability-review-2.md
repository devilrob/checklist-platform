# Usability review 2 (with example data)

Second walk, after the first round of fixes. It ran the end-to-end test data (a template and a sent checklist, a closet and an inspection, a notice, a finding, one directory upload) and took full-page captures of 26 screens at 1280 px, as an administrator. Nothing was run against real systems.

## Better than the first round

- Home lists the three core steps and those of each module, marks done ones, and the summary tiles have one height.
- Operations modules open on the daily action and keep settings in their own tab; Inventory settings are five sections.
- Help is in the menu, every screen links to its topic, and the list follows the menu order.

## Still to improve

1. **Dates in pickers** read `mm/dd/yyyy` whatever the language of the company: they are native inputs, so the operating system decides. A custom picker would be needed.
2. **Inventory, Devices**: the report downloads were plain underlined text under a heading that repeats the page title (downloads are now buttons; the heading stays).
3. **Notices list**: "Select the 1 listed" appears without saying why (it is for bulk actions that only show once something is ticked).
4. **Checklist history**: "Archive and delete" sits under the list for everyone with the right; its button looks disabled until a date is chosen, which does not say what is missing.
5. **Not covered**: phone view of the module screens, screens for people without the administrator role, reports with real data, long lists (hundreds of rows), and dark mode.

## Dark mode and phone (26 screens each)

Captured with the same data; dark at 1280 px, phone at 390 px. No screen is wider than the phone (checked by script on every route).

- **Dark mode**: text, badges, tabs, cards and form fields stay readable on the screens looked at (Inventory, checklist templates). The others were captured but not all looked at.
- **Phone, Inventory devices**: the table scrolls sideways and the key column, "Missing", is cut off at the right edge; on a phone the list should show each device as a card with what it lacks.
- **System status**: module names appear as ids (`knowledge-base`, `printer-pins`) and recent activity shows action codes (`notifications.link.revoked`); both should read as plain words.
- **Not covered**: the rest of the phone captures by eye, non-administrator screens, real data, long lists.

## Operator and viewer (19 screens each, opened by address)

Accounts made from Accounts and roles; both had to choose their own password first (works). Menus and tabs follow the role: a viewer sees Network status, Daily checklist, Closet inspections, Help, Knowledge Base and Security; an operator also notices, provisioning, printers and inventory.

- **Menus are right; pages opened by address are not guarded.** An operator who types `/checklist/templates` or `/inventory/settings` sees the whole editor with its Save button, and the server refuses only when saving. A viewer on `/configuration/accounts` sees empty tables and "It did not work". Fixed here: the message now says the account is not allowed (all modules and the core). Still to do: each page declares the permission it needs and shows a "no access" screen instead of the form.
- **Not covered**: dark mode and phone for these roles, real data, the audit screen for each role.

Update: pages now declare the permission they need (`needs` in each module's `web.tsx`, the module's menu permission by default; core pages use the menu list) and show a "No access" screen otherwise. Checked by the same operator/viewer walk: 19 routes each, restricted ones show "No access". A test checks that every `needs` is a permission the module declares.

## Operator and viewer on a phone and in dark mode

Every route each role may open (15 for the operator, 8 for the viewer), captured at 390 px and in dark mode at 1280 px; none is wider than the phone. Found and fixed: the Knowledge Base tab "Lists, files and trash" led an operator to "No access" (writers have their file library there), and the article excerpt dropped ">" and "-" from inside the text. Left: a viewer opening Daily checklist or Closet inspections lands on a note saying the role cannot send, with History one click away.
