# Interface review (2026-12-19)

Seen on 18 screens at 1366 px with the build of that day (`main` after PR 111). Nothing here has been changed yet:
the rules in the last section need the owner's approval first.

## What is inconsistent

**Whole app**
1. **Menu icons say nothing.** One icon per group: all six Operations entries share the same list icon, all eight Configuration entries share the same sliders icon. They add noise without helping to tell entries apart.
2. **Side controls.** Language, light/dark and sign out are three large stacked buttons under the menu. "Light or dark" names the toggle, not the action; the person's name is a bare label above them.
3. **Left edge.** Page content starts about 100 px in from the menu while the footer starts at the menu edge: content and footer do not line up.
4. **Tabs are underlined links.** Inventory (Devices, Notes, Vulnerabilities, Settings) and Network (Devices, Settings) look like text links, with no sign of the current tab.
5. **Links used as buttons.** "Choose a file", "Upload export" are underlined text; "Remove this upload" and "Download the Excel report" are real buttons. Same kind of action, three looks.
6. **Footer** shows the version on every page and again inside System status.
7. **Page order differs.** Some pages open with a summary, others with a form, others with a table; the primary action sits in a different place on each.

**Inventory**
- The upload cards have different heights depending on their text; the seventh sits alone on its row.
- Uploads, Reports and Devices stack with the same weight, so the page reads as one long list. The most used part (the device table and its numbers) is last.
- Technical text is shown to everyone: "The file needs a column named: asset / device name, ..." in every empty card.
- Six figures and five filters sit in a row with no grouping.

**System status**
- Alerts and the alert email form share one card; "State of the installation" and "This installation" are two cards with overlapping facts (version twice).
- System health lists module ids as written in code (`knowledge-base`, `printer-pins`) instead of the menu names.
- One long page: the first thing you need (is everything fine?) is a thin red line at the top, and the rest follows without order.

**Security**
- The card called "Two-step verification for everyone" also holds the inactivity limit, which is not about two-step.
- The directory form is 9 full-width fields in one column, though most values are short (port, connection type).
- A person's own two-step setup and the company's rules are mixed on one page without a separation.

**Accounts**
- Four cards in a row with equal weight: the table, a password reset, a new account and open sessions. "Set temporary password" and "Add account" repeat the same fields.
- The session device is shown as the raw browser string, 3 lines long.

## Proposed rules (to approve)

1. **One page layout.** Title, then a row of actions on the right, then content. Content is aligned to the menu edge and has a readable maximum width; tables may use the full width.
2. **Real tabs** (current one marked) wherever a module has sub-pages, and the same component in every module.
3. **One look per action.** Primary action is a filled button, everything else outlined; "choose a file" is a button too. Links are only for going somewhere.
4. **One card** with a title and, when it has several parts, sub-headings; no cards inside cards. Related cards in a two-column grid with equal height.
5. **Menu icons** one per entry (not per group), a plain neutral style; language, theme and sign out move to a small account menu at the bottom.
6. **Settings forms** use a two-column grid for short fields, full width only for long ones, and a Save bar at the end of the card.
7. **Names for people.** Never show ids or raw text from code or browsers: use menu names, and a readable device ("Windows · Edge").
8. **Order on dashboards.** Verdict first (everything fine / needs attention), then the numbers, then the detail.

## How it would be done

Order: shared components first (page, tabs, card, action bar, menu), then screens, Inventory first, then System status,
Security, Accounts, and the rest. After each batch a screenshot before and after, and the phone check (390 px) stays green.
No behaviour changes; text changes only where listed above.
