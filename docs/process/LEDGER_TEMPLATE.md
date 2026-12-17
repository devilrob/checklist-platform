# Ledger template

Copy this to `docs/parity/<module>-ledger.md` (or run `node tools/ledger.mjs scan`, which creates it). Keep the table headers
exactly: the tool reads them. Process: `PORTING.md`.

```markdown
# Function ledger: <module>

Process: docs/process/PORTING.md. Verify with `node tools/ledger.mjs check <this file>`.

## Files

| File | Lines | Read ranges | State |
|---|---|---|---|
| inventory-master/backend/module.js | 4578 | 1-900,901-1800,1801-4578 | read |

## Functions

| ID | V7 (file:line) | What it does | Decision | Approved | V8 | Test | Status |
|---|---|---|---|---|---|---|---|
| IM-014 | inventory-master/backend/module.js:1203 | `syncGreenbone`: lee tareas y el último reporte de cada una; falla si faltan más del 1 % de resultados | improve | yes | modules/inventory/src/sync.ts | IM-014 refuses a report that stops short | tested |
```

## Writing a row

- **What it does:** in Spanish, concrete: inputs, outputs, side effects, errors, limits, security checks, settings,
  storage, callers. Start with the function name in backticks. A row that only has the name is not `read`.
- **Decision:** `keep` (same behaviour), `improve` (same purpose, better way: say how in What it does or after a `;`),
  `platform` (moves to the shared platform ledger), `drop` (not ported).
- **Approved:** `yes` only after the owner answered for that row.
- **V8:** path of the code, relative to the repository.
- **Test:** the name of the test, which starts with the row id.
- A behaviour the scan missed gets a new row with the next id and V7 location `file:line`.

## Platform ledger

Things every module needs (permissions by group, organizations, search, notifications, charts, TOTP, audit viewer) are rows of
`docs/parity/platform-ledger.md`, with the module rows that depend on them noted in What it does.
