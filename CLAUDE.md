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

There is **no state-management library** and **no test suite beyond a default spec** —
`backend/src/modules/app/app.controller.spec.ts` and `backend/test/app.e2e-spec.ts` are the
Nest scaffolding defaults.

## Commands that work

Run from the repo root unless noted.

| Do | Don't |
| --- | --- |
| `npm run dev` — both servers via concurrently | — |
| `npm run start:backend:dev` (root) or `npm run start:dev` inside `backend/` | `nest start` from the repo root — env resolution breaks, see Landmines |
| `npm run build` | — |
| `npm run lint:ci` — what CI runs: lint + type-check, both workspaces | assuming `npm run lint` alone gates anything; several backend rules are `warn`, and only `--max-warnings 0` makes those fail |
| `npm run lint:fix` to auto-fix | expecting `npm run lint` to fix anything — it is check-only on purpose, so CI cannot repair a problem and call it success |
| `npm test` or `npx jest` from the root — `jest.config.js` delegates to the backend | — |
| `npm run generate:types` after editing the `--project-id` placeholder | running it as-shipped — the script contains a literal `<your-project-id>` |

CI (`.github/workflows/ci.yml`) runs `npm ci` → `lint:ci` → `test` → `build`, takes its Node
version from `.nvmrc`, and then asserts `backend/dist/main.js` exists — because the build can
exit 0 having emitted nothing.

**`npx tsc -v` from the repo root reports 5.9.3, which is not the version your code compiles
with.** Both workspaces declare TypeScript 6.x and get their own copy under
`<workspace>/node_modules`; the 5.9.3 at the root is pulled in by `@nestjs/schematics` for its
own use. Everything that matters — `nest build`, `ts-jest`, `typescript-eslint` — resolves from
the workspace and gets 6.x. To check a real version, scope it:
`npx --workspace backend tsc -v`.

## Landmines

**`common/` must contain no `.ts` file — only `supabase.types.d.ts`.** A regular `.ts` there is
pulled into the backend's tsc program from outside `src`, which moves the computed root
directory to the repo root and nests the whole emit (`dist/backend/src/main.js` instead of
`dist/main.js`), silently breaking `start:prod`. This was the shipped state until 2026-08-03.
`npm run generate:types` therefore generates a `.ts`, emits the declaration from it, and
deletes it again — do not "simplify" that script back to a single redirect, and do not pipe the
generator straight into a `.d.ts`: its `export const Constants = {…} as const` is a runtime
value, and an object initializer in a declaration file is `TS1254`.

**Three files encode the backend output layout and they must move together:** `rootDir` in
`backend/tsconfig.build.json` (not `tsconfig.json` — pinning it there would put `test/**/*`
outside the root), `entryFile` in `backend/nest-cli.json`, and `start:prod` in
`backend/package.json`. Change one alone and dev keeps working while production start fails
with "Cannot find module".

**`types` in `backend/tsconfig.json` is an explicit list, so a new `@types/*` package is
invisible until it is added there.** It has to be explicit: the two workspaces pin different
`@types/node` majors, so npm keeps a backend-local `node_modules/@types` that shadows the
hoisted ones, and automatic discovery then misses `@types/jest` entirely under TypeScript 7.
A `typeRoots` naming both directories does **not** fix it.

**Pin TypeScript to the 6.x line — `latest` on npm is 7.x and this stack cannot build with
it.** TypeScript 7 ships only the `tsc` binary, with no programmatic Compiler API; `nest build`
fails with `tsBinary.getParsedCommandLineOfConfigFile is not a function`, and `ts-jest`
declares `"typescript": ">=4.3 <7"`. The code itself is 7-clean, so this is purely a toolchain
wait — see `IMPROVEMENT_PLAN.md` item #2.

**The backend has no authentication of any kind.** There is no guard, no `canActivate`, no JWT
verification anywhere in `backend/src` — the only occurrence of the word Authorization is the
CORS `allowedHeaders` list in `backend/src/main.ts`. Every route is open to anyone who can
reach the port. Do not assume a route is protected because the frontend hides it.

