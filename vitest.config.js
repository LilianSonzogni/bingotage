import { defineConfig } from "vitest/config";

// The tests of the browser (tests/e2e) belong to Playwright: `npm run test:e2e`. The tests of the
// screens (tests/client) run in happy-dom, named by each file.
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["tests/e2e/**", "node_modules/**"],
    coverage: {
      provider: "v8",
      reporter: ["text"],
      include: ["src/shared/**/*.ts", "src/server/**/*.ts", "src/client/**/*.ts"],
      exclude: ["src/server/start.ts", "src/client/main.ts"],
    },
  },
});
