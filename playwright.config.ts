import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end configuration.
 *
 * The suite runs against a production build rather than the dev server, because
 * the Server Action body limit and production routing behave differently under
 * `next dev`.
 *
 * `PYQUEST_DB` and `STORAGE_DIR` point at throwaway locations so a test run never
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
        command: `npm run build && npm run seed && npx next start -H 127.0.0.1 -p ${PORT}`,
        url: BASE_URL,
        timeout: 300_000,
        reuseExistingServer: !process.env.CI,
        env: {
          PYQUEST_DB: "e2e.db",
          STORAGE_DIR: ".e2e-storage",
          ADMIN_USERNAME: "operator",
          ADMIN_EMAIL: "operator@example.invalid",
          ADMIN_PASSWORD: "Admin-8!Qx",
          ADMIN_NAME: "Test Admin",
          // SMS_API_URL is deliberately left unset. src/lib/sms.ts then falls
          // back to its console transport and writes each recovery code to the
          // server's stdout, which is how the recovery tests read one back (see
          // readSmsCode in tests/e2e/helpers.ts). Codes are never rendered on
          // screen — the sample code on /forgot is a fixed 123456 and is
          // labelled as a sample.
        },
      },
});
