# AGENTS.md

Guidance for coding agents (and humans) working in this repository. The README covers the
product and setup in more depth; this file is the short list of things you need to work
safely and verify your changes.

## Project shape

- `app/`, `components/`, `hooks/`, `lib/`: Next.js 16 (App Router, React 19, TypeScript,
  Tailwind 4, shadcn/ui). Every page is a client component that loads data through a hook
  in `hooks/`.
- `backend/`: Spring Boot 4 / Java 21 REST API on port 8080, SQLite file `backend/app.db`.
  Controllers in `controller/`, JPA entities in `model/`, Spring Data repositories in
  `repository/`.
- `scripts/seed-database.py`: deterministic seeder that (re)creates `backend/app.db`.
- `__tests__/`: Vitest + Testing Library. `e2e/`: Playwright UI and API tests.
  `backend/src/test/`: JUnit 5 + MockMvc.

The Next.js dev server proxies `/api/*` to `BACKEND_URL` (default `http://localhost:8080`),
so frontend code always calls relative `/api/...` URLs.

After editing `next.config.ts` or `package.json`, stop and restart `pnpm dev` yourself. Next.js
restarts automatically, but in 16.3.5 that in-place restart stops applying `allowedDevOrigins`,
and pages opened via `127.0.0.1` stay stuck on their loading state.

## Setup

```bash
pnpm run setup        # NOT `pnpm setup` (that is a pnpm built-in and does nothing here)
pnpm dev              # frontend :3000 + backend :8080
```

Requires Node 22+, pnpm 10 (`corepack enable`), Java 21 on `PATH` or `JAVA_HOME`, and
Python 3.10+. The dev container in `.devcontainer/` provides all of them. Backend tests do not
need the seeded database (they use in-memory SQLite); the running app and `pnpm test:e2e` do.

## Verify every change

Run what CI runs before you consider a change done:

| Changed            | Commands                                                                            |
| ------------------ | ----------------------------------------------------------------------------------- |
| Frontend           | `pnpm lint`, `pnpm format:check`, `pnpm test:frontend:coverage`, `pnpm build`       |
| Backend            | `pnpm format:check`, `pnpm lint:backend`, `pnpm test:backend`, `pnpm build:backend` |
| API or UI behavior | also `pnpm test:e2e` (starts or reuses both dev servers)                            |

Fix formatting with `pnpm format` (Prettier + Spotless). `pnpm build:backend` runs every
Gradle check (Spotless, SpotBugs, PMD on main and test code, tests), so it is the closest
local match to the backend CI job.

For UI changes, open the affected pages in a browser and use the feature; unit tests do not
prove a page renders with real data.

Also run `pnpm check:quality` for source or dependency changes. Knip checks unused files,
exports and dependencies; generated shadcn primitives are exempt from file/export checks,
not dependency checks. jscpd scans frontend and backend production code (excluding generated
primitives), caps duplication at 3%, and rejects new clones against `.jscpd-baseline.json`.
The baseline records seven existing clones; do not regenerate it merely to pass CI.

`pnpm lint` enforces a maximum cyclomatic complexity of 20 and 400 non-blank,
non-comment lines per frontend source file. Generated shadcn primitives are excluded.
Import boundaries keep `lib/` independent of hooks/components/pages, hooks independent
of components/pages, and components independent of pages. Alias and relative imports
are checked; page-level `useEffect` restrictions still apply.

`pnpm check:debt` requires an issue reference (`#123`, `TEAM-123`, or a GitHub issue
URL) on TODO/FIXME/XXX comment markers in frontend, backend, and script sources,
including tests. Generated primitives are exempt. Run it through `pnpm check:quality`,
which also tests the lint rules and debt scanner.

The pnpm workspace includes the frontend at the root and a thin Gradle task adapter
in `backend/package.json`. `pnpm check:all` runs each project's `check:project` serially,
including both builds and coverage gates. It needs Java 21 as well as Node.
Use `pnpm --filter @telecom/backend test` for backend-only workspace tasks.

Backend list queries explicitly fetch to-one associations through entity graphs.
`ListQueryCountTest` clears the persistence context between queries and checks actual
response mapping for the seven list paths and the dashboard's active-customer query:
at most two SQL statements (data plus count), no secondary entity fetches, even with
distinct related customers/plans and missing optional links.

