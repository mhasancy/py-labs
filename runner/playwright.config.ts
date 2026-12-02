import { defineConfig } from "@playwright/test";
import { appOrigin, runnerOrigin } from "./script/test-origins.mjs";
export default defineConfig({
  testDir: "../tests/runner",
  fullyParallel: false,
  workers: 1,
  timeout: 120000,
  reporter: "list",
  use: { baseURL: appOrigin, trace: "retain-on-failure" },
  // CI installs Chromium only. Locally, RUNNER_BROWSERS=chromium,firefox,webkit
  // runs the same isolation checks on every engine.
  projects: (process.env.RUNNER_BROWSERS ?? "chromium").split(",").map((name) => {
    const browserName = name.trim() as "chromium" | "firefox" | "webkit";
    return { name: browserName, use: { browserName } };
  }),
  webServer: [
    { command: "node runner/script/build.mjs && node runner/script/test-app.mjs", cwd: "..", url: appOrigin, reuseExistingServer: false, timeout: 30000 },
    { command: "node runner/script/test-runner.mjs", cwd: "..", url: `${runnerOrigin}/python-runner.html`, reuseExistingServer: false, timeout: 30000 },
  ],
});
