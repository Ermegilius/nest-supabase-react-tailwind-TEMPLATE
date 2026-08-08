// `defineConfig` comes from vitest/config, not vite: it is the same function widened with the
// `test` block below. Importing it from "vite" makes that block a type error, and splitting the
// test settings into a separate vitest.config.ts would silently drop every plugin and alias here.
// `loadEnv` still comes from vite — vitest 4 stopped re-exporting vite's other helpers, and
// taking it from vitest/config fails at config-load time, not at type-check time.
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import path from "path";
import fs from "fs";
import tailwindcss from "@tailwindcss/vite";

console.log("VITE CONFIG LOADED");
console.log("__dirname:", __dirname);
console.log("Common path:", path.resolve(__dirname, "../common"));
console.log(
  "Common exists:",
  fs.existsSync(path.resolve(__dirname, "../common")),
);
console.log(
  "Supabase types exists:",
  fs.existsSync(path.resolve(__dirname, "../common/supabase.types.d.ts")),
);

export default defineConfig(({ mode }) => {
  // Load env files from the root directory (one level up)
  const env = loadEnv(mode, path.resolve(__dirname, ".."), "");

  console.log("🎨 Vite Config Loaded");
  console.log("📦 Mode:", mode);
  console.log("🔌 API URL:", env.VITE_API_URL);
  console.log("🌐 Port:", env.VITE_PORT || "8000");

  return {
    plugins: [
      react(),
      tailwindcss(), // Use Tailwind v4 for the project
      tsconfigPaths({
        root: __dirname,
        projects: ["./tsconfig.app.json"],
      }),
    ],
    resolve: {
      alias: {
        "@common": path.resolve(__dirname, "../common"),
        "@src": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      port: parseInt(env.VITE_PORT || "8000"),
      proxy: {
        "/api": {
          target: env.VITE_API_URL || "http://127.0.0.1:3000",
          changeOrigin: true,
          secure: false,
        },
      },
    },
    envDir: "../",
    test: {
      // jsdom, because every first spec here touches the DOM or a browser global.
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      include: ["src/**/*.{test,spec}.{ts,tsx}"],
      // No `globals: true` — specs import `describe`/`it`/`expect`/`vi` from "vitest"
      // explicitly, so nothing has to be added to the `types` array of tsconfig.app.json.
      // The cost is that Testing Library's auto-cleanup does not self-register; setup.ts
      // registers it by hand.
      restoreMocks: true,
      // Threads, not the default `forks`. Spawning a child process per worker and standing
      // jsdom up inside it is slow enough on a cold cache to exceed vitest's
      // wait-for-worker timeout — observed as `[vitest-pool]: Timeout waiting for worker to
      // respond`, with `Test Files no tests` and a non-zero exit. It reproduces only on a
      // cold run, which is every CI run and no local re-run, so the flake would land in CI
      // and be unreproducible on the machine that has to fix it.
      pool: "threads",
    },
  };
});
