import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { defineConfig, devices } from "@playwright/test";

// The tests of the browser: the interface built into dist/ (`npm run test:e2e` builds it), the
// server started by Playwright on a fresh SQLite base of each run, on E2E_PORT (4173).
const port = Number(process.env.E2E_PORT ?? "4173");
const launchOptions = { args: ["--disable-dev-shm-usage"] };
const database = join(mkdtempSync(join(tmpdir(), "bingotage-e2e-")), "e2e.sqlite");

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  forbidOnly: true,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "off" },
  projects: [
    {
      name: "ordinateur",
      use: { ...devices["Desktop Chrome"], launchOptions },
    },
    { name: "telephone", use: { ...devices["Pixel 7"], launchOptions } },
  ],
  webServer: {
    command: "node src/server/start.ts",
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: false,
    timeout: 30_000,
    env: {
      PORT: String(port),
      HOST: "127.0.0.1",
      DATABASE: database,
      STATIC_DIR: "dist",
    },
  },
});
