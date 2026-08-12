# Nest.js + Supabase + React + Tailwind TEMPLATE

This repository serves as a boilerplate/template for building full-stack applications using
Nest.js for the backend, Supabase for database and authentication, React with TypeScript for the
frontend, and Tailwind CSS for styling. It includes essential configurations, folder structures,
and scripts to help you (and me) get started a new project quickly.

---

## Tech Stack

### Frontend

- **Framework**: React 19.1 with TypeScript
- **State Management**: none — React Context (`AuthContext`, `ThemeContext`). No Redux; adding a
  store is a per-project decision
- **Routing**: React Router 7
- **Styling**: Tailwind CSS v4, via the `@tailwindcss/vite` plugin (no `tailwind.config.js`)
- **Build Tool**: Vite 7
- **Tests**: Vitest + Testing Library

### Backend

- **Framework**: Nest.js 11 with TypeScript
- **Database**: Supabase (PostgreSQL) — no ORM and no migrations directory
- **Authentication**: Supabase Auth with Google OAuth2, verified by a **global** guard: every
  route is protected unless it carries `@Public()`
- **Environment Configuration**: `@nestjs/config` with Joi validation
- **Tests**: Jest, plus an E2E suite that refuses any non-local database

Both workspaces compile under `strict` on TypeScript **6.x**. The 6.x line is deliberate: npm's
`latest` is 7.x, which ships no Compiler API and cannot build this stack.

---

## Project Structure

```bash
/Root
  /frontend          # React + Vite frontend (npm workspace)
  /backend           # Nest.js backend (npm workspace)
  /common            # Shared TypeScript types (supabase.types.d.ts)
  /docs              # Setup, deploy and troubleshooting docs — see the index below
  .github            # GitHub Actions CI
  .vscode            # Pins the editor's TypeScript to the workspace copy
  .env.development   # Root-level environment variables
```

The two workspaces are the only places anything is installed; `common/` is types only. Env files
live at the **root** and each side finds them one level up from its own directory, so commands
must run through the root scripts (they set the working directory) rather than by hand from the
repo root.

---

## Getting Started

### Prerequisites

- **Node.js 22** — the version in `.nvmrc`; `engines` enforces a floor of 20
- **npm** — the repo is an npm-workspaces monorepo and ships `package-lock.json`; yarn and pnpm
  resolve the workspaces differently and are untested here
- **Supabase Account**, with a `test_table` created by hand — the schema is not reproducible
  from this repo, and both the health check and the sample module query that table by name
- **VS Code** (optional) — open the **repo root**, so the TypeScript pin in `.vscode/` applies

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/Ermegilius/nest-supabase-react-tailwind-TEMPLATE.git
   cd nest-supabase-react-tailwind-TEMPLATE
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Set up environment variables:
   - Copy `env.example` to `.env.development` and fill in the required values. Note the
     asymmetry: the committed sample is **dotless**, the file you create is **dotted**. Only
     dot-prefixed env files are ignored by git, so a real env file that loses its dot is one
     `git add` away from being committed. The filename also always carries the `NODE_ENV`
     suffix — there is no plain `.env`, and nothing reads one.

4. Start the development servers:

   ```bash
   npm run dev
   ```

   This will start both the backend and frontend servers in development mode concurrently.

---

## Scripts

### Root-Level Scripts

- **Start Development**: `npm run dev`
- **Build**: `npm run build`
- **Test**: `npm test` — both workspaces. `npx jest` from the root runs the **backend only**
- **Lint**: `npm run lint` (check-only; `npm run lint:fix` fixes)
- **Everything CI gates on**: `npm run lint:ci` — lint + type-check for both workspaces, then
  `markdownlint`. Plain `npm run lint` is weaker than it looks
- **Clean**: `npm run clean:all`

### Frontend Scripts

- **Start Frontend**: `npm run start:frontend`
- **Build Frontend**: `npm run build:frontend`
- **Lint Frontend**: `npm run lint:frontend`
- **Test Frontend**: `npm run test:frontend` (Vitest; `test:frontend:watch` while working)

### Backend Scripts

- **Start Backend**: `npm run start:backend:dev`
- **Build Backend**: `npm run build:backend`
- **Lint Backend**: `npm run lint:backend`
- **Test Backend**: `npm run test:backend` (Jest; `test:backend:e2e` for the E2E suite)
- **Generate the OpenAPI schema**: `npm run openapi:generate` → `backend/openapi.json`, which is
  gitignored on purpose — regenerate it, do not commit it

### Continuous Integration

`.github/workflows/ci.yml` runs `npm ci` → `lint:ci` → `npm test` → `npm run build` on the Node
version in `.nvmrc`, then asserts that `backend/dist/main.js` exists — because a build can exit 0
having emitted nothing.

