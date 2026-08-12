# Monorepo gotchas

Things about this stack that cost someone real time, written down so the next project does not
rediscover them. Every entry was observed in this repository, not collected from the internet.

**This document is organised by symptom** — what you actually see when you hit the problem —
because that is the state you are in when you need it. `CLAUDE.md` in the repo root covers much
of the same ground organised as rules ("do not do X"); it is the better read _before_ you change
something, this one is the better read _after_ it breaks. Where a rule has to be obeyed rather
than merely understood, `CLAUDE.md` is authoritative.

Nearly every entry below is a case where **the tool reported success**. These are not crashes —
they are green builds, passing lints and clean exits on top of a broken thing, which is why each
one cost hours rather than minutes. Expect to find them by noticing a wrong result, not by
reading an error.

---

## The build

**`nest build` exits 0 and `dist/` is empty.**
`nest-cli.json` sets `deleteOutDir: true`, so `dist/` is wiped before every build. If
`incremental` is on, the surviving `.tsbuildinfo` convinces `tsc` nothing changed and it emits
nothing — successfully. It only appears from the **second** build onward, so a clean CI checkout
never reproduces it. Do not add `incremental` to `backend/tsconfig.json`. The stale file is
`backend/tsconfig.build.tsbuildinfo`, named after `tsconfig.build.json`; deleting the obvious
`tsconfig.tsbuildinfo` does nothing.

**Production start fails with "Cannot find module" while dev works fine.**
The emit landed somewhere other than where the start script looks. A regular `.ts` file under
`common/` gets pulled into the backend's program from outside `src`, which moves the computed
root directory up and nests the whole output (`dist/backend/src/main.js`). Keep `common/`
free of `.ts` — only `supabase.types.d.ts` belongs there. Dev is unaffected because
`nest-cli.json` resolves its entry point independently, which is exactly why nobody notices.

**Three files encode the output layout and must move together:** `rootDir` in
`backend/tsconfig.build.json`, `entryFile` in `backend/nest-cli.json`, and `start:prod` in
`backend/package.json`. Change one and dev keeps working while production start does not.

**A runtime asset under `src/` is missing at runtime.**
`tsc` emits compiled TypeScript and nothing else. Email templates, `.hbs`/`.json` fixtures and
SQL files are silently absent from `dist/`; the build is green and the feature fails the first
time it reads the file, in production only. Not applicable yet — this template has no non-TS
assets under `backend/src` — but it arrives with the first one, and needs an explicit copy step
chained into `build`.

## Types

**Every backend spec fails with `Debug Failure.` from inside ts-jest.**
ts-jest resolves TypeScript from the **root** `node_modules`, not from `backend/`. If the root
copy drifts to a version its transformer dislikes, every suite dies before running a single
test. The root `package.json` therefore pins `typescript` explicitly, so all three positions
collapse onto one hoisted copy instead of inheriting whatever a transitive dependency wins.
An `npm dedupe` once moved that copy from 5.9.3 to 5.8.3 and broke the whole backend suite.

**Every backend spec fails with `TS5011` about the common source directory.**
ts-jest compiles specs one file at a time, so TypeScript 6 sees a single file and demands an
explicit `rootDir`. `backend/tsconfig.spec.json` supplies it and the ts-jest transform names it.
`tsconfig.json` cannot carry the fix — `rootDir: ./src` there pushes `test/**/*` outside the
root and trades this error for `TS6059`.

**Deleting the `types` array from `backend/tsconfig.json` breaks every spec.**
It does not fall back to "discover everything" — modern TypeScript auto-includes **nothing**
when `types` is absent, and the old behaviour is now spelled `"types": ["*"]`. So removing the
line empties the type set instead of widening it. `typeRoots` cannot substitute; it only selects
where the wildcard looks. The confusing part: `node` and `express` still resolve, because other
declaration files pull them in via `/// <reference types="node" />`, so only the packages nothing
references — `jest` — go missing, and it looks like a per-package bug. Consequence: a newly
installed `@types/*` package is invisible until it is added to that array.

**Do not upgrade to TypeScript 7, and do not trust npm's `latest`.**
`latest` is 7.x; this stack cannot build with it. TypeScript 7 ships only the `tsc` binary with
no programmatic Compiler API, so `nest build` fails with
`tsBinary.getParsedCommandLineOfConfigFile is not a function`, and `ts-jest` declares
`"typescript": ">=4.3 <7"`. The application code itself is 7-clean; this is a toolchain wait.
Pin the 6.x line.

