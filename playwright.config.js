import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { defineConfig, devices } from "@playwright/test";

// The tests of the browser: the interface built into dist/ (`npm run test:e2e` builds it), the
// servers started by Playwright on fresh SQLite bases of each run, on E2E_PORT (4173) and the
// next port.
const port = Number(process.env.E2E_PORT ?? "4173");
// A second instance, its registration closed and its base empty: the first account (REGISTRATION).
const closedPort = port + 1;
const CLOSED = "registration-closed.spec.ts";
const launchOptions = { args: ["--disable-dev-shm-usage"] };
const bases = mkdtempSync(join(tmpdir(), "bingotage-e2e-"));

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
      testIgnore: CLOSED,
      use: { ...devices["Desktop Chrome"], launchOptions },
    },
    {
      name: "telephone",
      testIgnore: CLOSED,
      use: { ...devices["Pixel 7"], launchOptions },
    },
    {
      name: "inscriptions-fermees",
      testMatch: CLOSED,
      use: {
        ...devices["Desktop Chrome"],
        launchOptions,
        baseURL: `http://127.0.0.1:${closedPort}`,
      },
    },
  ],
  webServer: [
    {
      command: "node src/server/start.ts",
      url: `http://127.0.0.1:${port}/`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        PORT: String(port),
        HOST: "127.0.0.1",
        DATABASE: join(bases, "e2e.sqlite"),
        STATIC_DIR: "dist",
        REGISTRATION: "open",
      },
    },
    {
      command: "node src/server/start.ts",
      url: `http://127.0.0.1:${closedPort}/`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        PORT: String(closedPort),
        HOST: "127.0.0.1",
        DATABASE: join(bases, "closed.sqlite"),
        STATIC_DIR: "dist",
        REGISTRATION: "closed",
      },
    },
  ],
});
