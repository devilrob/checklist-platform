# Network status

## How the screens are arranged

Written before the change, on 2026-12-25. What was asked: a design and a way of working as clear as Inventory, Checklist and Closet
inspections, with the same look in the whole application.

- **Now** is the first tab and answers one question: is anything wrong? One list holds everything that needs a look, switches and
  power together, the worst first: what is wrong in words, where, and since when. Three buttons above show all of it, only switches
  and firewalls, or only power, with how many are fine. When nothing is wrong it says so in one line.
- **A device opens beside the list**, here and in Devices: what is wrong, what to do, its readings, why it is watched, and the way
  to its page in LibreNMS. An administrator can stop watching it there, without looking up its ID for the settings.
- **Closets** has the temperature, humidity and battery of each closet, the worst first. One opens beside the list with its PDU and UPS.
  The place is the *Location* of the device in LibreNMS. Its name ("pdu-idf04m") is read only when that is empty or says just "IDF".
- **Devices** is the whole list with how each one is, and quick buttons: problems, switches, firewalls, power, not watched. A PDU or
  UPS that is read is *power*, not *not watched*.
- **History** has the last 30 days. A day opens beside the list with what had problems, from when to when.
- **Settings**: saving the connection tries it at once and says how many devices LibreNMS lists, or why it could not. The lists of
  names and patterns are folded: most companies never need them.

The buttons, filters, tabs and side panel come from `packages/ui`. A module does not draw its own.

## Faults found while reading it

- The last check was shown as good however old it was. With the background worker stopped, the screen and Home said *Healthy* for days.
- Saving the connection said *Saved* without trying it, and the word stayed while the form was being changed again.
- The days of the summary were those of the server's clock, not the company's time zone.
- The list of devices was cut at 500 without saying so, and called *not watched* the PDUs and UPSs whose readings it shows.
- A reading out of its limit did not say which limit.
- A refused setting named the field as the code does (`firewallPatterns.0`).

## Not done

- Temperatures are only in °F. Inspections have their own setting; one for the whole company would be better than another here.
