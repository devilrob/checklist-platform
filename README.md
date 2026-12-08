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
