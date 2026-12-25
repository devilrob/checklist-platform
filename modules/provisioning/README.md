# User provisioning

## How the screens are arranged

Written before the change, on 2026-12-25. What was asked: a design and a way of working as clear as the modules already
redesigned, with the same look in the whole application.

- **Now** is the first tab and answers one question: is there a new person whose account is not finished? A button for each one,
  what asks for a look first. The chosen one is worked on right below, as four steps with their state: account, Active Directory
  groups, Microsoft 365, password. Each step says what to do when it did not go well.
- **New user** goes in three steps: who it is, what they should have, check and create. What they should have is chosen in one
  of three ways: the same as another person, what people in the same role have, or by hand. Everything chosen is in one list
  beside the steps, where any of it can be taken out. What was typed stays when going to another screen, except passwords.
- **Groups of a person**: one box to find somebody by name, username or address. What can be changed comes first, what cannot
  is folded with the reason. Confirming a change opens beside the list, never at the end of the page.
- **History** has every request with search and quick buttons, the group changes, and for administrators all the activity. A
  request opens beside the list.
- **Settings** starts with how the connections are (before, *Health*), then each one with its own fields. Moving between
  sections keeps what was typed, and turning real changes on is confirmed.

Whether changes are real or a simulation is always said at the top. None of the safety rules in `AGENTS.md` changes.

The buttons, filters, tabs and steps come from `packages/ui`. A module does not draw its own.

## Faults found while reading it

- An account whose Microsoft 365 group failed was listed as *Created*, in green, with nothing pending.
- Cloud groups stay waiting without end when simulation is chosen again, and nothing said so.
- Emptying a field copied from another person (title, office, description) did not empty it: the server put it back, and the
  review did not show those fields.
- Copying from a person could not be undone, and needed their exact username.
- The organizational unit had to be typed as a full name, although the server could already search it.
- The temporary password is erased a day later, and no screen said so before.
- Why a cloud group waits was written in English whatever the language.
- Going to *Privileged groups* in Settings erased what had been typed in the other sections.
- Confirming a group change appeared at the end of the page, below every table.
- A refused value was named as the code names it (`defaultOu`).
- Times were shown in the browser's clock, not the company's.

## Not done

- What Active Directory, Microsoft 365 or Exchange answer when they refuse something is shown in their own words, in English.
- The temporary password is shown on the screen; it is not sent to anybody.
- An existing account is only looked at and its groups changed: disabling somebody who leaves is not part of this module.
