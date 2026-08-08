// Root Jest config for the monorepo.
//
// Without this file, `npx jest` from the repo root still *finds* the backend specs (Jest's
// default testMatch scans the whole tree) but loads none of the backend's config — so there
// is no ts-jest transform, Babel is used instead, and every TypeScript spec reports as a
// FAILED suite. A false failure, not an obvious misconfiguration. Editor runners such as
// vscode-jest launch from the root and hit exactly this.
//
// `projects` delegates to the backend workspace, whose Jest config lives in its package.json.
// The e2e suite keeps its own config (backend/test/jest-e2e.json) and is run via
// `npm run test:backend:e2e`, not from here.
//
// This covers the BACKEND ONLY. The frontend runs on vitest (it reuses vite.config.ts, so the
// `@common`/`@src` aliases need no second resolver) — `npx jest` from the root will not run a
// single frontend spec. `npm test` at the root runs both; that is the command CI uses.
module.exports = {
  projects: ["<rootDir>/backend"],
};
