# nest-supabase-react-tailwind-TEMPLATE — project instructions

Everything here was verified against the code in this repository, not copied from its docs.
Where the repo's own README or `docs/` contradicts this file, **this file is right** — the
contradictions are listed under "Docs that lie".

This is a **template**. The landmines below are documented, not scheduled: fixing one is a
deliberate change to this repo, and `IMPROVEMENT_PLAN.md` is the backlog that tracks them.

## Stack (verified)

npm workspaces monorepo, two workspaces plus a shared type directory.

| Part | What it actually is |
| --- | --- |
| `backend/` | NestJS 11, `@nestjs/config` + Joi env validation, global `api` prefix, global `ValidationPipe` |
| `frontend/` | React **19.1**, Vite 7, React Router 7, Tailwind **v4** (via `@tailwindcss/vite`), axios |
| `common/` | Supabase generated types, shared by both via the `@common/*` path alias |
| Data | Supabase JS client on both sides; no ORM, no migrations directory |

There is **no state-management library**. Both workspaces are tested: jest on the backend
(the Nest scaffolding defaults plus `supabase-auth.guard.spec.ts`, the surface #21 says to
cover first), vitest + Testing Library on the frontend (`ErrorBoundary.test.tsx` and
`api/axios.test.ts`). The two runners are deliberate, not drift — see Landmines.

## Commands that work

Run from the repo root unless noted.

