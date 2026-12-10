# 0011: Communications, second delivery, part two: membership review

2026-12-10. The owner approved real removals from Membership Review ("bajas reales") with the same protections as V7.

## What changed from V7

- One classifier decides removability for Active Directory and Microsoft 365 (U3, F10, F11). Ambiguity blocks.
- Reads are shown from a five-minute store with the time they were read, and can be read again at once.
- A change asks for the person's own password again, with attempts counted (F15), instead of a separate step-up service.
- The attempt is recorded before the write and settled by reading again: applied, failed or uncertain (U20).
- Simulation mode records the change and writes nothing.

## Deferred

- Exchange and shared mailbox reads and the scheduled sync in the Windows worker (F12).
- Adding to Microsoft 365 groups by hand; it is only done by the creation queue.
- Nothing was run against a real Active Directory or Microsoft 365.
