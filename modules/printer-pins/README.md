# Printer PINs

Rules the code must keep are in `AGENTS.md`. This file is the plan of the screens.

## The way of working

A PIN is of use when two things are done: the printers know it, and the person knows it. The screens are built on that.

- **Now** (`/printers`). What is left to do, in two tiles: people the printers do not know yet, and people who do not have their
  PIN yet. The chosen tile opens its list right below, everybody ticked, with one main button: download the file for HP, or email the
  PIN. An email that failed says why. "It is already done" takes somebody out when it was done in another way.
- After the file: load it in HP, then delete it, because it is not encrypted. It can be downloaded again from there: the same people, although they are no longer pending.
- **People** (`/printers/people`). Search, quick views (not in the printers, without their PIN, inactive) and the person beside the list:
  the PIN, the printers and the person as steps, then their data and their history. What is done to several people is above the list.
- **New person** (`/printers/new`). Who it is, and whether the PIN is emailed. The username is shown before creating.
- **History** (`/printers/history`). Everything that was done, in words, with search; and the trash.
- **Settings** (`/printers/settings`). Departments; printers and PIN; the email, drawn beside while it is written; people from a file.
- Home: how many people are left.

## How it is kept

`loaded_at` and `told_at` say when the printers and the person got what is current, in whatever way. A new PIN empties both. A change
of name, address or domain empties `loaded_at`, because it is in the file; a change of the HP permission set empties everybody's. `last_exported_at` and `last_emailed_at` stay as the record
of what this application did. People brought from V7 start from those two dates.

## Faults found while reading it

- Nothing said who was missing from the printers, or who had never received their PIN: only one person at a time could be looked at.
- Changing a name, an address or a domain left the printers with the old one, and nothing said so.
- A PIN replaced while the file was being made was marked as exported, although the file had the old one.
- A new person was "created" with an email that could never leave when the mail server was not set up; the reason was not shown.
- A word between `{{ }}` that does not exist was emailed as nothing, without a warning, and so was a template without the PIN.
- The history of a person showed internal names (`printer.pin.revealed`), and some reasons were always in English.
- Times followed the browser's clock, not the company's.
- A PIN that was shown stayed on the screen until somebody hid it.

## Not done

- What the printers hold is not read: this application only makes the file. Somebody deleted or made inactive here has to be removed there.
- The file is not encrypted: HP reads it as it is.
