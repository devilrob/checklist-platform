# Checklist

## How the screens are arranged

Written before the change, on 2026-12-23. What was asked: call it *Checklist* (it can be set for every day, for some days or
for when it is needed, so *Daily* was wrong), make the work easier to follow, and look the same as every other module.

- **Today** is the first tab. Each checklist is a button with its state: late, to do, started, sent, not due today. The one
  most urgent opens by itself. It is chosen once: a state that changes behind never takes away what is being filled in.
- **Filling in** keeps the points on the left and three steps on the right, always in view: answer, add evidence, send. The one
  to do now is marked. There is no "mark all as OK": each point is answered by someone who looked.
- **Sent already today** says who sent it and when, with the report, before offering to fill it in again.
- **History** opens a checklist beside the list (over it on a narrow screen). The address `/checklist/history/<id>` stays, for
  what is shown after sending.
- **Calendar** shows the checklists side by side; a day that was sent leads to it.
- **Templates** is a list; one opens with its points on the left and its name and days on the right. Days are chosen as every
  day, Monday to Friday, chosen days, or only when needed. Minutes and link of a point are folded. One can be deleted: its
  drafts go with it, and what was sent stays in the history with its report.
- **Archive and delete** is in Settings, away from daily work.

The steps, the buttons with an icon, the round filters and the side panel come from `packages/ui` (`patterns.tsx`) and are the
same ones Inventory uses. A module does not draw its own.

## Not done

- A checklist that is due once a month or every two weeks. The schedule knows days of the week only.
