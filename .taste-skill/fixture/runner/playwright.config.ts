import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "../tests/runner",
  fullyParallel: false,
  workers: 1,
  timeout: 120000,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:3000", browserName: "chromium", trace: "retain-on-failure" },
  webServer: [
    { command: "node runner/script/build.mjs && node runner/script/test-app.mjs", cwd: "..", url: "http://127.0.0.1:3000", reuseExistingServer: false, timeout: 30000 },
    { command: "node runner/script/test-runner.mjs", cwd: "..", url: "http://127.0.0.1:8788/python-runner.html", reuseExistingServer: false, timeout: 30000 },
  ],
});
