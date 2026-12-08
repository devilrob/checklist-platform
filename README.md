# Checklist Platform (V8)

IT operations platform. Node.js 26, NestJS, PostgreSQL, React.

## Develop

```
pnpm install
pnpm dev      # local PostgreSQL in ./data, API, worker and web
pnpm check    # build, types, lint, tests, browser flows
```

The first visit asks for the setup code written to `data/setup-code.txt`.

Rules for people and agents: `AGENTS.md`. Decisions: `docs/adr/`.

## Release tests and releases

`pnpm check` also packages a release and installs, updates and rolls it back. It needs PostgreSQL 18
command-line tools and WinSW 2.14.2; point to them in `.env.tools` (not committed):

```
PG_BIN=<folder with pg_dump.exe>
WINSW=<path to WinSW-x64.exe>
```

Installing and operating a server: `docs/operations.md`. A trial on a developer machine:
`tools/trial/trial.ps1`.
