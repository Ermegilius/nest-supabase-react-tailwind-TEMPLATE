# Improvement plan

Lessons distilled from real projects built on (or alongside) this template. Each item
records the problem that actually surfaced during a build, the concrete change for this
template, and a rough effort estimate.

Four waves so far:

- **Wave 1 (#1–#14)** — **url-checker** (a NestJS + React/Vite + Tailwind app): build & DX
  papercuts, missing infrastructure.
- **Wave 2 (#15–#30)** — a much larger multi-tenant production platform
  (NestJS + TypeORM + React; kept anonymous, referred to below as **the wave-2 project**):
  a full security/robustness audit (60+ backend, 30 frontend findings) distilled down to
  what generalizes to this stack.
- **Wave 3 (#31–#38)** — the same wave-2 project re-read on **2026-08-03**, months after the
  audit, to see which recommendations it actually shipped. See
  [Wave 3](#wave-3--what-the-wave-2-project-actually-shipped-re-checked-2026-08-03); it
  corrects four earlier items and adds eight new ones.
- **Wave 4 (#39–)** — gaps found while _implementing_ this backlog rather than by auditing
  another project. See [Wave 4](#wave-4--found-while-implementing-the-backlog).

Priorities: **P0** = cheap build/DX papercuts we hit head-on · **P1** = missing
infrastructure that proved its worth · **P2** = optional patterns · **P3** = docs/meta.

---

## 📋 Status overview

**26 done · 15 open · 41 total** (as of 2026-08-12). `✅` = done · `⬜` = open. Flip an
item to `✅` here when it lands in **this template**. Ctrl-F the number to jump to the full
entry.

Landed so far, in fourteen passes:

- **Build hygiene — #1, #2, #4, #27.** `start:prod` runs for the first time, `dist/` is flat,
  both workspaces compile under `strict` on TypeScript 6.0.3.
- **Test & CI plumbing — #5, #7, #33.** `npx jest` works from the root, `type-check` and
  `lint:ci` exist, and every push is verified by GitHub Actions. Half of **#8** came with it
  (`.nvmrc` + `engines`); the `@types/node` alignment is still open.
- **Security baseline — #15, #16, #18, #19.** The API is authenticated by default, rate
  limited and helmeted; 5xx are logged with a stack behind a stable `errorCode` channel; a
  floating promise now fails the lint instead of the process.
- **The two that never get fixed downstream — #21, #28.** The E2E suite refuses any non-local
  database, and the API describes itself via the swagger CLI plugin while the build tooling
  still permits it.
- **Frontend hardening — #22, #23, #24.** Contexts memoised, two error boundaries, every route
  lazily loaded. This pass surfaced **#39**: the frontend has no test runner, so #23 shipped
  verified by compilation only.
- **A frontend test runner — #39.** Vitest + Testing Library on the frontend, `npm test` at the
  root now runs both workspaces, and #23's error boundary is finally exercised rather than
  merely compiled. 17 specs across the boundary and the axios interceptor.
- **`@types/node` alignment — #8**, closing the last half-done wave-1 item. Both workspaces are
  on `^22`, matching `.nvmrc`. It also **disproved this document**: the explicit `types` array
  is required by TypeScript's current defaults, not by any hoisting quirk here — see #8.
- **Deploy constraints — #35.** `docs/deployment.md`, plus two defects it exposed on the
  production path: a `build:prod` that called a script which does not exist, and `cross-env`
  sitting in devDependencies while `start:prod` depends on it.
- **Secret-file exposure — #40.** The `.gitignore` exceptions no longer name real files; a
  suffix rule (`!.env*.template`) replaced the list that had un-ignored four secret-shaped
  names. Split out of #34 when that item was decided against at template level.
- **The gotchas doc — #13**, the meta-item this list kept feeding. `docs/monorepo-gotchas.md`
  indexes the accumulated lessons by symptom, and carries the concrete instances only.
- **Docs linting — #38.** `markdownlint` in `lint:ci`, and it immediately caught a table of
  contents pointing at two sections that do not exist.
- **README truth-up — #14**, minus its Docker half (blocked by #6). It stopped being a docs
  chore when the required-variables table turned out to be missing two variables the Joi schema
  requires. The env sample was renamed `env.example` in the same pass, and the `.gitignore` grew
  a dotless block so the new spelling still fails closed.
- **Containers — #6.** Two multi-stage images, an nginx reverse proxy and a compose file, all
  verified by running the stack rather than by building it. Four defects surfaced that way, none
  of which fails a build; it also unblocked the half of #14 that had been deferred.
- **The editor SDK pin — #3.** `.vscode/settings.json` points TypeScript at the workspace copy.
  Cheap, and no longer a matter of luck: with npm's `latest` on 7.x and this stack held on 6.x,
  an unpinned editor disagrees with the build by default rather than by accident.

**#31 and #32 are deliberately not "done" and cannot be**, because the template has nothing
for them to apply to: there are no non-TS assets under `backend/src` and no scheduler. Adding
either mechanism now would be machinery guarding an absence. They stay open as gotchas to
apply the day the first email template or cron job appears — see #13.

**#34 is open for a different reason: it was decided against at template level** (2026-08-08).
A secrets manager is a vendor commitment, and picking one here imposes it on every generated
project. It stays as guidance for the projects that need it. The narrow, vendor-independent
piece of it that _is_ this template's problem was split out as **#40**.

**Status means "shipped in the template", not "shipped somewhere".** The wave-3 re-read found
that the wave-2 project had implemented a large share of these items in _its own_ codebase;
that is evidence the advice is sound, and says nothing about whether this template has it. The
two columns are independent on purpose. The `Field` column records that evidence: `▲` shipped
there and validated the recommendation, `▽` deliberately not taken, `✗` still unfixed there
too, blank = not re-checked.

| #   | Group             | Item                                                      | Status | Field |
| --- | ----------------- | --------------------------------------------------------- | ------ | ----- |
| 1   | W1 · P0 Build/DX  | Flatten the backend `dist/` output; fix `start:prod`      | ✅     | ▲     |
| 2   | W1 · P0 Build/DX  | Modernize backend tsconfig (`nodenext`, drop `baseUrl`)   | ✅     | ▲     |
| 3   | W1 · P0 Build/DX  | Pin the workspace TypeScript SDK in `.vscode`             | ✅     | ✗     |
| 4   | W1 · P0 Build/DX  | Make the build reliable (incremental race)                | ✅     | ▲     |
| 5   | W1 · P0 Build/DX  | Root Jest config for the monorepo                         | ✅     | ▲     |
| 6   | W1 · P1 Infra     | Docker multi-stage images + compose                       | ✅     | ▽     |
| 7   | W1 · P1 Infra     | GitHub Actions CI                                         | ✅     | ▲     |
| 8   | W1 · P1 Infra     | Pin Node version, align `@types/node`                     | ✅     | ✗     |
| 9   | W1 · P2 Patterns  | Optional RTK Query data-layer baseline                    | ⬜     | ▽     |
| 10  | W1 · P2 Patterns  | Shared API-contract convention in `common/`               | ⬜     | ▽     |
| 11  | W1 · P2 Patterns  | Accessibility & responsiveness baseline                   | ⬜     | ▲     |
| 12  | W1 · P2 Patterns  | Pre-commit hooks — decided against, CI covers it          | ⬜     | ✗     |
| 13  | W1 · P3 Docs      | "Monorepo gotchas" doc                                    | ✅     | ▲     |
| 14  | W1 · P3 Docs      | README & docs index polish                                | ✅     | ▲     |
| 15  | W2 · Security     | Backend auth: verify the Supabase JWT, drop `x-user-id`   | ✅     | ▲     |
| 16  | W2 · Security     | Security headers (helmet) + rate limiting                 | ✅     | ▲     |
| 17  | W2 · Security     | Uploads: magic-byte content sniffing before the bucket    | ⬜     | ▲     |
| 18  | W2 · Security     | `no-floating-promises` → error + process-level nets       | ✅     | ▲     |
| 19  | W2 · Security     | Exception filter logs 5xx + stable `errorCode` channel    | ✅     | ▲     |
| 20  | W2 · Data & tests | DB-enforced invariants (uniques, locks, FK policy)        | ⬜     | ▲     |
| 21  | W2 · Data & tests | Test hygiene: no shared DB; guards tested first           | ✅     | ✗     |
| 22  | W2 · Frontend     | Memoize context values; always-mounted providers          | ✅     | ▲     |
| 23  | W2 · Frontend     | Error boundaries from day one                             | ✅     | ▲     |
| 24  | W2 · Frontend     | Route-level code-splitting baseline                       | ✅     | ▲     |
| 25  | W2 · Frontend     | Tailwind v4 cascade-layer convention                      | ⬜     | ✗     |
| 26  | W2 · Frontend     | Dialog a11y: focus containment                            | ⬜     | ✗     |
| 27  | W2 · P0 prereq    | Backend tsconfig strictness parity (gated #2)             | ✅     | ▲     |
| 28  | W2 · Tooling/docs | OpenAPI via the nest-cli swagger plugin                   | ✅     | ✗     |
| 29  | W2 · Tooling/docs | Pattern doc: webhook receivers                            | ⬜     | ▲     |
| 30  | W2 · Tooling/docs | Pattern doc: schedulers & cron jobs                       | ⬜     | ▲     |
| 31  | W3 · P0 Build/DX  | Copy non-TS assets in the build (`tsc` does not)          | ⬜     | ▲     |
| 32  | W3 · P0 Correct.  | Gate schedulers off outside production                    | ⬜     | ▲     |
| 33  | W3 · P0 Build/DX  | A `type-check` script, and a `lint:ci` that runs it       | ✅     | ▲     |
| 34  | W3 · P1 Infra     | Secrets manager — project-level, not for this template    | ⬜     | ▲     |
| 35  | W3 · P1 Infra     | Deploy must install devDependencies to build              | ✅     | ▲     |
| 36  | W3 · P2 Patterns  | i18n baseline on both sides, with extraction tooling      | ⬜     | ▲     |
| 37  | W3 · P2 Patterns  | Request-scoped context (ALS/CLS) for multi-tenant apps    | ⬜     | ▲     |
| 38  | W3 · P3 Docs      | Lint the docs (`markdownlint`)                            | ✅     | ▲     |
| 39  | W4 · P1 Tests     | A frontend test runner — there is none                    | ✅     |       |
| 40  | W4 · Security     | `.gitignore` un-ignores four secret-shaped filenames      | ✅     |       |
| 41  | W4 · P0 Tests     | ts-jest compiles with the ROOT TypeScript, not backend/   | ✅     |       |

---

## P0 — Build & DX papercuts (cheap, high impact)

### 1. Flatten the backend `dist/` (drop the `dist/backend/main` nesting) — ✅ done 2026-08-03

**Problem.** When a regular `.ts` file lives in `common/` and the backend `tsconfig`
includes `../common/**/*`, that file is pulled into the backend's tsc program. Because it
sits outside `src`, TypeScript computes the "common source directory" as the parent, and
the emit gets nested.

**This is not cosmetic — `start:prod` is broken as shipped.** Verified by building on
2026-08-03: the emit lands at **`dist/backend/src/main.js`** (plus `dist/common/`), one level
deeper than this document previously claimed, while `start:prod` runs `node dist/backend/main`.
That file does not exist, so production start fails with "Cannot find module". Dev is
unaffected because `nest-cli.json` declares `entryFile: "backend/src/main"`, which does match —
which is precisely why nobody notices.

**Root cause in this repo.** `common/` ships **both** `supabase.types.d.ts` **and**
`supabase.types.ts` (duplicates). The `.ts` is a compiled source outside `src` → nesting.

**Change.**

- Keep only the **`.d.ts`** (type-only, excluded from rootDir computation); delete
  `common/supabase.types.ts`.
- Generate types straight to a declaration file:
  `supabase gen types typescript --project-id <id> > common/supabase.types.d.ts`.
- Set an explicit `"rootDir": "./src"` in `backend/tsconfig.json`.
- **Move all three path declarations together**, or the fix swaps one broken start for
  another: `rootDir` in `backend/tsconfig.json`, `entryFile` in `backend/nest-cli.json`
  (back to `src/main`), and `start:prod` in `backend/package.json`.

**Result.** Flat output (`dist/main.js`); `start:prod` becomes `node dist/main` and actually
runs. **Effort:** S.

**Do this first.** It is also a hard prerequisite for #2 — under TypeScript 7 the
`../common/**/*` include stops being a layout quirk and becomes a compile error (`TS6059`:
file not under `rootDir`).

### 2. Modernize `backend/tsconfig.json` (TS 7 removals) — ✅ done 2026-08-03

**Problem.** The current config uses `moduleResolution: "node"` and `baseUrl`. When this item
was written both were merely _deprecated_. **TypeScript 7.0.2 is now `latest` on npm and has
removed them outright.**

The ladder is 5.9 → **6.0.3** → 7.x. TypeScript 6.x is a normal stable release (6.0.2 and
6.0.3 are published); npm's `beta` dist-tag still points at the long-superseded `6.0.0-beta`,
so reading dist-tags instead of the version list gives the false impression that no stable 6
exists.

Measured on 2026-08-03 by running TS 7.0.2 against this repo without modifying it:

- `backend/tsconfig.json` → `TS5108: Option 'moduleResolution=node10' has been removed` and
  `TS5102: Option 'baseUrl' has been removed`. These are fatal; the compiler refuses to start,
  so nothing else is even reported until they are gone.
- `frontend/tsconfig.app.json` → the same `TS5102` for its `baseUrl`.
- **TS 7 turns `strict` on by default** (verified separately: a bare `tsc --noEmit` on
  `class A { x: string }` errors with `TS2564`). This backend never sets `strict` — it sets
  only `strictNullChecks` — so upgrading silently applies strictness the code was not written
  for. `SupabaseService`'s two client fields fail `strictPropertyInitialization` immediately.
  That makes **#27 a prerequisite of this item, not an optional companion.**
- Once the config errors clear, `TS6059` surfaces for `common/supabase.types.ts` — see #1.

**The good news:** no _source_ errors beyond those. The application code is otherwise
TS-7-clean — verified after this item landed: both workspaces typecheck under 7.0.2 with
`exit 0`.

### Status: done, and the template now runs TypeScript 6.0.3

Landed 2026-08-03 together with #1 and #27. Build, lint and tests are green on 6.0.3.

**TypeScript 7 is blocked by the ecosystem, not by this code.** Installing 7.0.2 for real
produced:

- `nest build` → `tsBinary.getParsedCommandLineOfConfigFile is not a function`. TypeScript 7
  ships only the `tsc` executable; the programmatic Compiler API (`createProgram`,
  `getParsedCommandLineOfConfigFile`, …) does not exist in the Go rewrite, and the Nest CLI
  depends on it. Tracked upstream as
  [nestjs/nest-cli#3479](https://github.com/nestjs/nest-cli/issues/3479).
- `ts-jest` 29.4.12 (latest) declares `"typescript": ">=4.3 <7"` — an explicit exclusion.

Microsoft targets **TypeScript 7.1** for the return of the programmatic API. Until it lands,
the vendor-recommended shape is staged adoption, which is what this template now follows:
**6.x is the source of truth for emit and tooling**, and 7 can run _beside_ it as a fast,
non-blocking type checker via `@typescript/native-preview` (binary `tsgo`, so it does not
collide with `tsc`). Revisit the upgrade when 7.1 ships and the two packages above clear.

**Do not chase `latest` here.** The npm `latest` tag points at 7.0.2, which this stack cannot
build with — the correct pin is the 6.x line.

**Change.**

```jsonc
{
  "compilerOptions": {
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "isolatedModules": true, // also required by ts-jest under nodenext
    "rootDir": "./src",
    "outDir": "./dist",
    // drop baseUrl — paths now resolve relative to this tsconfig
    "paths": { "@common/*": ["../common/*"] },
  },
}
```

Also drop `baseUrl` from `frontend/tsconfig.app.json` — its `paths` already resolve relative
to the tsconfig, and Vite resolves the same aliases independently via `resolve.alias` and
`vite-tsconfig-paths` in `frontend/vite.config.ts`, so nothing downstream changes.

Use the `node:` protocol for built-ins (`import { randomUUID } from 'node:crypto'`).
**Effort:** S.

### 3. Pin the workspace TypeScript SDK in `.vscode/settings.json` — ✅ done 2026-08-12

**Problem.** VS Code ships its own TypeScript; when it is newer than the project's, it
raises phantom deprecation/errors the actual build never sees (we lost real time to a
bundled TS 6.x vs workspace 5.9.x mismatch). The `.vscode/settings.json` shipped here only set
CSS-lint options — it did **not** pin the SDK.

**Shipped.** `js/ts.tsdk.path` = `node_modules/typescript/lib` plus
`js/ts.tsdk.promptToUseWorkspaceVersion` — **not** the `typescript.*` names this item's original
snippet carried, which VS Code 1.121 (May 2026) deprecated in favour of the `js/ts.` prefix.
They still work, and they mark themselves deprecated in the editor of anyone who clones this
template. The mismatch this guards against is now the
_default_ state rather than an unlucky one: npm's `latest` is 7.x while this stack is held on
6.x (#2), so any editor tracking a recent TypeScript disagrees with the build until the pin
takes effect.

Both halves of the pin exist only at the repo root — `.vscode/` is there, and the single
hoisted `node_modules/typescript` is too, since neither workspace carries its own copy. Opening
`backend/` or `frontend/` as the folder loads no settings file at all and the editor reverts to
its bundled compiler silently; likewise a multi-root window mixes the status-bar TS/Jest stats
across projects. Open a generated project at its own root. Recorded in
`docs/monorepo-gotchas.md` under "The editor shows errors the build does not".

### 4. Make the build reliable (the incremental race) — ✅ done 2026-08-03

**Problem.** `deleteOutDir: true` + `incremental: true` race: the output dir is wiped, but a
stale `.tsbuildinfo` makes tsc think nothing changed, so it emits nothing.

**Worse than this entry claimed, and hit live while landing #1/#2/#27.** The failure is not
limited to `--watch`, and it does not crash — **`nest build` exits 0 and leaves `dist/` empty.**
It only appears from the _second_ build onward, because the first has no `.tsbuildinfo` yet, so
a clean CI checkout never reproduces it. The stale file is `backend/tsconfig.build.tsbuildinfo`
(named after `tsconfig.build.json`, not `tsconfig.json`) — deleting the obvious
`tsconfig.tsbuildinfo` does nothing.

**Change (landed).** Dropped `incremental` from `backend/tsconfig.json`, with a comment there
saying why it must not come back. Verified with three consecutive builds, each emitting
`dist/main.js`. Still optional: run dev from source with
`ts-node-dev --respawn --transpile-only src/main.ts`. **Effort:** XS.

### 5. Add a root Jest config for the monorepo — ✅ done 2026-08-03

**Problem.** Jest config lives only in `backend/package.json`. An editor Jest runner (e.g.
vscode-jest) launched from the repo root finds no config, falls back to Babel, and can't
transpile the TypeScript → false "failures"; watch-mode also reports "no tests found".

**Reproduced before fixing.** `npx jest` from the root reported `Test Suites: 1 failed`, a
Babel parse error on a perfectly valid spec. Note that `npx jest --listTests` exits 0 and
prints the spec even in the broken state — Jest's default `testMatch` finds the file without
loading any config, so listing tests proves nothing. Run them.

**Change.** Add `jest.config.js` at the root:

```js
module.exports = { projects: ["<rootDir>/backend"] };
```

Now `npx jest` and editor runners work from the root. Add `isolatedModules: true` for
ts-jest under nodenext, and verify ts-jest supports Jest 30 (this repo pairs
`jest@30` with `ts-jest@29` — bump if needed). **Effort:** S.

---

## P1 — Missing infrastructure

### 6. Docker (multi-stage images + compose) — ✅ done 2026-08-12

**Problem.** The template had no containerisation; url-checker needed it, and a clean
monorepo pattern emerged.

**Change.** Add, with the **repo root** as build context (so images see the workspace
manifests and `common/`):

- `backend/Dockerfile` — multi-stage: build (`npm ci` → `nest build`) → runtime
  (`npm ci --omit=dev`, `node dist/main`), port 3000.
- `frontend/Dockerfile` — build (Vite) → `nginx:alpine` serving the static bundle and
  reverse-proxying `/api/` to the `backend` service.
- `frontend/nginx.conf` — SPA fallback + `location /api/ { proxy_pass http://backend:3000; }`.
- root `docker-compose.yml` (frontend `8080:80`, backend `3000:3000`, `depends_on`) and a
  root `.dockerignore`.

**Caveat, retired.** The musl question was sidestepped rather than answered: both build stages
run on `node:22-bookworm-slim`, so no `*-linux-x64-musl` package is ever resolved. The frontend
runtime is still `nginx:alpine`, which compiles nothing.

**Shipped and verified by running, not by building.** Both images build, the stack comes up, and
`http://localhost:8080` serves the SPA, falls back correctly on a deep link, proxies `/api` to a
200 and `/api/test-data` to a 401 with the global guard intact. Four defects were found this way
and none of them fails a build:

1. **`location /api/` never matches `/api`.** The liveness route is `/api` exactly, so it fell
   through to the SPA block and answered 301 while every deeper path proxied fine — a broken
   proxy that looks like a working one.
2. **Exported shell variables do not reach a container.** Compose uses the shell only to
   interpolate the file. The backend exited on Joi validation until each variable was declared
   for pass-through with the bare `- NAME` form.
3. **An unset build argument is an empty string, not an error.** The frontend would have shipped
   a bundle whose Supabase client was configured with nothing. The refusal now lives in
   `frontend/Dockerfile`.
4. **`${VAR:?message}` in compose is the wrong place for that refusal** — interpolation runs on
   every subcommand, so it broke `docker compose ps` and `logs` too.

`.env.production` is declared optional on purpose: when it is absent the backend exits with the
exact list of variables Joi wanted, which beats compose refusing over a missing file. All of it
is in `docs/monorepo-gotchas.md` under "Containers". **Effort spent:** M, as estimated.

### 7. Continuous integration (GitHub Actions) — ✅ done 2026-08-03

**Problem.** No `.github/`. Build/lint/test were re-run by hand at every step.

**Change (landed).** `.github/workflows/ci.yml` on PR + `main`: `npm ci` → `lint:ci` →
`test` → `build`, Node from `.nvmrc`, npm cache on, and concurrency cancelling superseded
runs on branches but never on `main`.

**Two things this needed before it was worth having**, both found by deliberately breaking
the build to check CI would notice:

- **`lint` must not carry `--fix`.** The backend script did. A fixing linter in CI repairs the
  problem in a throwaway checkout and reports success. Split into `lint` (check) and
  `lint:fix`.
- **`--max-warnings 0`, or the lint step is decorative.** With an unused variable added,
  ESLint printed `0 errors, 1 warning` and **exited 0** — several backend rules are `warn`.
  The run was only saved by `type-check` catching `TS6133`. Anything at `warn` severity is
  invisible to CI without this flag.

**Also asserts `backend/dist/main.js` exists after the build.** `nest build` can exit 0 having
emitted nothing (#4); a clean CI checkout cannot reproduce that, but the assertion is one line
and the failure mode is silent. **Effort:** S.

### 8. Pin the Node version and align `@types/node` — ✅ done 2026-08-08

**Problem.** Nest 11 needs Node ≥ 20; nothing records the expected version. `@types/node`
is also skewed (`^22` in backend vs `^24` in frontend).

**Done 2026-08-03:** root `engines: { "node": ">=20" }` and a `.nvmrc` pinning `22`, which CI
reads via `node-version-file` so the version lives in exactly one place.

**Done 2026-08-08:** the frontend moved from `^24.6.0` **down** to `^22.10.7`. Down, not up —
`.nvmrc` and `engines` both say Node 22, and types describing a runtime the project does not
run on are the wrong direction. One `@types/node` (22.20.1) now sits hoisted at the root and
both workspace-local copies are gone.

**A stale lockfile hides the fix.** Editing the version and running `npm install` changed
nothing visible: the root position was still held by a `peer: true` `@types/node@24` left over
from the old resolution, with _both_ workspaces now carrying local copies — briefly three
copies instead of two. `npm dedupe` is what collapsed them. Check the result on disk
(`node_modules/@types/node/package.json`), not in the manifests.

**The claim this entry made about `types` was wrong, and the correction is the more valuable
half.** Alignment does **not** remove the need for the explicit `types` array in
`backend/tsconfig.json`, and shadowing was never the cause. Modern TypeScript does not
auto-include `@types` at all: `getAutomaticTypeDirectiveNames` returns `options.types ?? []`,
so an absent `types` includes **nothing**, and the old behaviour is now spelled
`"types": ["*"]`. Verified by removing the array (31 errors), then by pointing `typeRoots`
straight at the directory holding `@types/jest` (same 31 errors — `typeRoots` only selects
where the wildcard looks). The array is correct as written and must stay.

**Why it read as a hoisting problem for so long:** the types that still appear without the
array arrive transitively, pulled in by `/// <reference types="node" />` inside other
declaration files. So `node` and `express` resolve while `jest` — which nothing references —
does not, and the gap looks like a discovery bug that varies by package. **Effort:** XS.

---

## P2 — Patterns worth offering (optional, project-dependent)

### 9. A REST data-layer baseline (RTK Query) for the React ↔ Nest path

**Lesson.** url-checker used **RTK Query**: the API slice _is_ the API layer, and it gave
caching, polling (`pollingInterval`), loading/error state, and per-argument caching (which
makes stale responses harmless) for free. This template currently uses raw `axios`
(+ `supabase-js`) with no formal state/API layer.

**Change.** Offer an **optional** RTK Query baseline (store + `apiSlice` + typed
`useAppDispatch`/`useAppSelector` + `<Provider>`) for apps that talk to the Nest REST
backend — documented as one of two data paths (Supabase-direct vs Nest-REST), not forced
on Supabase-only apps. **Effort:** M.

### 10. A shared API-contract convention in `common/`

**Lesson.** In url-checker, request/response interfaces lived in `common/types.d.ts` and
the Nest DTO did `class CreateJobDto implements CreateJobRequest` — one source of truth
across the wire.

**Change.** Add a type-only `common/api-contract.d.ts` convention + a short doc; have DTOs
`implements` the shared request types. **Effort:** S.

### 11. Accessibility & responsiveness baseline

**Lesson.** url-checker added a visible `:focus-visible` outline, `aria-current` /
`aria-label` / `aria-live`, `<th scope="col">`, WCAG-AA badge contrast, and a responsive
grid/title.

**Change.** Ship a baseline `:focus-visible` style, add `eslint-plugin-jsx-a11y` to the
frontend flat config, and a responsive layout shell. Cheap, raises the floor. **Effort:** S.

### 12. Pre-commit hooks (husky + lint-staged) — ⬜ decided against 2026-08-08

**Not doing this.** Husky is overkill for this template: it installs a git hook into every
generated project, runs on every commit whether or not the author wants it, and is the kind of
machinery people end up bypassing with `--no-verify` — at which point it is pure friction with
no guarantee. CI already enforces the same checks at the point that actually matters, and it
cannot be skipped by a flag.

The wave-3 re-read supports this: #12 was never adopted in the field project either.

If a specific project wants it, it adds it there. **The lesson the item was really about** —
formatting is easy to forget — is answered by `npm run lint:fix` plus a CI gate that fails, not
by a hook that runs on someone else's machine.

---

## P3 — Docs & meta

### 13. A "monorepo gotchas" doc — ✅ done 2026-08-08

**Landed as `docs/monorepo-gotchas.md`**, carrying everything this backlog accumulated across
nine passes: the build section (empty `dist/` on a stale `.tsbuildinfo`, the nested-emit /
`common/*.ts` chain, the three files that encode the output layout), types, tests, lint/CI,
env, frontend, deploy, and dependencies — plus a final section for the gotchas that have no
code to attach to yet (throttler tier names, origin trailing slashes, ESM-only upload deps,
schedulers in E2E, Docker musl builds), so the first project to add each feature does not pay
for the lesson again.

**Organised by symptom, not by rule, and that is the point.** `CLAUDE.md` already states these
as rules, and a second file repeating them as rules would be the drift class this repository
exists to catch. The doc indexes what you _see_ — "`nest build` exits 0 and `dist/` is empty",
"a spec passes alone and fails when run second" — because that is the state the reader is in
when they need it. `CLAUDE.md` stays authoritative where a rule must be obeyed rather than
understood, and the doc says so in its own header.

**Gotchas belong to a layer, and this doc holds exactly one of them.** What ships here is the
**concrete instance**: this stack, these filenames, this symptom — `common/*.ts` nesting the
emit, `cross-env` in the wrong dependency block, the throttler's named tiers. The **general
form** of the same lesson (a build that reports success having emitted nothing; an option whose
default inverted; a path only production takes) is not this repository's to carry, and stating
it here as a law would duplicate it into two places that then drift apart. So entries lead with
what you see and stay specific; where an early draft slipped into an aphorism — "production
install and production run are different questions" — it was rewritten back into the concrete
failure it came from.

Every claim was re-verified against the code while writing rather than copied from this
backlog — `common/` really holds only the `.d.ts`, `rootDir` really lives in
`tsconfig.build.json`, `.vscode/settings.json` really does not pin the SDK. Nothing turned out
wrong, but that is why the doc can be trusted rather than merely believed. **Effort:** S, as
estimated.

### 14. README & docs index polish — ✅ done 2026-08-12, minus the Docker half

**Shipped.** The tech-stack section now matches the code (React 19.1, Router 7, Tailwind v4 via
the Vite plugin, Vite 7, Nest 11, no state library, both test runners); the placeholder "APIs —
Some API" block is gone; prerequisites name Node 22 and the hand-created `test_table`; the
scripts section gained `npm test`, `lint:ci` and `openapi:generate` with the traps that make
the obvious command weaker than it looks; a CI subsection describes what actually gates; and a
docs index table points at the three docs by **when to read them**.

**It found a real defect, which is why this was not only cosmetic.** The "Required Variables"
table was missing `SUPABASE_STORAGE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, both `.required()`
in the Joi schema — a project following the README would have hit a boot failure the README
could not explain. The table is now split into required and defaulted, and states that the
schema, not the sample file, is authoritative.

**The Docker run instructions were deferred and then landed with #6** on the same day. They were
held back because writing them against a container setup that did not exist would have replaced
two false claims with a third; once the stack actually ran, the section could describe what it
does rather than what it should do. The waiting also paid: three of the four defects #6 uncovered
are things the instructions would have had to be wrong about.

**Not taken: the screenshot convention.** There are no screenshots, and a convention with no
instances is a doc describing intentions.

Add run instructions (npm **and** Docker), a screenshot convention, and a docs index table
in the README (this repo already has a `docs/` folder — formalise the index the way
url-checker did). **Effort:** XS.

---

## Wave 2 — lessons from a production-platform audit

The wave-2 project is a multi-tenant booking platform with IoT integrations
(NestJS + TypeORM + React) that went through a full 9-dimension audit (tenant isolation,
auth/crypto, schema, error handling, testing, performance, i18n, config, docs drift). The items
below are the findings that would have
been free to prevent at template level. Gotcha-class discoveries here should also land in
the #13 gotchas doc.

### Security baseline (backend) — P0 for any app with real users

#### 15. Authenticate API requests on the backend; drop the `x-user-id` header — ✅ done 2026-08-05

**Landed as described**, with two notes worth carrying forward. The guard calls Supabase to
verify the token rather than decoding it locally — a locally decoded JWT proves only that
someone can produce base64. And `getClient()` was **renamed**, not just re-documented: leaving
an honest docstring on a misleading name still lets the next reader pick the anon client for a
user-scoped read. It is now `getAnonClient()` / `getClientForUser(token)` / `getAdminClient()`.

Its spec (`backend/src/common/guards/supabase-auth.guard.spec.ts`) covers the missing token,
three malformed headers, a token Supabase rejects, the `@Public()` passthrough, and that
identity comes from Supabase's answer rather than the token's contents. Per #21, this is the
surface that gets tested first.

**Problem.** The template's Nest API currently has **no authentication at all**: every
route is open, and `frontend/src/api/axios.ts` sends the caller's identity as a plain
`x-user-id` header read from localStorage — any HTTP client can impersonate any user by
setting that header. The single biggest bug class in the wave-2 audit was exactly this
shape: endpoints that trusted a client-supplied identifier instead of binding the resource
to the **verified** caller (cross-tenant financial reads, other tenants' profiles, private
records disclosed via a bookmark endpoint).

**Change.**

- Add a global `SupabaseAuthGuard`: read `Authorization: Bearer`, verify the Supabase JWT
  (`supabase.auth.getClaims()` / `getUser(token)`), attach the payload to `request.user`.
  Provide `@Public()` (opt-out) and `@CurrentUser()` (param decorator).
- Convention: handlers derive identity/ownership **only** from `request.user` — never from
  headers, body fields, or query params.
- Delete the `x-user-id` block from the axios request interceptor.
- Make `SupabaseService.getClient()` honestly RLS-scoped: expose a per-request
  user client (`createClient(url, publishableKey, { global: { headers: { Authorization:
'Bearer <user token>' } } })`) so RLS evaluates as the caller; today the "RLS-respecting"
  client is anonymous. Keep the admin client for privileged paths only.
- Harden the frontend token helper: `getAuthToken()` decodes the cached JWT with `atob`
  and no try/catch (one malformed token → every request throws), and token values must
  never reach `console.*` (the wave-2 project's equivalent util logged raw JWTs on warn paths).

**Effort:** M.

#### 16. Security headers + rate limiting — ✅ done 2026-08-05

**Landed**, including both gotchas this entry warned about: tiers are named
(`short`/`medium`/`long`) so a per-route override must target a name, and origins are stripped
of trailing slashes when parsed. Guard order is deliberate — the throttler runs before the auth
guard, so an unauthenticated flood is rejected before it costs a token-verification round trip.

**Problem.** No `helmet`, no throttling. In the wave-2 project, login/register/refresh/password-reset
were brute-forceable within the generic global limit, and API responses shipped without
`nosniff`/frame/HSTS headers.

**Change.** `helmet()` in bootstrap (disable CSP/CORP for a JSON-only API consumed
cross-origin — they only risk breakage there); `@nestjs/throttler` with global tiers
(e.g. 10/1s, 50/10s, 300/60s) plus tight `@Throttle` overrides (~5/min) on auth and other
abuse-prone routes. Gotchas from the wave-2 audit: with **named** throttler tiers, a per-route
`@Throttle({ default: ... })` overrides nothing — override the named tier; and when
parsing an origins allow-list, strip trailing slashes — the browser's `Origin` header
never has one, so `https://app.example.com/` in env silently never matches.

**Effort:** S.

#### 17. File uploads: sniff the real content type before it hits the bucket

**Problem.** The wave-2 project's media upload trusted the client-declared MIME type for the
allow-list, the object-key extension, **and** the stored `Content-Type` — so an HTML/SVG
polyglot uploaded as `image/png` would be served back from the public bucket with an
attacker-chosen type (stored-XSS class). The template has no upload pattern yet; the first
project that needs one will otherwise copy the naive Multer approach.

**Change.** Ship an optional `media` module as the reference pattern:

- Multer memory storage + explicit size limit.
- Sniff magic bytes with `file-type`; the **sniffed** type is authoritative for the
  allow-list check, the object-key extension, and the `contentType` stored with the
  Supabase Storage object. Never persist `file.mimetype`.
- Reject buffers with no recognizable signature (HTML/SVG have no image magic bytes, so
  polyglots fail closed); log declared-vs-sniffed mismatches.
- Compensate on partial failure: delete the just-uploaded object if the DB row insert
  fails (or insert a pending row first) — otherwise failed saves orphan objects forever.
- Gotchas: `file-type` ≥ v17 is **ESM-only** — in a CJS-compiled Nest app load it via a
  real dynamic import (`load-esm` or equivalent; plain `import()` gets down-leveled to
  `require()` by tsc) and check its Node `engines` field. And helmet's
  `X-Content-Type-Options: nosniff` does **not** cover files served straight from the
  public bucket URL — the stored `Content-Type` is the real defense there.

**Effort:** M.

#### 18. Fire-and-forget promises: make the lint rule an error and add process-level nets — ✅ done 2026-08-05

**Landed.** Note the interaction with #7: raising these to `error` matters _because_
`--max-warnings 0` was added at the same time — at `warn` severity, with a lint script that
exits 0 on warnings, the rule was invisible to CI either way.

**Problem.** The wave-2 project had 27 `void somePromise()` dispatch sites with no `.catch` — one DB
hiccup inside any of them meant an unhandled rejection, which terminates the process on
Node ≥ 15. The rule that catches this class, `no-floating-promises`, existed but at a
severity nobody reads. This template has the same setup: type-aware ESLint is already on,
but `@typescript-eslint/no-floating-promises` is `warn`.

**Change.** Flip `no-floating-promises` (and `no-misused-promises`) to `error`.
Convention: every intentionally un-awaited promise gets an explicit
`.catch((err) => logger.error(...))`. In `main.ts`, register
`process.on('unhandledRejection')` (log, keep running) and
`process.on('uncaughtException')` (log, exit 1) — the existing bootstrap try/catch only
covers startup, not post-startup rejections.

**Effort:** XS.

#### 19. A global exception filter that logs 5xx + a stable `errorCode` channel — ✅ done 2026-08-05

**Landed.** Registered via `APP_FILTER` in the module rather than `app.useGlobalFilters()` in
`main.ts`, so it participates in DI. 5xx messages are replaced with a generic string before
they reach the client — an internal error's message can carry connection strings, SQL or file
paths. The frontend's axios interceptor now branches on `errorCode`, and a dead session
redirects to `/login?reason=session-expired` rather than logging out silently.

**Problem.** The wave-2 project's global `@Catch()` filter built a clean client response but logged
nothing — and a global filter **suppresses Nest's default exception logging**, so
production 500s had no stack traces anywhere. Separately, the frontend needed to react to
one specific auth failure (deactivated account) and initially keyed off the localized
message string, which breaks on any rewording or language switch.

**Change.** Add an `AllExceptionsFilter` to the template: status ≥ 500 → log
`method url status` + the stack before responding (4xx stays unlogged — noise); client
gets a generic message. Error contract: responses may carry a stable machine-readable
`errorCode` alongside the human message; the axios interceptor switches on `errorCode`,
never on message text. While there: make the 401-refresh-retry path distinguish "session
expired" (redirect to login with a `?reason=` the login page can show) from other 401s —
silent logouts read as bugs.

**Effort:** S.

### Data integrity & tests — P1

#### 20. Put invariants in the database, not in application checks

**Lesson.** Every concurrency bug in the wave-2 audit was a check-then-act in JS on top of
a schema that didn't enforce the invariant: duplicate accounts (no unique on email at the
DB level while login queried by email), two open check-ins per user (uniqueness held only
in code), overselling capacity (count-then-insert, no lock), duplicate analytics rows (a
unique index silently dropped by a generated migration). FK `ON DELETE` defaults did the
opposite damage: hard-deleting a parent CASCADE-deleted user accounts and their history.

**Change (convention + doc; applies to Supabase SQL migrations).**

- Any "at most one" rule → a unique index; "at most one **active**" → a partial unique
  (`... WHERE ended_at IS NULL`). Map the `23505` violation to a friendly 409; the
  app-level pre-check is only the fast path for a nice error message, never the guarantee.
- Capacity/quota checks → a transaction with a row lock (or a constraint). Never
  count-then-insert.
- Choose FK `ON DELETE` per relation deliberately: `CASCADE` only for truly-owned
  ephemeral children, `RESTRICT` when the child carries accounts/history; note the choice
  in the migration.
- Keep the schema reproducible from the repo: manage it as committed `supabase migration`
  files, not dashboard clicks — the wave-2 project's early tables existed only in a
  long-gone `synchronize` era, so a fresh DB could not be provisioned at all (broke CI and
  disaster-recovery planning). Review generated migrations before running them; generators
  happily drop constraints the entities forgot to declare.

**Effort:** S (doc + convention) — pays for itself the first time two requests race.

#### 21. Test hygiene: never point tests at a shared DB; test the security surface first — ✅ done 2026-08-05

**Landed.** `backend/test/global-setup.ts` runs as Jest `globalSetup` and refuses the E2E
suite unless `SUPABASE_URL` resolves to a local host, with a deliberately awkward escape hatch
(`E2E_ALLOW_REMOTE_SUPABASE=yes-i-accept-data-loss`) that logs a warning when used. All four
branches were exercised: local passes, remote refused, flag permits, wrong `NODE_ENV` refused.
The guard-first half was done with #15.

**One thing this entry implied that turned out to be false.** `test:e2e` did not set
`NODE_ENV`, which looked like it meant the suite loaded `.env.development` via
`process.env.NODE_ENV || 'development'`. It did not: **Jest defaults `NODE_ENV` to `test`
when unset**, so the correct file was always selected. The script now sets it explicitly
anyway, and the `NODE_ENV` branch of the guard earns its place by catching an _explicitly_
wrong value rather than an unset one.

**Problem.** The wave-2 project's E2E suite ran against — and mutated — the **production** database
(registered users, deleted rows in `afterAll`). Its most security-critical guards had zero
tests, while the README advertised a coverage threshold CI never enforced.

**Change.** E2E env points at `supabase start` (local stack) or a dedicated test project;
add a hard guard in the E2E setup that refuses to run when the DB URL isn't
local/test-flagged. First specs in any generated project: the auth guard from #15
(valid/expired/missing token, `@Public` passthrough) and every ownership check — a
regression there is invisible until it's an incident. If a coverage threshold is claimed,
actually run `test:cov` in CI.

**Effort:** S–M.

### Frontend hardening — P2

#### 22. Memoize context values; keep providers always-mounted — ✅ done 2026-08-05

**Landed** in both `AuthProvider` and `ThemeProvider`: callbacks in `useCallback`, value in
`useMemo`. The two go together — an unstable callback reference inside the value object
defeats the `useMemo` on every render, so doing only the second half achieves nothing. The
always-mounted rule is now a comment at the return statement, where someone would otherwise
add the early `return <Spinner/>`.

**Problem (present in this template today).** `AuthProvider` recreates its `value` object
and both callbacks on every render, so every consumer re-renders on any provider state
change. In the wave-2 project the same pattern — plus an early `return <Loading/>` placed **before**
the Provider — caused app-wide re-render churn and an intermittent "useAuth must be used
within AuthProvider" crash.

**Change.** Wrap `signInWithGoogle`/`signOut` in `useCallback` and the `value` in
`useMemo` (same for `ThemeProvider`); if a loading gate is ever added, render it _inside_
the always-mounted Provider, never instead of it.

**Effort:** XS.

#### 23. Error boundaries from day one — ✅ done 2026-08-05

**Landed** as `frontend/src/components/ErrorBoundary.tsx`, mounted twice: once in `main.tsx`
outside the providers (so a provider that throws is still caught — the router-level boundary
sits below them and cannot see that), and once inside `AppRouter` keyed by `pathname`, so a
crashed page clears itself on navigation.

**Now verified at runtime** (2026-08-08, with #39). It shipped confirmed by compilation only;
`frontend/src/components/ErrorBoundary.test.tsx` now covers all six behaviours, including the
reset-on-`resetKey` path that is the reason for the second, route-keyed mount.

**Problem.** The wave-2 project shipped for months with zero error boundaries — any render error
anywhere produced a blank white screen.

**Change.** Add a small `ErrorBoundary` component: one at the root, one around each
layout's routed outlet **keyed by route**, so a crashing page keeps the app chrome and
self-recovers on navigation.

**Effort:** S.

#### 24. Route-level code-splitting baseline — ✅ done 2026-08-05

**Landed.** Every page is `React.lazy`, with one `<Suspense>` boundary in `AppRouter`. The
layout shell (`App`) stays eagerly imported on purpose: it wraps the lazy pages, so splitting
it would only add a request waterfall. Named exports need the
`.then((m) => ({ default: m.X }))` form — `React.lazy` requires a default export.

Verified by the emitted bundle: six route chunks (`LandingPage`, `LoginPage`,
`DashboardPage`, `Component1`–`3`) alongside the main one. Today the main chunk is still most
of the weight — React, the router and supabase-js — which is the point: the _next_ heavy
dependency lands in a route chunk instead of on the landing page.

**Problem.** The wave-2 project retrofitted lazy routes only after the initial bundle reached ~1.2 MB
(a charting lib + a map lib shipped to the landing page). Retrofitting means auditing
every route and CSS side-effect import by hand; starting lazy is free.

**Change.** In `router.tsx`, load pages with `React.lazy` + one `<Suspense>` boundary per
layout outlet. The first heavy dependency a project adds (charts, maps, editors) then
lands in its own chunk by default.

**Effort:** S.

#### 25. Tailwind v4: author custom classes inside a cascade layer

**Problem.** In Tailwind v4 every utility lives in the `utilities` cascade layer, and
**unlayered author CSS beats layered CSS regardless of specificity or order** — so a plain
`.icon-btn { display: inline-flex }` in `index.css` silently defeats `lg:hidden` on the
same element. This cost the wave-2 project a confusing responsive bug and left an app-wide precedence
migration as tech debt.

**Change.** Convention from the first line of custom CSS: custom component classes go in
`@layer components { … }` (or `@utility`). Note it in the docs — retrofitting later flips
precedence app-wide and needs a visual regression pass.

**Effort:** XS now vs M later.

#### 26. Dialog a11y: focus containment (extends #11)

**Lesson.** The wave-2 project's modals all set `role="dialog"` + `aria-modal="true"` and handled
Escape/initial focus — but nothing trapped Tab or marked the background `inert`, so
`aria-modal` promised an inertness that wasn't enforced.

**Change.** The a11y baseline's modal primitive should trap focus (or set `inert` on the
app root while open) from the start.

**Effort:** S.

### Tooling & docs — P3

#### 27. Backend tsconfig strictness parity with the frontend (extends #2) — ✅ done 2026-08-03

**Problem.** The frontend compiles with full `strict` + `noUnusedLocals`/
`noUnusedParameters`; the backend has only `strictNullChecks` with `noImplicitAny: false`.
The wave-2 project had the same skew, and the lax side is where the audit found the silent bug classes.
Unused-symbol flags also auto-catch most dead code before it accumulates (the wave-2
frontend audit deleted ~90 dead files/types that these flags would have flagged at commit
time).

**Change.** In `backend/tsconfig.json`: `strict: true` (drop the individual flag
overrides), plus `noUnusedLocals` + `noUnusedParameters`. Do it while the template is
tiny — retrofitting strictness onto a grown codebase is a project.

**Reclassified from P3 to a prerequisite of #2 (2026-08-03).** TypeScript 7 makes `strict`
the default, so this stops being a quality choice and becomes something the upgrade does
_to_ the code whether or not it is ready. Doing it deliberately on 5.9 — where each newly
strict error can be fixed in isolation — is far cheaper than discovering the same errors
mixed in with the config removals of #2. Known first casualty: `SupabaseService`'s
`supabaseClient` / `supabaseAdmin` fields, which are assigned in `onModuleInit` rather than
the constructor and so fail `strictPropertyInitialization`.

**Effort:** S.

#### 28. OpenAPI from day one (`@nestjs/swagger` + the CLI plugin) — ✅ done 2026-08-05

**Landed**, and it was as cheap as predicted because the backend still builds with
`nest build`. Plugin in `backend/nest-cli.json` (`classValidatorShim`, `introspectComments`),
`/api/docs` mounted for non-production only, `npm run openapi:generate` for the schema file.
Verified end to end with dummy credentials: both routes (`/api`, `/api/test-data`) and the
bearer security scheme appear in the generated document.

**`openapi.json` is gitignored, deliberately.** Committing a generated schema recreates the
exact drift this item exists to end — the file goes stale the first time someone changes a
route without regenerating, and a stale schema is more misleading than none. Generate it in
CI or on demand.

**The dependency runs the other way now:** the plugin is a Nest-CLI compiler transformer, so
switching the backend to plain `tsc` silently stops schema inference while the build stays
green. That is now a landmine in `CLAUDE.md`.

**Problem.** The wave-2 project documented its API in hand-written markdown tables, which drifted until
docs promised behavior the code refused (a documented 5-minute webhook window vs 60 s in
code; endpoints documented that no longer existed). It then couldn't adopt the swagger
**CLI plugin** cheaply because it built with plain `tsc` — the plugin is a Nest-CLI
compiler transformer.

**Change.** This template already builds with `nest build`, so the plugin is nearly free:
add it to `nest-cli.json` (`classValidatorShim`, `introspectComments`), bootstrap Swagger
gated to non-production (`/docs`, `/docs-json`), and add an `openapi:generate` script that
dumps `openapi.json` for tooling. Adopting this at template stage kills the whole
hand-maintained-endpoint-docs drift class.

**Effort:** S here (M as a retrofit).

#### 29. Pattern doc: webhook receivers

For the first project that accepts signed webhooks (device/hub integrations, payment
callbacks), document the pattern the wave-2 project had to converge on through five findings:

- HMAC over the **raw request bytes** (`NestFactory.create(..., { rawBody: true })` +
  `req.rawBody`) — never over `JSON.stringify(request.body)`; re-serialization is not what
  the sender signed.
- Timestamp freshness window **plus** a persisted nonce/idempotency key — a window alone
  allows unlimited replays inside it.
- Timing-safe comparison for signatures; never log the API key or signature (the wave-2
  project logged both on every call).
- Keep the documented window and the enforced window from drifting: derive both the
  validator and its error message from one constant, and assert it in a test.

**Effort:** S (doc only).

#### 30. Pattern doc: schedulers & cron jobs

For the first project that adds `@nestjs/schedule`, the four rules that each cost the
wave-2 project a finding: per-item try/catch inside batch loops (one poisoned row otherwise aborts the
whole batch — and with state-based queries, re-poisons every subsequent run); pin
`{ timeZone }` on wall-clock crons (server-local time drifts with host TZ and DST);
set-based bulk `UPDATE` over per-row select+save loops; idempotent writes so overlapping
runs are safe.

**Effort:** S (doc only).

---

## Wave 3 — what the wave-2 project actually shipped (re-checked 2026-08-03)

Months after the audit, the wave-2 project was re-read to separate advice that survived
contact with production from advice that merely sounded right. **21 of the 30 items were
implemented there**, several of them precisely as written, including both throttling gotchas
and the ESM-in-CJS upload gotcha. That is the strongest signal this backlog has: the items
below are not speculative.

Equally useful is where it _didn't_ follow the plan.

### Corrections to earlier items

**#6 (Docker) drops from P1 to P2.** The wave-2 project never containerised. It deploys to a
VM behind a reverse proxy with a shell deploy script, and that has held through production.
Docker was a url-checker need, not a stack need — offer it, do not default to it.

**#9 (RTK Query) drops from P2 to "document both paths, ship neither".** The larger project
uses plain `axios` plus an SSE client for streaming and carries **no state-management library
at all**. One project adopted RTK Query, the bigger one deliberately did not. A baseline that
half the field rejects belongs in a doc, not in the template's dependency list.

**#10 (shared contract in `common/`) is conditional on the monorepo shape.** The wave-2
project splits backend and frontend into **two separate repositories**, so there is no shared
directory to put contracts in — types are duplicated across the repo boundary instead. Keep
the `common/` convention for this template, but note in the doc that it evaporates the moment
a project splits its repos, which is the shape a growing project tends toward.

**#2 (modernize tsconfig) is half-validated.** The explicit `rootDir: "./src"` and dropping
`baseUrl` both shipped and both work. The `nodenext` half did not — that project still
compiles `commonjs` / `es2017`. Land the validated half first; treat `nodenext` as untested.

### Items still unfixed there too

Items #3, #8, #12, #21, #25, #26 and #28 remain open in the wave-2 project as well. Two are
worth calling out because they show _how_ these rot:

- **#21 (tests on a shared DB) was not fixed — it was formalised.** `jest-e2e.config.ts` there
  now carries a comment stating that E2E runs against the production database and that this is
  "acceptable during beta phase with test-only data". A finding that acquires a justifying
  comment stops being tracked. This is the strongest argument for fixing it at template stage:
  a generated project inherits the safe default instead of negotiating with itself later.
- **#28 (OpenAPI) is still blocked by the same cause the audit named.** That project builds
  with plain `tsc`, so the swagger CLI plugin stays out of reach and the API is still described
  by hand-written markdown. This template builds with `nest build`, so the window is open here
  and only here — it closes for every generated project that later switches to `tsc`.

### New items

#### 31. Copy non-TS assets as an explicit build step

**Problem.** `tsc` emits only compiled TypeScript. Any runtime asset living under `src/` —
email templates, `.hbs`/`.json` fixtures, SQL files — is silently absent from `dist/`. The
build is green, the app boots, and the feature fails the first time it reads the file, in
production only.

**Change.** A `copy:assets` step chained into `build` (the wave-2 project uses
`fs.cpSync('src/email/templates','dist/email/templates',{recursive:true})`). Note it in the
gotchas doc (#13) — this is invisible until the first non-code asset appears. **Effort:** XS.

#### 32. Gate schedulers off outside production

**Problem.** An E2E run loads the whole `AppModule`, which boots `ScheduleModule` and starts
the cron jobs — against whatever database the test env points at. In the wave-2 project that
meant a test run dispatching **real notifications to real users** (findings C7 / R8).

**Change.** Register `ScheduleModule.forRoot()` conditionally behind a single predicate
(`is-scheduler-enabled.ts` there, with its own unit spec) rather than unconditionally in the
module list. Pairs with #30. **Effort:** XS. **This is the highest-severity new item.**

#### 33. A `type-check` script, and a `lint:ci` that runs it — ✅ done 2026-08-03

**Problem.** This template has no way to type-check without building. `npm run lint` checks
style, `npm run build` emits artifacts; nothing answers "does this compile?" cheaply, so CI
either skips it or pays for a full build.

**Change (landed).** `type-check` in both workspaces (`tsc -p <config> --noEmit` — the
frontend needs `tsconfig.app.json` explicitly, since its root `tsconfig.json` is a
solution-style file with `files: []`), aggregated at the root alongside `type-check:backend` /
`type-check:frontend`, and a `lint:ci` that runs lint then type-check. CI runs `lint:ci`.

**It earned its keep immediately:** when an unused variable was planted to test CI, ESLint
passed it as a warning and `type-check` was the step that failed the run. The two checks
overlap far less than they appear to. **Effort:** XS.

#### 34. Secrets via a secrets manager — project-level, not for this template

**Decision (2026-08-08): this is adopted per project, not shipped here.** A secrets manager is a vendor
commitment — Infisical, Doppler, Vault, AWS Secrets Manager, or just the CI provider's secret
store — and a template that picks one imposes it on every project generated from it, including
the ones whose entire secret story is three variables in a CI settings page. The item stays open
as guidance, not as work.

**What makes the migration cheap is already true here**, which is the part worth preserving:
every root script goes through `npm --workspace <ws> run …`, so the scripts are a single entry
point and wrapping them (`infisical run --env=dev -- <cmd>`) is a one-layer edit. That is the
thing the original entry said to get right early; it is right.

**Two corrections to this entry, both measured on 2026-08-08:**

- **"Nothing stopping one from being committed" is false.** `.gitignore` carries `.env` and
  `.env.*`, and `git check-ignore` confirms `.env.production` / `.env.development` are ignored.
  The real exposure is narrower and lives in the un-ignore lines — see **#40**.
- **A secrets manager cannot protect half of these variables.** Of the eight the Joi schema
  requires, `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are compiled into the client
  bundle and are public by construction — retrievable from any user's devtools. A manager
  protects the path _up to_ the build, not after it. The genuine secrets are
  `SUPABASE_DB_PASSWORD` and `SUPABASE_SECRET_KEY_DEFAULT`. Any project adopting this should
  split "secret" from "public config" first, or it buys a false sense of coverage across all
  eight.

**Problem (retained for the project that needs it).** Root-level `.env.<NODE_ENV>` files that
every developer holds a copy of, with no rotation story. The wave-2 project moved to Infisical,
wrapping each script so no secret ever lands on disk. **Effort:** S, in the project.

#### 35. The deploy must install devDependencies to build — ✅ done 2026-08-08

**Landed as `docs/deployment.md`**, scoped to the constraints rather than a recipe: there is no
Dockerfile here (#6 is P2 and unbuilt), and inventing one would be documenting an intention. CI
already satisfies the build half — it runs a plain `npm ci`.

**Writing it down found two live defects in the deploy path, neither of them the one this item
was about.** Both are now fixed:

- **`build:prod` was broken as shipped.** It ran `nest build && npm run copy:env`, and
  **`copy:env` does not exist** — `npm run build:prod` dies with `Missing script: "copy:env"`.
  Nothing in the repo referenced the script, so it was dead _and_ broken, and only on the
  production path. Deleted; `build` is the build.
- **`cross-env` was a devDependency, and `start:prod` is
  `cross-env NODE_ENV=production node dist/main`.** So the very failure class this item
  describes was already present at the _entry point_, one step past where the item was
  looking: a `--omit=dev` install builds nothing and also cannot start. Moved to
  `dependencies`, verified with `npm ls --omit=dev cross-env`.

**The general shape, worth carrying:** "production install" and "production run" are separate
questions, and a dependency audit that only asks which packages the _build_ needs will pass a
tree whose start command is missing. Check the entry point too.

**Effort:** XS, as predicted — the doc was the cheap part.

#### 36. i18n baseline on both sides, with extraction tooling

**Problem.** The wave-2 project runs `i18next` on backend _and_ frontend, with three separate
localization guides and a nine-script `i18n:*` toolchain (`extract`, `sync`, `types`, `status`,
`lint`). Retrofitting localization means touching every string in the app; none of that cost is
visible at template stage.

**Change.** Offer an optional i18n baseline: `i18next` + `react-i18next` wired on the
frontend, the `i18next-cli` extract/sync/types scripts, and one doc on where translated
content lives when it comes from the **database** rather than a JSON bundle — the case the
wave-2 project needed a dedicated guide for. **Effort:** M, optional.

#### 37. Request-scoped context (ALS/CLS) for multi-tenant apps

**Problem.** Passing tenant/user context down through every service signature is the
alternative, and it is the one that produces the cross-tenant bugs in #15 — one forgotten
parameter and a query runs unscoped.

**Change.** For projects that are multi-tenant from day one, document `nestjs-cls` (AsyncLocalStorage)
as the carrier for request-scoped tenant identity, populated in the auth guard from #15 and read
by the data layer. Not for single-tenant apps — it is real complexity. **Effort:** S (doc).

#### 38. Lint the docs — ✅ done 2026-08-08

**Landed as described:** `markdownlint-cli` at the root, `.markdownlint.json`, a `lint:docs`
script wired into `lint:ci` (so CI picked it up with no workflow change), and a separate
`lint:docs:fix` — the same check/fix split the ESLint scripts already use, for the reason in #7.

**It found a real one immediately, which is the whole argument for the item.** The table of
contents in `docs/environment_configuration_setup.md` linked to **"Security Best Practices"**
and **"Troubleshooting"**, neither of which exists in the document — and it omitted two sections
that do (`Usage Examples`, `Additional Resources`). A reader following that contents list hits
nothing and concludes the doc is incomplete rather than mis-indexed. The TOC now matches the
headings; the missing sections were **not** invented to satisfy the links.

**Correct the expectation this entry set: markdownlint does not check dead relative links.**
`MD051` validates in-page fragments (`#section`) only. Links to other files, and external URLs,
are unchecked — that needs a separate link-checker. The item still pays for itself, but not for
the reason written here.

**Configuration decisions, all deliberate rather than blanket suppressions:**

- `MD013` at **100** columns with `tables: false` and `code_blocks: false`. 100 is the house
  wrap already in use; tables are exempt because hand-aligning them is wasted effort, and code
  blocks cannot be rewrapped without changing what they say.
- `MD024` `siblings_only` — repeating `### Frontend` / `### Backend` under different parents is
  correct structure, not a defect.
- `MD049`/`MD050` pinned to explicit styles rather than left on `consistent`, so the rule cannot
  change its mind based on whichever emphasis happens to appear first in a file.

**The ignore file is load-bearing.** A bare `--ignore node_modules` covers only the **root**
`node_modules`; this is a workspaces monorepo, so `backend/` and `frontend/` have their own, and
the first run reported 791 line-length errors inside dependencies' own READMEs. `.markdownlintignore`
uses `**/node_modules/**`. Without it the lint is pure noise and would be turned off within a week.

**Verified by breaking it on purpose:** a planted `[link](#no-such-section)` made `lint:docs`
exit 1 naming the file and line; removing it returned to exit 0. **Effort:** XS, as estimated.

---

## Wave 4 — found while implementing the backlog

### 39. The frontend has no test runner — ✅ done 2026-08-08

**Landed as described:** vitest reusing `frontend/vite.config.ts`, `@testing-library/react` +
`jsdom`, `test` / `test:watch` in the frontend, aggregated at the root, and a root `npm test`
that runs **both** workspaces — which is what CI already invoked, so CI went from covering half
the repo to covering it without a workflow change. 17 specs: the six behaviours of #23's error
boundary (including reset-on-`resetKey`, the reason that item existed) and eleven over
`getAuthToken` and the axios interceptors — the 60-second refresh window, a malformed token
treated as expired rather than thrown, retry-once on 401, the `?reason=session-expired`
redirect, and the `errorCode` channel from #19.

**Four things this cost that the entry did not predict**, all of them silent:

- **`defineConfig` must be imported from `vitest/config`, `loadEnv` from `vite`.** The first is
  the same function widened with the `test` key — from `vite` it is a type error. The second is
  the trap: vitest 4 stopped re-exporting vite's other helpers, so taking `loadEnv` from
  `vitest/config` fails at _config-load_ time, which `type-check` cannot see.
- **A separate `vitest.config.ts` would have silently dropped every plugin and alias.** The test
  block belongs in the existing vite config, which is the whole reason vitest was chosen over
  jest here.
- **`globals: false` disables Testing Library's auto-cleanup.** It self-registers only under
  `globals: true`. Without an explicit `afterEach(cleanup)` in the setup file, rendered trees
  accumulate in one document and `getBy*` fails with "found multiple elements" — in whichever
  spec happens to run _second_, never the one at fault.
- **The default `forks` pool times out on a cold cache.** Observed exactly once, on the first
  run after install: `[vitest-pool]: Timeout waiting for worker to respond`, `Test Files no
  tests`, non-zero exit. Every re-run passed in 8s, so it is unreproducible on the machine that
  would have to fix it — and a cold cache is the state of every CI run. Pinned `pool: "threads"`,
  which was also ~40% faster cold.

**One React behaviour worth knowing before writing a boundary spec:** React re-renders a
throwing subtree a second time, synchronously, before handing the error to the boundary. A
"throw on the first render only" component therefore recovers on that internal retry and never
reaches the fallback — the spec has to control the throwing from outside the component.

**Problem.** `frontend/package.json` declares no test script and no runner. The backend has
Jest, `jest.config.js` at the root delegates to it, and CI runs `npm test` — so the pipeline
looks like it tests the project while covering exactly half of it, and the half with all the
user-facing logic is the uncovered one.

This surfaced while landing #23: the error boundary's whole purpose is behaviour under a
thrown error, and there was no way to exercise it. It shipped verified by compilation only.
The same gap covers the auth context, the axios interceptor's `errorCode` branching and the
token-expiry helper — all logic with branches worth asserting.

**Change.** Vitest (it reuses the existing Vite config and its `resolve.alias`, so the
`@common`/`@src` aliases work with no second resolver to keep in sync) plus
`@testing-library/react` and `jsdom`. Add `test` and `test:watch` to the frontend, aggregate
at the root, and have CI run both workspaces.

First specs, mirroring the backend's guard-first rule: the error boundary catches and resets
on `resetKey`; `readExpiry` returns null for a malformed token rather than throwing; the
response interceptor branches on `errorCode`.

**Effort:** S. **Note the ordering trap:** adding a runner after a UI exists means writing the
first test against code designed without testability in mind — cheap now, a project later.

### 40. `.gitignore` un-ignores four secret-shaped filenames — ✅ done 2026-08-08

**Problem.** The env protection is real — `.env` and `.env.*` are ignored, and
`git check-ignore` confirms `.env.production` and `.env.development` are covered. But the rule
is followed by un-ignore lines that punch holes in it at exactly the names that sound like they
hold production credentials. Verified committable on 2026-08-08:

```text
.env.project · .env.vault · supabase/.env.production · supabase/.env.preview
```

None of these files exists in the repo, so nothing is leaking today. That is what makes it a
template defect rather than an incident: the trap is armed for whichever generated project
creates one of those names, and `git status` will show it as a normal untracked file with no
warning at all. `.env.production.template` is also committable, which is correct — a template
of the file is the point.

**Change (landed).** The four un-ignore lines are gone, and the three per-name template
exceptions collapsed into one suffix rule: `!.env.example` plus `!.env*.template`. The point is
that the exception is now recognised by **suffix rather than by name** — a new environment needs
no new exception line, so the list cannot drift back into naming real files. A comment at the
rule says so, naming the four that were exposed.

`.env.project` and `.env.vault` are dotenv-vault concepts and this template does not use
dotenv-vault, so those two exceptions were serving nothing at all.

**Verified in both directions**, which is the only way this check is worth anything: 12 real
env filenames are ignored (including `supabase/.env.production`, `supabase/.env.preview` and a
nested `backend/.env.production`), 5 placeholder filenames stay visible, and
`git ls-files | git check-ignore --stdin` is empty — no already-tracked file was swallowed by
the tightened rule. One of the visible five, `supabase/.env.staging.template`, never had an
exception of its own; it passes because the suffix rule generalises, which is the property the
old list lacked.

**Found while scoping #34** (2026-08-08), which claimed the broader "nothing stops a commit" and
was wrong; this is the narrow, real version of it. Independent of any secrets-manager decision,
which is why it stayed here when #34 became project-level. **Effort:** XS.

### 41. ts-jest compiles with the root TypeScript, not the backend's — ✅ done 2026-08-08

**Found by a CI failure, and it was self-inflicted.** The `npm dedupe` in #8 moved the
root-hoisted TypeScript from 5.9.3 to 5.8.3. **ts-jest resolves TypeScript from the root**, not
from `backend/node_modules` where 6.0.3 lives — so every backend spec started dying with
`Debug Failure.` inside ts-jest's `hoist-jest` transformer. Nothing in the manifests changed;
a transitive version moved.

**Why it was not caught for hours: the ts-jest cache.** It lives outside the repo
(`%TEMP%/jest`) and is not keyed on the toolchain, so the local suite kept reporting
`9 passed` on cached output while every clean checkout failed. `npx jest --clearCache` reproduced
it instantly in the working tree. Treat a green local suite after any dependency change as
unverified until the cache is cleared.

**Fix, and the template is now on one TypeScript everywhere:**

- Root `package.json` declares `typescript` explicitly (`^6.0.3`). All three positions collapse
  onto a single hoisted 6.0.3 — the workspace-local copies are gone, and `npx tsc -v` at the
  root finally reports the version the code actually compiles with.
- Raising the root to 6.0.3 exposed the _real_ blocker, which was never the "5.8 vs 5.9" one:
  ts-jest compiles specs **one file at a time**, so TypeScript 6 computes the common source
  directory as that single file's folder and refuses to emit (`TS5011`). Fixed with
  `backend/tsconfig.spec.json` (`rootDir: "."`), named by the ts-jest transform. It cannot live
  in `tsconfig.json`: `rootDir: ./src` there puts `test/**/*` outside the root (`TS6059`).
  The transform uses the documented array form (`["ts-jest", { tsconfig }]`), not the legacy
  `globals` shape.

**Verified the way it should have been the first time:** a clean tree, `npm ci`, then all four
CI steps — `lint:ci`, `npm test`, `npm run build`, and the `dist/main.js` assertion — all green
with cold caches. **Effort:** S.

## Suggested order

Six passes are done. What remains is ordered by the same principle wave 3 established: the
items the field validated come first, and the ones the field shows do **not** get fixed later
(#21, #28) come before anything optional, because "we'll do it in the project" is now known to
mean "never".

### Done

1. **Build hygiene, in this exact order: #1 → #27 → #2, then #4** (2026-08-03). The first
   three are one dependency chain, established by measurement rather than preference: #1
   removes the stray `common/*.ts` that TS 7 rejects outright (`TS6059`), #27 turns on the
   strictness TS 7 would otherwise impose all at once, and only then does #2 drop the options
   TS 7 removed. In any other order the three failure classes arrive interleaved. Outcome:
   `start:prod` runs for the first time, and the template is on TypeScript 6.0.3 — TypeScript 7
   stays out until `@nestjs/cli` and `ts-jest` support it, see #2.
2. **Test & CI plumbing: #5, #33, #7** (2026-08-03), in that order — CI is only worth having
   once there is a type-check for it to run and a root Jest config for it to invoke. Brought
   half of #8 with it.
3. **Security baseline: #15, #16, #18, #19** (2026-08-05). One hardening pass; every item
   field-validated. #32 was in this pass on paper and was dropped from it: there is no
   scheduler to gate.
4. **The two that never get fixed downstream: #21, #28** (2026-08-05) — done before anything
   optional precisely because wave 3 showed they do not get done later.
5. **Frontend hardening: #22, #23, #24** (2026-08-05). Surfaced #39.
6. **#39 — a frontend test runner** (2026-08-08). Closes the pass above: CI's `npm test` now
   covers both workspaces instead of looking like it covered both while running one.
7. **#8 — `@types/node` alignment** (2026-08-08). The last half-done wave-1 item, and it
   retired a wrong diagnosis this backlog had been repeating.
8. **#35 — deploy constraints** (2026-08-08). Documented rather than scripted, because there is
   no deploy recipe here to attach to; it paid for itself by exposing two broken prod scripts.
9. **#40 — the `.gitignore` un-ignore holes** (2026-08-08), split out of #34.
10. **#13 and #38 — the gotchas doc, then the linter that guards it** (2026-08-08), in that
    order deliberately: linting an empty docs tree proves nothing.
11. **#3 — the editor's TypeScript SDK pin** (2026-08-12), after a full green audit of the
    previous pass. It updated the gotchas doc in the same commit, which is the rule #13 set:
    that doc had told the reader this repo does _not_ pin the SDK.
12. **#14 — the README truth-up** (2026-08-12), which stopped being cosmetic when its
    required-variables table turned out to be missing two variables Joi requires.
13. **#6 — containers** (2026-08-12), deliberately last of the infra items and deliberately not
    written until Docker was installed and the stack could actually be run. Every defect it
    found was invisible to a successful build.

### Next

**The claim that every open item is an absent feature was wrong, and #14 disproved it**
(2026-08-12): the README's required-variables table was missing two variables the Joi schema
requires, which is a live defect in shipped software — a clone following it hits a boot failure
the doc cannot explain. It survived because nobody re-derives a docs item from the code before
calling it cosmetic. Treat the remaining P3 items as unaudited rather than as known-harmless.

1. **The rest, per need** — #17/#29/#30/#31/#32 when the feature class first appears (uploads,
   webhooks, cron, runtime assets); #20 with the first real schema; #25/#26 with the first real
   UI; #36/#37 only for projects that are localized / multi-tenant from day one. #9/#10/#11 are
   optional patterns; #12 was decided against; #34 was decided against at template level.

**#13 (the gotchas doc) landed on 2026-08-08 and absorbed this whole list.** It was the
highest-leverage meta item precisely because the list below kept growing with every pass; it is
kept here as the record of what fed the doc, and as the checklist to compare against if the doc
is ever rewritten. Anything added to this backlog from now on should land in
`docs/monorepo-gotchas.md` in the same pass, or the two drift.

- _From the field:_ Tailwind layering · ESM-only deps in a CJS build · named-throttler
  overrides · origin trailing slashes · `tsc` not copying runtime assets (#31) ·
  devDependencies needed at build time and the one-deploy-late script trap (#35) · schedulers
  booting inside E2E (#32).
- _Found while doing the work here, all silent:_ a build that exits 0 and emits **nothing**
  when a stale `.tsbuildinfo` survives `deleteOutDir` (#4) · a lint that passes on
  `warn`-severity rules unless `--max-warnings 0` is set (#7) · a fixing linter in CI that
  repairs the defect and reports success (#7) · `jest --listTests` succeeding while `jest`
  fails, because listing loads no config (#5) · three files that must encode the build output
  layout identically (#1) · an omitted `types` array including **no** `@types` rather than all
  of them, while transitively-referenced ones still load and disguise the gap (#8) · a
  lockfile that keeps a superseded transitive copy until `npm dedupe`, so the manifest and the
  installed tree disagree (#8) · a `.d.ts` cannot hold the generator's runtime `Constants`
  export — `TS1254` (#1) · `npx tsc -v` at the root reporting a version nothing compiles with ·
  a test runner whose config import is valid to the type-checker and fatal at config-load time,
  and a worker-pool timeout that only ever fires on a cold cache — i.e. only in CI (#39).

**#38** (`markdownlint`) landed the same day, so that doc's own in-page links cannot rot —
though note it checks fragments only, not links to other files.

**The entries above are deliberately the stack-specific ones.** Their general form — a build
that reports success having emitted nothing, a check that passes because it examined nothing, an
option whose default inverted — is a different layer's concern and is kept wherever
cross-project lessons live. This backlog and the doc it fed hold the instances: the filenames,
the flags and the symptoms of _this_ stack. Keeping the law and the instance in one file is how
they end up contradicting each other.
