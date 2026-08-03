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
| `npm run lint` | — |
| `npm run test:backend` | `npx jest` from the repo root — Jest config lives only in `backend/package.json`, so the root finds none |
| `npm run generate:types` after editing the `--project-id` placeholder | running it as-shipped — the script contains a literal `<your-project-id>` |

`npm run test` at the root is the npm default stub and exits 1 by design.

## Landmines

**`common/` ships two divergent copies of the Supabase types, and the one that loses is the
one people edit.** `common/supabase.types.ts` and `common/supabase.types.d.ts` both exist and
their contents differ (the `.d.ts` is a flattened, older emit). Both workspaces import
`@common/supabase.types`; TypeScript resolves `.ts` before `.d.ts`, so the `.ts` always wins
and the `.d.ts` is dead weight that greps find first. `npm run generate:types` writes only the
`.ts`, so every regeneration widens the gap. Nothing errors at any point.

**That stray `.ts` is also why the backend build output is nested, and three files encode the
nesting independently.** `backend/tsconfig.json` includes `../common/**/*`, which pulls a
compiled source from outside `src` into the program; tsc therefore computes the common source
directory as the repo root and emits `dist/backend/main.js` instead of `dist/main.js`. Two
other files are pinned to that shape: `backend/nest-cli.json` sets
`entryFile: "backend/src/main"`, and `start:prod` in `backend/package.json` runs
`node dist/backend/main`. Change any one of the three alone and production start fails with
"Cannot find module" while dev keeps working.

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

**Backend and frontend do not compile under the same strictness, and the lax side is the
server.** `frontend/tsconfig.app.json` runs full `strict` plus `noUnusedLocals` /
`noUnusedParameters`; `backend/tsconfig.json` sets only `strictNullChecks` with
`noImplicitAny: false`. In `backend/eslint.config.mjs`, `no-floating-promises` and the whole
`no-unsafe-*` family are `warn`, so an unhandled promise rejection — which terminates the
process on modern Node — ships past a green-looking lint.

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
| `docs/environment_configuration_setup.md`: `start:prod` runs `node dist/main` | it runs `node dist/backend/main` — see the nesting landmine |
| `.vscode/settings.json` sets `css.customData` to `.vscode/css-custom-data.json` | that file does not exist in the repo |

## Working conventions

**Supabase schema is not reproducible from this repo.** There is no `supabase/` directory and
no migrations. `common/supabase.types.ts` describes a single table, `test_table`, and both
`backend/src/modules/test-data/test-data.service.ts` and the health check in
`SupabaseService` query it by that name — so a fresh Supabase project needs that table created
by hand before the template runs green.

**The `@common/*` alias is configured in four places** and all four must agree when it moves:
`backend/tsconfig.json`, `frontend/tsconfig.app.json`, the `resolve.alias` block and the
`tsconfigPaths` plugin in `frontend/vite.config.ts`.

**Keep `IMPROVEMENT_PLAN.md` in sync when a landmine is actually fixed** — flip the item's
status there and delete the corresponding entry from this file. A landmine documented here
after it has been fixed is worse than one never documented.