**`frontend/src/api/axios.ts` sends the caller's identity as a client-controlled header.** The
request interceptor reads `userId` from `localStorage` and attaches it as `x-user-id`. Nothing
on the backend reads it today, which is the only reason this is not currently an
impersonation hole — the moment a handler trusts that header, any HTTP client can be any user.
Derive identity from a verified token, never from this header.

**`SupabaseService.getClient()` does not do what its docstring says.** In
`backend/src/modules/supabase/supabase.service.ts` it is documented as "respects RLS policies /
use this for user-scoped operations", but it is built from the publishable key with no
per-request `Authorization` header, so RLS evaluates it as the **anonymous** role, not as the
calling user. Queries silently return the anon-visible rows rather than the caller's.

**`getAuthToken()` parses a JWT with no error handling, inside the request interceptor.**
`frontend/src/api/axios.ts` does `JSON.parse(atob(payloadBase64))` on the cached token. One
malformed or truncated cached token makes every outgoing API call throw, and the failure
surfaces far from its cause.

**The post-login OAuth redirect points at a route that does not exist.**
`frontend/src/context/AuthProvider.tsx` sets `redirectTo: ${window.location.origin}/test-data`,
but `frontend/src/router/router.tsx` declares no `/test-data` route — only `/`, `/login`,
`/dashboard`, `/link-1`…`/link-3` and a catch-all. Sign-in currently works *by accident*: the
catch-all forwards to `/dashboard`. `/test-data` is the **backend** API path. Adding a real
frontend route by that name silently changes where every login lands.

**Four of the five methods in `frontend/src/api/services/testData.ts` call endpoints that do
not exist.** The service declares get-by-id, create, update and delete;
`backend/src/modules/test-data/test-data.controller.ts` implements only `@Get()`. The other
four 404 at runtime.

**Env files live at the repo root and are found by a CWD-relative path, from both sides.**
`backend/src/modules/app/app.module.ts` loads `../.env.${NODE_ENV}` and
`frontend/vite.config.ts` sets `envDir: "../"` — each resolves "one level up from *its own
workspace directory*". Both are correct only when the process starts inside `backend/` or
`frontend/`. The root scripts use `npm --workspace`, which sets the CWD properly; a hand-run
`nest start` from the repo root looks for the env file outside the repository. There is no
plain `.env` — the filename always carries the `NODE_ENV` suffix, and `cross-env` in the
backend scripts is what sets it.

**The lint is weaker than the compiler here.** Both workspaces now compile under full `strict`
with `noUnusedLocals` / `noUnusedParameters`, but in `backend/eslint.config.mjs`
`no-floating-promises` and the whole `no-unsafe-*` family are still `warn` — so an unhandled
promise rejection, which terminates the process on modern Node, ships past a green-looking
lint. Plan item #18.

**Tailwind v4: unlayered custom CSS beats every utility.** All utilities live in the
`utilities` cascade layer, and unlayered author CSS wins over layered CSS regardless of
specificity or source order. A plain `.foo { display: flex }` in `frontend/src/index.css`
silently defeats `hidden`/`lg:flex` on the same element. Author custom classes inside
`@layer components { … }` from the first line.

## Docs that lie

`README.md` and `docs/` predate the current code in these specific places. Trust the code.

| Claim | Reality |
| --- | --- |
| README: "React 18+" | React 19.1.1 |
| README: "State Management: Redux Toolkit" | not installed; the line carries a TODO comment |
| README: project structure lists `.github` | no `.github` directory exists — there is no CI |
| README: backend has `src/common` | it does not; `backend/src` holds only `main.ts` and `modules/` |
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

**Never add `incremental: true` back to `backend/tsconfig.json`.** It looks like a free speed
win and it is not: `backend/nest-cli.json` sets `deleteOutDir: true`, so `dist/` is wiped
before each build while the `.tsbuildinfo` survives — tsc then concludes nothing changed,
emits no files, and exits 0. The symptom is a green build with an empty `dist/`, and it only
appears on the *second* build, so it never shows up in a clean CI run. Observed on 2026-08-03.

**Keep `IMPROVEMENT_PLAN.md` in sync when a landmine is actually fixed** — flip the item's
status there and delete the corresponding entry from this file. A landmine documented here
after it has been fixed is worse than one never documented.
