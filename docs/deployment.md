# Deployment

What a deploy of this template has to get right. Everything below was verified against this
repository's manifests and scripts, not assumed from general practice.

This is not a deploy recipe — there is no Dockerfile and no deploy script in this repo. It is
the set of constraints any recipe you write has to satisfy.

## The build needs devDependencies

**Never `npm ci --omit=dev` and then build.** The build tooling lives in `devDependencies`:

| Package | Provides | Declared in |
| --- | --- | --- |
| `@nestjs/cli` | `nest build`, and the swagger CLI plugin that infers the OpenAPI schema | `backend` devDependencies |
| `typescript` | the compiler `nest build` drives | both workspaces' devDependencies |
| `vite` | the frontend build | `frontend` devDependencies |

A production install therefore cannot build, and the failure is a missing binary rather than
anything that names the real cause.

The order that works:

```bash
npm ci            # everything, dev included
npm run build     # backend -> backend/dist, frontend -> frontend/dist
npm prune --omit=dev   # optional: drop dev packages afterwards, if the same tree is shipped
```

Prune **after** the build, or build in one stage and carry `dist/` plus a separately-installed
production `node_modules` into the runtime stage. Both orders are fine; installing production-only
first is the one that is not.

## What the runtime actually needs

The compiled backend is started by `npm run start:prod`, which is
`cross-env NODE_ENV=production node dist/main`.

**`cross-env` is a runtime dependency of the backend, not a dev one**, and it must stay that way.
It is the first thing the production start command runs, so a `--omit=dev` install that treats it
as tooling breaks the entry point itself — the build succeeds and the process never starts. If you
set `NODE_ENV` through the environment instead (a container `ENV`, a systemd unit, a platform
config), `node dist/main` is enough and `cross-env` stops mattering; do not drop it from
`dependencies` while `start:prod` still calls it.

Do not skip setting `NODE_ENV` altogether. The backend resolves its env file from it, and the
fallback is `development` — an unset `NODE_ENV` in production loads the development env file
rather than failing.

## Env files are resolved relative to the working directory

`backend/src/modules/app/app.module.ts` loads `../.env.${NODE_ENV}` and
`frontend/vite.config.ts` sets `envDir: "../"`. Both mean "one level up from **the workspace
directory**", so both are correct only when the process starts inside `backend/` or `frontend/`.
The root scripts use `npm --workspace`, which sets that working directory; a hand-rolled deploy
that runs `node backend/dist/main` from the repo root looks for the env file outside the
repository and finds nothing.

There is no plain `.env` — the filename always carries the `NODE_ENV` suffix.

## Verify the build produced something

`nest build` can exit 0 having emitted nothing (see `CLAUDE.md` on `incremental`). CI asserts
`backend/dist/main.js` exists after building for exactly this reason; a deploy script should make
the same assertion before it ships or restarts anything. An empty `dist/` reaches the runtime as
"Cannot find module", long after the step that was supposed to catch it.

## The one-deploy-late trap

A deploy script that the running deploy has **already read** takes effect one deploy later. When
the fix to a broken deploy is a change to the deploy script itself, the run that is supposed to
carry the fix still executes the old copy — so the first run after the fix fails identically, and
it looks like the fix did not work. Expect it, and re-run once before debugging further.