**The editor shows errors the build does not.**
VS Code ships its own TypeScript, and when it is newer than the workspace's it invents
deprecations and errors that no build ever sees — the sharper case here, since npm's `latest` is
7.x and the workspace is deliberately held on 6.x. `.vscode/settings.json` pins
`js/ts.tsdk.path` to `node_modules/typescript/lib` and prompts you to accept it, so this should
not arise; if it still does, the prompt was declined once — pick the workspace version from the
status bar.

**The pin's setting names changed in VS Code 1.121 (May 2026)**, and the old ones are the ones
every tutorial still shows. `typescript.tsdk` and `typescript.enablePromptUseWorkspaceTsdk`
became `js/ts.tsdk.path` and `js/ts.tsdk.promptToUseWorkspaceVersion`. The old pair still works,
so writing it costs only a deprecation squiggle — but it is a squiggle in a file that ships to
every project cloned from here, and the two pairs cannot both be set without re-raising it. This
repo uses the new names; on VS Code older than 1.121 they are unknown and the pin silently does
nothing, so pick the workspace version from the status bar instead of adding the legacy keys
back.

Both the setting and the TypeScript it points at exist only at the **repo root**:
`.vscode/` is there, and so is the single hoisted `node_modules/typescript` — neither workspace
carries its own copy. Open `backend/` or `frontend/` as the folder and the pin is not loaded at
all, so the editor silently reverts to its bundled compiler. Open the repo root.

**`TS1254` when regenerating Supabase types.**
The generator emits `export const Constants = {…} as const`, a runtime value, and an object
initializer is illegal in a declaration file. That is why `npm run generate:types` writes a
`.ts`, emits the declaration from it, then deletes it — do not "simplify" it into a single
redirect into a `.d.ts`.

## Tests

**The suite passes locally and the identical commit fails in CI.**
ts-jest caches compiled output outside the repo (`%TEMP%/jest`, `/tmp/jest_*`), and the cache
survives dependency changes. A toolchain break — a moved TypeScript version, a changed
transform — keeps passing locally on cached output while every clean checkout fails. This
happened on 2026-08-08 and the local suite stayed green for hours. Before trusting a green run
after any dependency or tsconfig change: `npx jest --clearCache`, then run it again.

**`jest --listTests` succeeds and `jest` fails.**
Listing finds spec files with Jest's default matching without loading any config, so it proves
nothing about whether they can run. Run them.

**`npx jest` from the root is only half the suite.**
The two workspaces use different runners: jest for the backend, vitest for the frontend. The
root `jest.config.js` delegates to the backend only. `npm test` runs both — that is the command
CI uses, and the one to keep.

**A bare `jest` run does not load `.env.development`.**
Jest sets `NODE_ENV=test` itself when it is unset, so the `process.env.NODE_ENV || 'development'`
expression never reaches its fallback. Worth knowing before debugging a problem that is not
there.

**The frontend test config lives in `frontend/vite.config.ts`, and its `defineConfig` must come
from `vitest/config`.** It is the same function widened with the `test` key; from `vite` it is a
type error. `loadEnv` must still come from `vite` — vitest no longer re-exports it, and taking it
from `vitest/config` fails when the config loads, which type-checking cannot catch. Do not split
the test settings into a separate `vitest.config.ts`: it would silently drop every plugin and
alias declared in the vite config.

**A spec passes alone and fails when run second, with "found multiple elements".**
Testing Library registers its automatic cleanup only under `globals: true`, which is off here.
`frontend/src/test/setup.ts` calls `afterEach(cleanup)` by hand. Without it, rendered trees
accumulate in one document and the failure surfaces in whichever spec happens to run second —
never the one at fault.

**`[vitest-pool]: Timeout waiting for worker to respond`, `Test Files no tests`.**
Cold-cache worker startup exceeding the timeout. The pool is pinned to `threads` for this
reason; the default `forks` pool spawns a process per worker, which is slow enough on a cold
cache to trip it. It reproduces only on a cold run — that is every CI run and no local re-run.

**The E2E suite refuses to start.**
`backend/test/global-setup.ts` rejects any `SUPABASE_URL` that is not a local host. That is
deliberate: an E2E suite pointed at a shared database mutates it. The escape hatch is
intentionally awkward and logs a warning.

## Lint and CI

