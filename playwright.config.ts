import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end configuration.
 *
 * The suite runs against a production build rather than the dev server, because
 * the Server Action body limit and production routing behave differently under
 * `next dev`.
 *
 * `PYLABS_DB` and `STORAGE_DIR` point at throwaway locations so a test run never
 * touches a real database or a real learner's files.
 */
const PORT = Number(process.env.E2E_PORT ?? 3210);
const BASE_URL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  // Sequential: the specs share one database, and account state is the subject
  // of several of them.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "node script/e2e-server.mjs",
        url: BASE_URL,
        timeout: 300_000,
        reuseExistingServer: false,
        env: { E2E_PORT: String(PORT) },
      },
});
