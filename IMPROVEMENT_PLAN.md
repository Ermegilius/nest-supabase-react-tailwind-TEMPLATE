# Improvement plan

Lessons distilled from building **url-checker** (a NestJS + React/Vite + Tailwind app) on
top of this template. Each item records the problem that actually surfaced during that
build, the concrete change for this template, and a rough effort estimate.

Priorities: **P0** = cheap build/DX papercuts we hit head-on · **P1** = missing
infrastructure that proved its worth · **P2** = optional patterns · **P3** = docs/meta.

---

## P0 — Build & DX papercuts (cheap, high impact)

### 1. Flatten the backend `dist/` (drop the `dist/backend/main` nesting)

**Problem.** When a regular `.ts` file lives in `common/` and the backend `tsconfig`
includes `../common/**/*`, that file is pulled into the backend's tsc program. Because it
sits outside `src`, TypeScript computes the "common source directory" as the parent, and
the emit gets nested — that is exactly why `start:prod` here runs `node dist/backend/main`
instead of `node dist/main`.

**Root cause in this repo.** `common/` ships **both** `supabase.types.d.ts` **and**
`supabase.types.ts` (duplicates). The `.ts` is a compiled source outside `src` → nesting.

**Change.**

- Keep only the **`.d.ts`** (type-only, excluded from rootDir computation); delete
  `common/supabase.types.ts`.
- Generate types straight to a declaration file:
  `supabase gen types typescript --project-id <id> > common/supabase.types.d.ts`.
- Set an explicit `"rootDir": "./src"` in `backend/tsconfig.json`.

**Result.** Flat output (`dist/main.js`); `start:prod` simplifies to `node dist/main`.
**Effort:** S.

### 2. Modernize `backend/tsconfig.json` (TS 7.0 deprecations)

**Problem.** The current config uses `moduleResolution: "node"` and `baseUrl`, both
deprecated and slated for removal in TS 7.0; the editor (esp. a newer bundled TS) flags
them and the implied `rootDir`.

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
    "paths": { "@common/*": ["../common/*"] }
  }
}
```

Use the `node:` protocol for built-ins (`import { randomUUID } from 'node:crypto'`).
**Effort:** S.

### 3. Pin the workspace TypeScript SDK in `.vscode/settings.json`

**Problem.** VS Code ships its own TypeScript; when it is newer than the project's, it
raises phantom deprecation/errors the actual build never sees (we lost real time to a
bundled TS 6.x vs workspace 5.9.x mismatch). The current `.vscode/settings.json` only sets
CSS-lint options — it does **not** pin the SDK.

**Change.**

```jsonc
{
  "typescript.tsdk": "node_modules/typescript/lib",
  "typescript.enablePromptUseWorkspaceTsdk": true
}
```

Note: in a multi-root window the status-bar TS/Jest stats mix projects — prefer opening a
generated project as its own folder. **Effort:** XS.

### 4. Make `start:dev` watch reliable

**Problem.** `nest start --watch` + `deleteOutDir: true` + `incremental: true` race: the
output dir is wiped, but a stale `.tsbuildinfo` makes tsc think nothing changed, so it
emits nothing and the run crashes with `Cannot find module .../dist/main`.

**Change.** Drop `incremental` from `tsconfig` (or remove `deleteOutDir` from
`nest-cli.json`); `.tsbuildinfo` is already gitignored. Optionally run dev from source with
`ts-node-dev --respawn --transpile-only src/main.ts`. **Effort:** XS.

### 5. Add a root Jest config for the monorepo

**Problem.** Jest config lives only in `backend/package.json`. An editor Jest runner (e.g.
vscode-jest) launched from the repo root finds no config, falls back to Babel, and can't
transpile the TypeScript → false "failures"; watch-mode also reports "no tests found".

**Change.** Add `jest.config.js` at the root:

```js
module.exports = { projects: ['<rootDir>/backend'] };
```

Now `npx jest` and editor runners work from the root. Add `isolatedModules: true` for
ts-jest under nodenext, and verify ts-jest supports Jest 30 (this repo pairs
`jest@30` with `ts-jest@29` — bump if needed). **Effort:** S.

---

## P1 — Missing infrastructure

### 6. Docker (multi-stage images + compose)

**Problem.** The template has no containerisation; url-checker needed it, and a clean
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

**Caveat.** Native build deps (Rollup / Tailwind-oxide / esbuild) on alpine/musl: npm 11
lockfiles usually carry cross-platform optional deps, but if a build fails on
`*-linux-x64-musl`, regenerate the lockfile on Linux or use `npm install` in the build
stage. **Effort:** M.

### 7. Continuous integration (GitHub Actions)

**Problem.** No `.github/`. Build/lint/test were re-run by hand at every step.

**Change.** `.github/workflows/ci.yml` on PR + `main`: `npm ci` → `lint` → `type-check`
→ `test` → `build` for both workspaces, with npm caching. **Effort:** S.

### 8. Pin the Node version and align `@types/node`

**Problem.** Nest 11 needs Node ≥ 20; nothing records the expected version. `@types/node`
is also skewed (`^22` in backend vs `^24` in frontend).

**Change.** Root `engines: { "node": ">=20" }`, a `.nvmrc` (e.g. `22`), and a single
`@types/node` major across workspaces. **Effort:** XS.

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

### 12. Pre-commit hooks (husky + lint-staged)

**Lesson.** Formatting was run manually and is easy to forget.

**Change.** `husky` `pre-commit` → `lint-staged` running Prettier (+ the existing
`prettier-plugin-tailwindcss`) and ESLint on staged files. **Effort:** S.

---

## P3 — Docs & meta

### 13. A "monorepo gotchas" doc

Capture everything above (tsconfig deprecations, the `.d.ts` vs `.ts` nesting, SDK pinning,
Jest-from-root, the dev-watch incremental race, Docker native-deps, and the fact that build
tooling often runs from an unexpected CWD) in `docs/` so the next project generated from
this template doesn't rediscover them. **Effort:** S.

### 14. README & docs index polish

Add run instructions (npm **and** Docker), a screenshot convention, and a docs index table
in the README (this repo already has a `docs/` folder — formalise the index the way
url-checker did). **Effort:** XS.

---

## Suggested order

1. **P0 #1–#5** — a focused "build hygiene" pass (half a day); removes the papercuts every
   generated project would otherwise inherit.
2. **P1 #6–#8** — Docker + CI + Node pinning; makes generated projects shippable and
   reproducible out of the box.
3. **P2/P3** — adopt per need; #13 (gotchas doc) is the highest-leverage of the rest because
   it preserves the reasoning behind #1–#8.