**ESLint printed the problem and the run passed.**
Several backend rules are `warn`, and ESLint exits 0 on warnings. Without `--max-warnings 0` the
lint step is decorative. Both workspaces set it.

**Never let CI run a lint that can fix.**
An auto-fixing linter in CI repairs the defect in a throwaway checkout and reports success; the
commit still contains it. `lint` checks, `lint:fix` fixes, and CI calls `lint:ci` (lint, then
type-check).

**`type-check` overlaps `lint` far less than it looks.**
When an unused variable was planted deliberately, ESLint passed it as a warning and `type-check`
was the step that failed the run (`TS6133`). Keep both.

**CI asserts `backend/dist/main.js` exists after building**, because the build can exit 0 having
emitted nothing. A deploy script should assert the same thing.

## Environment and runtime

**Env files are found relative to the working directory, not the repo.**
`backend/src/modules/app/app.module.ts` loads `../.env.${NODE_ENV}` and `frontend/vite.config.ts`
sets `envDir: "../"`. Both mean "one level up from **the workspace directory**", so both are
correct only when the process starts inside `backend/` or `frontend/`. The root scripts use
`npm --workspace`, which sets that. A hand-run `nest start` from the repo root looks for the env
file outside the repository.

**There is no plain `.env`.** The filename always carries the `NODE_ENV` suffix, and `cross-env`
in the backend scripts is what sets it. An unset `NODE_ENV` falls back to `development` — in
production that silently loads the development file rather than failing.

**Anything named `VITE_*` is public.** It is compiled into the client bundle and readable in any
user's devtools. Two of the required variables are `VITE_`-prefixed by design. Never put a real
secret behind that prefix, and do not assume a secrets manager protects them — it protects the
path up to the build, not after it.

## Frontend

**A custom CSS class silently defeats a Tailwind utility.**
In Tailwind v4 every utility lives in the `utilities` cascade layer, and **unlayered author CSS
beats layered CSS regardless of specificity or source order**. A plain `.foo { display: flex }`
in `index.css` overrides `hidden`/`lg:flex` on the same element. Author custom classes inside
`@layer components { … }` from the first line — retrofitting flips precedence app-wide.

**`React.lazy` needs a default export.** For a named export, use
`.then((m) => ({ default: m.X }))`. The layout shell stays eagerly imported on purpose: it wraps
the lazy pages, so splitting it would only add a request waterfall.

**"useAuth must be used within AuthProvider", intermittently.**
Something unmounted the provider while consumers were still mounted — usually an early
`return <Spinner/>` added above the Provider to gate on loading. Render loading states inside the
tree, never instead of the Provider.

**Memoising a context value achieves nothing on its own.** An unstable callback reference inside
the value object defeats the `useMemo` on every render. The callbacks and the value have to be
memoised together.

## Deploy

**A production install cannot build.** `typescript`, `@nestjs/cli` and `vite` are
devDependencies, so `npm ci --omit=dev` followed by a build fails on a missing binary. Install
everything, build, and prune afterwards. See `deployment.md`.

**`start:prod` fails on a pruned tree even though the build succeeded.**
It runs `cross-env NODE_ENV=production node dist/main`, so `cross-env` is a **runtime**
dependency of the backend and must stay in `dependencies`. Checking only what the build needs
passes a tree whose start command is missing.

**A fix to a deploy script takes effect one deploy late**, because the running deploy already
read the old copy. The first run after the fix fails identically. Re-run once before debugging.

## Dependencies and tooling

**You changed a version in `package.json`, ran `npm install`, and nothing moved.**
A superseded transitive copy can keep the hoisted position while both workspaces install
duplicates below it — briefly three copies where there were two. This happened aligning
`@types/node`; `npm dedupe` is what collapsed it. Check the result on disk
(`node_modules/<pkg>/package.json`), not in the manifest.

**Two workspaces pinning different majors of the same `@types` package** produce workspace-local
copies that shadow the hoisted one. Both are aligned on `@types/node` 22, matching `.nvmrc`;
keep them aligned.

**OpenAPI depends on building with `nest build`.** The schema is inferred by the
`@nestjs/swagger` CLI plugin, a Nest-CLI compiler transformer. Switch the backend to plain `tsc`
and the plugin stops running: the build stays green and the schema quietly loses its inferred
types. `openapi.json` is gitignored on purpose — a stale committed schema is the drift that
adopting OpenAPI was meant to end.