---

## Running in containers

Two images, built from the **repo root** as context so they can see the workspace manifests and
`common/`. The frontend image serves the built bundle with nginx and reverse-proxies `/api` to
the backend service, so the browser only ever talks to one origin.

```bash
export VITE_SUPABASE_URL=https://<project>.supabase.co
export VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
docker compose up --build
```

Then the app is on <http://localhost:8080> and the API is on <http://localhost:3000>.

**The two `VITE_*` variables above are build inputs, not runtime settings.** Vite compiles them
into the JavaScript bundle, so changing one requires rebuilding the frontend image —
`docker compose up` on its own will not pick it up. The build refuses to run if either is empty,
because an unset build argument arrives as an empty string and would otherwise produce a bundle
that silently talks to nothing.

**The backend's variables are separate, and exporting them in your shell is not enough.** Compose
uses your shell only to interpolate the compose file; what reaches the container is what
`docker-compose.yml` lists. Supply them either by creating `.env.production` at the repo root
(the file is optional — when it is missing, the backend exits with the exact list of variables
Joi wanted) or by exporting them, since each one is declared for pass-through.

`VITE_API_URL` defaults to the relative path `/api` on purpose: nothing about the deployment host
is baked into the bundle, and nginx routes the call to the backend container.

---

## Environment Variables

**The authoritative list is the Joi schema** in `backend/src/modules/app/app.module.ts`. It is
what actually refuses to boot, and `env.example` can drift from it. The table below is that
schema at the time of writing.

### Required — the backend will not start without these

| Variable                      | Description                          |
| ----------------------------- | ------------------------------------ |
| SUPABASE_PROJECT_ID           | Supabase project ID                  |
| SUPABASE_DB_PASSWORD          | Supabase database password           |
| SUPABASE_URL                  | Supabase project URL                 |
| SUPABASE_STORAGE_URL          | Supabase storage URL                 |
| SUPABASE_PUBLISHABLE_KEY      | Prefix `sb_publishable_` is enforced |
| SUPABASE_SECRET_KEY_DEFAULT   | Prefix `sb_secret_`; backend only    |
| VITE_SUPABASE_URL             | Supabase URL for the frontend        |
| VITE_SUPABASE_PUBLISHABLE_KEY | Publishable key for the frontend     |

### Optional — validated, with a default

| Variable        | Default                     | Description                                |
| --------------- | --------------------------- | ------------------------------------------ |
| NODE_ENV        | `development`               | One of `development`, `production`, `test` |
| PORT            | `3000`                      | Backend server port                        |
| ALLOWED_ORIGINS | `http://localhost:8000`     | CORS allow-list — see below                |
| VITE_API_URL    | `http://127.0.0.1:3000/api` | Backend API URL used by the frontend       |

`ALLOWED_ORIGINS` takes no trailing slash: a browser's `Origin` header never carries one, so an
entry that does matches nothing and the request is rejected with a CORS error that names no
cause. Unknown variables are allowed through, and all validation errors are reported at once
rather than one per restart.

---

## Folder Structure

### Frontend

- **`src/components`**: Reusable UI components (e.g., `Auth`, `Navigation`, `Footer`)
- **`src/context`**: React Context providers (e.g., `AuthContext`, `ThemeContext`)
- **`src/hooks`**: Custom React hooks (e.g., `useAuth`, `useTheme`)
- **`src/pages`**: Page components (e.g., `LoginPage`, `LandingPage`)
- **`src/router`**: Route configuration
- **`src/api`**: API services and Axios configuration
- **`src/supabase`**: Supabase client setup

### Backend

- **`src/modules`**: Nest.js modules (e.g., `app`, `supabase`, `test-data`)
- **`src/common`**: Shared utilities and types
- **`src/main.ts`**: Application bootstrap file

### Common

- **`common/supabase.types.d.ts`**: Shared Supabase types for frontend and backend. Must stay
  declaration-only — a regular `.ts` here nests the backend build output. Regenerate with
  `npm run generate:types`.

---

## Docs

| Doc | Read it when |
| --- | --- |
| [`docs/environment_configuration_setup.md`](docs/environment_configuration_setup.md) | Setting the project up for the first time — env files, Supabase keys, how the two sides find their configuration |
| [`docs/deployment.md`](docs/deployment.md) | Deploying. The production path differs from development at every step, and nothing in CI exercises it |
| [`docs/monorepo-gotchas.md`](docs/monorepo-gotchas.md) | Something has already broken and the error message does not name its cause — indexed by symptom |

`CLAUDE.md` in the repo root carries the same landmines as rules, for AI coding assistants.
`IMPROVEMENT_PLAN.md` is this template's own backlog: it describes what has **not** been built
yet, so read it as a roadmap, not as documentation of the current code.

---