| Do | Don't |
| --- | --- |
| `npm run dev` — both servers via concurrently | — |
| `npm run start:backend:dev` (root) or `npm run start:dev` inside `backend/` | `nest start` from the repo root — env resolution breaks, see Landmines |
| `npm run build` | — |
| `npm run lint:ci` — what CI runs: lint + type-check, both workspaces, then `lint:docs` | assuming `npm run lint` alone gates anything; several backend rules are `warn`, and only `--max-warnings 0` makes those fail |
| `npm run lint:docs` (markdownlint) — it fails the build on a broken in-page link fragment | expecting it to check relative _file_ links or external URLs; it does neither |
| `npm run lint:fix` to auto-fix | expecting `npm run lint` to fix anything — it is check-only on purpose, so CI cannot repair a problem and call it success |
| `npm test` from the root — backend (jest) **and** frontend (vitest) | `npx jest` from the root when you mean the whole suite — it delegates to the backend only |
| `npm run test:frontend`, or `test:frontend:watch` while working on a component | `vitest` from the repo root — the config it needs is `frontend/vite.config.ts` |
| `npm run test:backend:e2e` | pointing `.env.test` at a shared database — `backend/test/global-setup.ts` refuses any non-local Supabase host |
| `npm run openapi:generate` → `backend/openapi.json` (gitignored) | committing that file — a stale schema is the drift this was adopted to prevent |
| `npm run generate:types` after editing the `--project-id` placeholder | running it as-shipped — the script contains a literal `<your-project-id>` |
| `docker compose up --build` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` exported | expecting other exported variables to reach the backend container — compose uses the shell only to interpolate the file |
| rebuilding the frontend image after changing any `VITE_*` value | restarting the container and expecting the new value — they are compiled into the bundle |

CI (`.github/workflows/ci.yml`) runs `npm ci` → `lint:ci` → `test` → `build`, takes its Node
version from `.nvmrc`, and then asserts `backend/dist/main.js` exists — because the build can
exit 0 having emitted nothing.

**TypeScript is pinned at the root on purpose, and the pin is load-bearing for the tests.**
The root `package.json` declares `typescript` as a devDependency so all three positions resolve
to one hoisted 6.0.3 copy. Without it the root position is filled by whatever transitive
dependency wins — `@nestjs/schematics` pulls its own — and **ts-jest resolves TypeScript from
the root, not from `backend/`**. On 2026-08-08 an `npm dedupe` silently moved the root copy from
5.9.3 to 5.8.3 and every backend spec died with `Debug Failure.` inside ts-jest's transformer.
Do not remove the root `typescript` entry, and treat any change to it as a change to the test
toolchain.

`docs/monorepo-gotchas.md` covers much of the Landmines section below, indexed by **symptom**
rather than by rule — reach for it when something has already broken and the error message does
not name its cause. This file stays authoritative: where the two overlap, the rule here is the
one to obey, and a landmine fixed here must be removed from both.

## Landmines

**`common/` must contain no `.ts` file — only `supabase.types.d.ts`.** A regular `.ts` there is
pulled into the backend's tsc program from outside `src`, which moves the computed root
directory to the repo root and nests the whole emit (`dist/backend/src/main.js` instead of
`dist/main.js`), silently breaking `start:prod`. This was the shipped state until 2026-08-03.
`npm run generate:types` therefore generates a `.ts`, emits the declaration from it, and
deletes it again — do not "simplify" that script back to a single redirect, and do not pipe the
generator straight into a `.d.ts`: its `export const Constants = {…} as const` is a runtime
value, and an object initializer in a declaration file is `TS1254`.

**A fourth `rootDir` exists for the tests only.** `backend/tsconfig.spec.json` sets
`rootDir: "."` and is named by the ts-jest transform in `backend/package.json`. It is required:
ts-jest compiles specs one file at a time, so TypeScript 6 computes the "common source
directory" as that single file's folder and refuses to emit (`TS5011`). It cannot be solved in
`tsconfig.json` — `rootDir: ./src` there puts `test/**/*` outside the root (`TS6059`).

**Three files encode the backend output layout and they must move together:** `rootDir` in
`backend/tsconfig.build.json` (not `tsconfig.json` — pinning it there would put `test/**/*`
outside the root), `entryFile` in `backend/nest-cli.json`, and `start:prod` in
`backend/package.json`. Change one alone and dev keeps working while production start fails
with "Cannot find module".

**`types` in `backend/tsconfig.json` is an explicit list, so a new `@types/*` package is
invisible until it is added there — and deleting the list does not restore discovery.**
Modern TypeScript no longer auto-includes `@types`: with `types` absent the compiler includes
**nothing**, and the old "everything visible" behaviour is now spelled `"types": ["*"]`. So
removing the line does not widen the type set, it empties it — the specs fail with "Cannot
find name 'describe'" while `@types/jest` sits correctly installed at the repo root. A
`typeRoots` pointing straight at that directory does **not** help either; `typeRoots` only
selects where the wildcard looks. Verified 2026-08-08 on TypeScript 6.0.3. The types that do
appear without the list arrive transitively, via `/// <reference types="node" />` inside other
declaration files, which makes the gap look arbitrary.

**Pin TypeScript to the 6.x line — `latest` on npm is 7.x and this stack cannot build with
it.** TypeScript 7 ships only the `tsc` binary, with no programmatic Compiler API; `nest build`
fails with `tsBinary.getParsedCommandLineOfConfigFile is not a function`, and `ts-jest`
declares `"typescript": ">=4.3 <7"`. The code itself is 7-clean, so this is purely a toolchain
wait — see `IMPROVEMENT_PLAN.md` item #2.

**Routes are authenticated by default — `@Public()` is the only way out, and every use of it
needs a reason.** `SupabaseAuthGuard` is registered globally in
`backend/src/modules/app/app.module.ts`. Adding a controller without thinking about auth
yields a _protected_ route, which is the safe direction; the inverse ships open endpoints.
Today exactly one route is public: the root liveness handler.

**Identity comes from `@CurrentUser()` and nothing else.** Never read a caller's id from a
header, a body field or a query parameter — those are client-controlled, and binding a
resource to one is an impersonation hole. The frontend deliberately sends no `x-user-id`
header; do not add one back.

**Pick the right Supabase client — the names now mean what they say.** In
`backend/src/modules/supabase/supabase.service.ts`: `getAnonClient()` is the publishable-key
client and RLS evaluates it as the **anon** role; `getClientForUser(token)` acts as the caller
so `auth.uid()` resolves; `getAdminClient()` bypasses RLS entirely. The middle one is what
user-scoped reads need. (`getClient()` no longer exists — it was the anon client documented as
"respects RLS", which silently returned the wrong rows.)

**The post-login OAuth redirect points at a route that does not exist.**
`frontend/src/context/AuthProvider.tsx` sets `redirectTo: ${window.location.origin}/test-data`,
but `frontend/src/router/router.tsx` declares no `/test-data` route — only `/`, `/login`,
`/dashboard`, `/link-1`…`/link-3` and a catch-all. Sign-in currently works _by accident_: the
catch-all forwards to `/dashboard`. `/test-data` is the **backend** API path. Adding a real
frontend route by that name silently changes where every login lands.

**Four of the five methods in `frontend/src/api/services/testData.ts` call endpoints that do
not exist.** The service declares get-by-id, create, update and delete;
`backend/src/modules/test-data/test-data.controller.ts` implements only `@Get()`. The other
four 404 at runtime.

**Rate-limit tiers are named (`short` / `medium` / `long`).** A per-route
`@Throttle({ default: … })` therefore overrides _nothing_ and the route silently keeps the
global limits — override a tier by its name.

**OpenAPI depends on building with `nest build`.** The schema is inferred by the
`@nestjs/swagger` CLI plugin declared in `backend/nest-cli.json`, which is a Nest-CLI compiler
transformer. Switch the backend to plain `tsc` and the plugin stops running: the build stays
green and the generated schema quietly loses its inferred types and validation constraints.

**`npx jest` from the root runs the backend only — it is not the whole suite.** The two
workspaces use different runners: jest for the backend, vitest for the frontend (it reuses
`frontend/vite.config.ts`, so the `@common`/`@src` aliases need no second resolver). The root
`jest.config.js` delegates to the backend workspace and will not run a single frontend spec.
`npm test` at the root runs both, and that is the command CI uses — do not narrow it back.

**The frontend's vitest block lives in `frontend/vite.config.ts`, and `defineConfig` there
must come from `vitest/config`.** It is the same function widened with the `test` key;
importing it from `vite` makes that block a type error. `loadEnv` still comes from `vite` —
vitest 4 no longer re-exports it, and taking it from `vitest/config` fails at config-load
time rather than at type-check. Splitting the test settings into a separate
`vitest.config.ts` would silently drop every plugin and alias declared here.

**Providers must stay mounted while their children are.** `AuthProvider` and `ThemeProvider`
memoise their value and callbacks; do not add an early `return <Spinner/>` above the Provider
to gate on `loading`. Unmounting a Provider while consumers are still mounted produces the
intermittent "useAuth must be used within AuthProvider" crash. Render loading states inside
the tree.

**Jest sets `NODE_ENV=test` on its own when it is unset**, so a bare `jest` run does _not_
fall through to `.env.development` as the envFilePath expression suggests. Verified
2026-08-05 — worth knowing before "fixing" a bug that is not there.

**Env files live at the repo root and are found by a CWD-relative path, from both sides.**
`backend/src/modules/app/app.module.ts` loads `../.env.${NODE_ENV}` and
`frontend/vite.config.ts` sets `envDir: "../"` — each resolves "one level up from _its own
workspace directory_". Both are correct only when the process starts inside `backend/` or
`frontend/`. The root scripts use `npm --workspace`, which sets the CWD properly; a hand-run
`nest start` from the repo root looks for the env file outside the repository. There is no
plain `.env` — the filename always carries the `NODE_ENV` suffix, and `cross-env` in the
backend scripts is what sets it.

**A global exception filter suppresses Nest's own exception logging.**
`backend/src/common/filters/all-exceptions.filter.ts` therefore logs 5xx itself, with the
stack. If you replace or extend it, keep that logging — without it, production 500s produce a
tidy client response and no trace anywhere. Clients branch on the stable `errorCode` field it
emits, never on `message`.

**Tailwind v4: unlayered custom CSS beats every utility.** All utilities live in the
`utilities` cascade layer, and unlayered author CSS wins over layered CSS regardless of
specificity or source order. A plain `.foo { display: flex }` in `frontend/src/index.css`
silently defeats `hidden`/`lg:flex` on the same element. Author custom classes inside
`@layer components { … }` from the first line.

## Docs that lie

`README.md` and `docs/` predate the current code in these specific places. Trust the code.

**Re-check this table before trusting it — twice now the code moved to meet the docs rather than
the reverse.** Two rows were deleted on 2026-08-08 because they had become false: the README's
project structure lists `.github` and `backend/src/common`, and both now exist (CI landed with
plan item #7, the guards and filters with #15/#19). A stale accusation here is worse than none,
because it teaches the reader to distrust a document that is currently correct.

| Claim | Reality |
| --- | --- |
| README: "React 18+" | React 19.1.1 |
| README: "State Management: Redux Toolkit" | not installed; the line carries a TODO comment |
| `docs/environment_configuration_setup.md`: `start:prod` runs `node dist/main` | correct since 2026-08-03 — it was wrong when written, and the code moved to meet it |
| `.vscode/settings.json` sets `css.customData` to `.vscode/css-custom-data.json` | that file does not exist in the repo |

## Working conventions

**Supabase schema is not reproducible from this repo.** There is no `supabase/` directory and
no migrations. `common/supabase.types.d.ts` describes a single table, `test_table`, and both
`backend/src/modules/test-data/test-data.service.ts` and the health check in
`SupabaseService` query it by that name — so a fresh Supabase project needs that table created
by hand before the template runs green.

**The `@common/*` alias is declared in four files** and all four must agree when it moves:
`backend/tsconfig.json`, `frontend/tsconfig.json`, `frontend/tsconfig.app.json`, and the
`resolve.alias` block in `frontend/vite.config.ts`. The `tsconfigPaths` plugin in that same
Vite config is not a fifth declaration — it re-reads `tsconfig.app.json`.

**The nginx proxy location is `/api`, without a trailing slash, and that is load-bearing.**
`frontend/nginx.conf` fronts the backend; the app's liveness route is `/api` exactly, which
`location /api/` does not match. With the slash, that one request falls through to the SPA
fallback and answers 301 while every deeper path proxies correctly — the proxy looks healthy and
is not. Keep `proxy_pass http://backend:3000;` without a trailing path too, or the `/api` prefix
is stripped and the whole API 404s. Verified 2026-08-12 by running the stack.

**Never add `incremental: true` back to `backend/tsconfig.json`.** It looks like a free speed
win and it is not: `backend/nest-cli.json` sets `deleteOutDir: true`, so `dist/` is wiped
before each build while the `.tsbuildinfo` survives — tsc then concludes nothing changed,
emits no files, and exits 0. The symptom is a green build with an empty `dist/`, and it only
appears on the _second_ build, so it never shows up in a clean CI run. Observed on 2026-08-03.

**Keep `IMPROVEMENT_PLAN.md` in sync when a landmine is actually fixed** — flip the item's
status there and delete the corresponding entry from this file. A landmine documented here
after it has been fixed is worse than one never documented.
