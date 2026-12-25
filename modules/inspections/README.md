# Closet inspections

## How the screens are arranged

Written before the change, on 2026-12-25. What was asked: a design and a way of working as clear as Inventory and Checklist, with
the same look in the whole application.

- **Today** is the first tab. The closets the rotation asks for today are buttons with their state (late, to do, started, sent), and
  the first one to do is already open. Closets with a draft of one's own, or already inspected today, are there too. Any other
  closet is chosen from one list, grouped by floor, with how long each has waited.
- **Inspecting** keeps the points on the left, with what the PDU and UPS read now above them, and three steps on the right: answer,
  photos, send. *Use the readings* fills in the points that follow a reading and are still empty; it is pressed by the person,
  never done alone.
- **Inspected already today** says who and when, with the report, before offering another one.
- **History** opens an inspection beside the list and shows what was answered in each row. The address `/inspections/history/<id>`
  stays, for what is shown after sending. Quick periods are buttons; the other filters are folded.
- **Calendar** (before, *Overdue*) puts the month beside the closets, the one that has waited longest first, and says which closets
  come next. The comparison over any period is folded.
- **Closets** is a list; one opens beside it. After adding one the form stays ready for the next.
- **Points** (before, *Inspection fields*) is a list; one opens with its answers on the left and its name and rules on the right.
- In Spanish the word is always *closet*; the help said *armario*.

The steps, buttons, filters and side panel come from `packages/ui` (`patterns.tsx`). A module does not draw its own.

## Faults found while reading it

- Going to another closet before the draft was saved lost what was just typed, and coming back showed the first draft read, not the last.
- A draft saved while the inspection was being sent came back afterwards as work to do.
- "See that inspection" never appeared: the browser dropped which one it was.
- A reading was shown without its unit, and in °F with the setting in °C.
- The date shortcuts of History used the day of the browser, not the company's.
- The help said that a reading out of range asks for a note, and that only one inspection a day is kept. Neither is so.

## Not done

- Choosing the order of the points. They keep the order in which they were added.