Coverage gates are global: frontend statements/functions/lines >=95%, branches >=90%;
backend lines >=90%, branches >=70%. The existing generated UI coverage exclusion remains.
`pnpm test:backend:coverage` and `pnpm build:backend` enforce the backend gates.

After dependency or setup changes, run `pnpm test:security` and `pnpm check:cves`
(requires Java 21 and `pnpm setup:python`). The `Dependency CVEs` CI job audits the
npm lockfile, resolved Maven runtime/test artifacts, and installed Python packages,
including pip. Findings and incomplete/network-failed scans fail the check; reports
are saved under `test-results/security/`. See `docs/github-security.md` for scope.
Python setup upgrades pip from a hash-checked wheel before installing hash-checked
application requirements. It does not recreate or seed the application database.

Dependabot waits seven days for version updates in every ecosystem. Security updates are
not delayed by the cooldown. See `docs/github-security.md` for required GitHub settings.

## Conventions

- **API field naming:** request bodies are camelCase (`firstName`, `planId`), response bodies
  are snake_case (`first_name`, `plan_id`). Keep it that way. Two envelopes are the
  exceptions: paged responses (`/api/tickets`, `/api/usage`) wrap rows in `content` with
  camelCase `totalPages`, `totalElements`, and `hasNext`, and error bodies carry `requestId`.
- **Frontend types are hand-written** in `hooks/use-*.ts`. If you change a response or
  request shape, update the hook type, the backend record, and `e2e/api-contract.spec.ts`.
  For response types, that spec fails to type-check when a hook type and its field list drift
  apart, and fails at runtime when the API returns different fields. Request types are only
  checked by sending them and asserting the saved values, so add a round-trip assertion for
  any new request field.
- **Pages must not import `useEffect`** (ESLint enforces it). Put data fetching and side
  effects in `hooks/`.
- **No `alert`/`confirm`/`prompt`**: use `AlertDialog`/`Dialog` from `components/ui/`.
- `components/ui/` is generated shadcn/ui code; change it only when necessary. It is
  excluded from coverage.
- Use `createLogger("<context>")` from `lib/logger.ts` in hooks for failures and key fetches.
  Never log names, emails, or phone numbers.
- Format money with the shared helpers in `lib/` rather than hand-building `$` strings.
- Commits must follow Conventional Commits (`feat:`, `fix(api):`, `chore:`, ...). The
  `commit-msg` hook rejects anything else. The `pre-commit` hook formats staged files.

## Data and safety

- All data is generated. Never add real customer data, and never commit `backend/app.db`
  or `.env*` files other than `.env.example`.
- `pnpm reset:db` restores the seeded database if a test or manual check changed it.
- The API is unauthenticated by design (local demo only). Do not expose it publicly.

## Debugging

- **Logs:** the backend logs ECS JSON to the console by default. Set `LOG_FORMAT=` (empty)
  for plain-text lines, or `LOG_FORMAT=logstash` / `gelf` for other structured formats.
  Every log line carries a `requestId`.
- **Request IDs:** every response has an `X-Request-Id` header (an incoming one is reused if
  it is safe, otherwise a UUID is generated). Search the backend log for that ID to see
  everything one request did.
- **Errors:** API errors are RFC 9457 `application/problem+json` bodies with `title`,
  `status`, `detail`, `instance`, `requestId`, and `errors[]` (`field`, `message`) for
  validation failures. Validation, malformed JSON, bad enum values, and bad parameter types
  return 400; constraint conflicts (e.g. duplicate email) return 409; unknown IDs return 404
  with an empty body; unexpected failures return 500 with a generic message and are logged
  with a stack trace.
- **Health and metrics:** `GET /api/health` (used by the UI and Playwright),
  `/actuator/health`, `/actuator/info`, `/actuator/metrics`.
- **API docs:** Swagger UI at `http://localhost:8080/swagger-ui.html`, OpenAPI JSON at
  `/v3/api-docs`.
- **Frontend:** `lib/logger.ts` logs to the browser console (debug/info only in development).
- **Database:** `sqlite3 backend/app.db` to inspect data directly; `pnpm reset:db` to restore it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
