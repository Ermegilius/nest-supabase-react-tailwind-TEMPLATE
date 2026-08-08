import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Adds the DOM matchers (toBeInTheDocument, toHaveTextContent, …) to vitest's `expect`,
// types included. The "/vitest" entry point is the one that registers with vitest rather
// than jest — importing "@testing-library/jest-dom" bare registers nothing here.
import "@testing-library/jest-dom/vitest";

// Testing Library auto-registers this only when `globals: true`. It is off (see
// vite.config.ts), so without this line rendered trees pile up in the same document and
// `getBy*` starts failing with "found multiple elements" in whichever spec runs second.
afterEach(cleanup);
