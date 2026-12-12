# AGENTS.md

Read this file and the `AGENTS.md` of the module you touch. Decisions live in `docs/adr/`.

## Layout

```
apps/      api (NestJS + Fastify)   web (React + Vite)   worker (jobs)
packages/  contracts  core  db  jobs  mailer  ui
modules/   one folder per business module
tools/     development scripts
```

## Rules

1. Every route declares `@Public()`, `@Authenticated()` or `@Permission()`. Undeclared routes are refused.
2. Every request that is not GET/HEAD/OPTIONS needs the CSRF header. GET never changes data.
3. Every business table has `org_id` (and `site_id` where it applies). Every query filters by the session's `org_id`.
4. Secrets go through the secret store. They are write-only in the API and never logged or audited.
5. Changes that matter are audited, with `requestId`.
6. No company names, domains, hosts, addresses or people in code, tests or docs. Use `example.com`.
7. A module imports `packages/*` only, never another module. Lint enforces it.
8. UI text goes through i18n, in English and Spanish.
9. Tests exercise behaviour. No assertions about source text.
10. No dead code, no empty placeholders.

## Work

- Branch and pull request; no direct commits to `main`.
- `pnpm check` must pass before a pull request.
- Schema change: edit the schema, run `pnpm --filter <package> db:generate`, commit the SQL. A migration must leave the previous
  version working (add before you remove, in two releases): a failed update returns to it, and so does a rollback.
- Releasing: version in `package.json`, a `## <version>` section in `CHANGELOG.md`, then `pnpm publish-release` (docs/operations.md).
- Production changes, releases and writes to external providers need the owner's explicit approval.

## Adding a module

Copy the shape of `modules/knowledge-base`: manifest (id, permissions, navigation), schema and
migrations, API, web pages, texts, tests, `AGENTS.md`. Register it in `apps/api/src/modules.ts`,
`apps/web/src/modules.tsx` and the root `tsconfig.json`. A V7 import goes in `apps/api/src/imports.ts`;
scheduled or queued work in `apps/worker/src/modules.ts`.