**The `.gitignore` env exceptions are keyed to suffixes on purpose** — `!.env.example` and
`!.env*.template`, never a real filename. Four real names were un-ignored here until
2026-08-08 (`.env.project`, `.env.vault`, `supabase/.env.production`, `supabase/.env.preview`),
which would have let whichever project created one commit it with nothing looking unusual. Do
not add a name-shaped exception; a new environment needs no new line. After any edit here, run
`git check-ignore -v` on concrete filenames in **both** directions — that real env files are
ignored, and that the placeholders are still visible.

**The committed sample is `env.example`, without a leading dot, and that is deliberate.** Tools
that hide or block env files key on the dot, so a dotted sample is invisible to some of the
things that need to read it. The cost is that the dot is what every guard here matches: a real
env file spelled without one is ignored by neither the rules above nor any other dot-keyed
protection. The `.gitignore` therefore carries a second, dotless block (`env`, `env.*`, with the
same two suffix exceptions) so the mistake fails closed. Copy `env.example` **to a dotted name**
— `.env.development` — and never the reverse.

## Containers

Every entry here was found by building and running the stack on 2026-08-12, not by reading docs.
None of them fails the build on its own.

**`VITE_*` variables are compiled into the bundle, so they are build arguments.** Passing them as
runtime environment to the nginx container does nothing — the values were fixed when the bundle
was produced. Verified by building with a marker value and finding it verbatim in
`dist/assets/`. An unset one arrives as an **empty string**, so the build succeeds and ships a
client configured with nothing; `frontend/Dockerfile` refuses to build on an empty value.

**Exporting a variable in your shell does not put it inside a container.** Compose reads the
shell only to interpolate `docker-compose.yml`; the container receives what that file lists under
`environment` or `env_file`. A stack that runs locally but dies in compose with "Config
validation error" is almost always this. The bare `- NAME` form passes a host value through when
set and injects nothing when unset, so it does not clobber `env_file`.

**Do not guard a build argument with `${VAR:?message}` in compose.** Interpolation runs over the
whole file on _every_ subcommand, so that guard makes `docker compose ps` and `logs` fail too.
Put the refusal in the Dockerfile, where it fires only during the build that needs the value.

**`location /api/` does not match a request for `/api`.** The backend's liveness route is `/api`
exactly; with a trailing slash on the location that request falls through to the SPA block and
answers 301, while every deeper path proxies correctly — so the mistake looks like a working
proxy. Use `location /api` and keep `proxy_pass http://backend:3000;` without a trailing path, or
the prefix is stripped and everything 404s.

**The container's working directory is part of the configuration contract.** `app.module.ts`
resolves `../.env.${NODE_ENV}` against the process CWD, so the runtime stage sets
`WORKDIR /app/backend` to reproduce the layout the app expects. No env file ships in the image:
`@nestjs/config` tolerates its absence and Joi validates `process.env`, confirmed by booting the
image with no file present.

---

## Not yet applicable, but arriving with the feature

These have no code to attach to in this template. They are here so the first project to add the
feature does not pay for the lesson again.

- **Rate limiting.** The throttler tiers are **named** (`short`/`medium`/`long`), so a per-route
  `@Throttle({ default: … })` overrides nothing and the route silently keeps the global limits.
  Override a tier by its name.
- **CORS allow-lists.** Strip trailing slashes when parsing an origins list — the browser's
  `Origin` header never has one, so `https://app.example.com/` in env never matches.
- **File uploads.** Trust sniffed magic bytes, never the client-declared MIME type, for the
  allow-list, the stored object key and the stored `Content-Type`. Note that `file-type` v17+ is
  ESM-only: in a CJS-compiled Nest app a plain `import()` gets down-levelled to `require()` by
  `tsc`, so it needs a real dynamic import helper.
- **Schedulers.** Register `ScheduleModule.forRoot()` behind a predicate rather than
  unconditionally. An E2E run loads the whole `AppModule` and will otherwise start real cron jobs
  against whatever database the test environment points at.
- **Alpine build images.** The images here build on `node:22-bookworm-slim` rather than alpine,
  which sidesteps the musl question entirely rather than answering it. If you switch a build
  stage to alpine and it fails on a `*-linux-x64-musl` package, regenerate the lockfile on Linux
  or use `npm install` in that stage. The runtime image for the frontend is `nginx:alpine` and
  is unaffected — it compiles nothing.
