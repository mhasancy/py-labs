import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

/**
 * Cross-browser pass: the e2e suite on Firefox, desktop WebKit (Safari engine)
 * and iPhone WebKit emulation. Emulation is not a real phone; on-device checks
 * stay an operator gate. Python specs are skipped where the browser lacks JSPI,
 * which is the batch-stdin path the runner falls back to.
 */
export default defineConfig({
  ...base,
  testDir: resolve("tests/e2e"),
  projects: [
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
  ],
});
