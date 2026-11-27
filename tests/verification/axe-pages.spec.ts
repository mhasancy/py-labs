import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Cookie, type Page, type TestInfo } from "@playwright/test";
import {
  ADMIN_ROUTES, LEARNER_ROUTES, PUBLIC_ROUTES, THEMES, adminCookies, detailRoutes, learnerCookies, openRoute, watchPageErrors, type Theme,
} from "./routes";

/**
 * R7 axe pass: every page in the route inventory, both themes, desktop and
 * phone (the projects in playwright.config.ts). WCAG 2.2 AA tags include
 * target-size, which the phone project makes meaningful.
 *
 * Automated rules find a subset of barriers. A clean scan is not a screen
 * reader or keyboard-only result; see keyboard.spec.ts and ACCESSIBILITY_REPORT.md.
 */

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// Measure each page at rest. Entrance (`float-up-*`) and scroll-driven
// (`scroll-light`, `scroll-rise`) animations start dimmed, so a scan taken
// mid-animation reports contrast the settled page never shows. Reduced motion
// renders that settled state; reduced-motion.spec.ts checks the motion itself.
test.use({ reducedMotion: "reduce" });

async function scan(page: Page, testInfo: TestInfo, baseURL: string, path: string, theme: Theme, cookies: Cookie[] = []) {
  const check = watchPageErrors(page);
  await openRoute(page, baseURL, path, theme, cookies);
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  await testInfo.attach(`axe-${theme}-${path}`, { body: JSON.stringify(results.violations, null, 2), contentType: "application/json" });
  const summary = results.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.slice(0, 5).map(node => node.target) }));
  expect(results.violations, `${theme} ${path}\n${JSON.stringify(summary, null, 2)}`).toEqual([]);
  check();
}

test.describe("public pages", () => {
  let details: string[] = [];
  test.beforeAll(async ({ browser }, testInfo) => {
    details = await detailRoutes(browser, testInfo);
  });

  for (const theme of THEMES) {
    for (const path of PUBLIC_ROUTES) {
      test(`${theme} ${path}`, async ({ page, baseURL }, testInfo) => scan(page, testInfo, baseURL!, path, theme));
    }
    test(`${theme} detail pages`, async ({ page, baseURL }, testInfo) => {
      for (const path of details) await scan(page, testInfo, baseURL!, path, theme);
    });
  }
});

test.describe("signed-in learner", () => {
  let cookies: Cookie[] = [];
  test.beforeAll(async ({ browser }, testInfo) => {
    cookies = await learnerCookies(browser, testInfo);
  });

  for (const theme of THEMES) {
    for (const path of LEARNER_ROUTES) {
      test(`${theme} ${path}`, async ({ page, baseURL }, testInfo) => scan(page, testInfo, baseURL!, path, theme, cookies));
    }
  }
});

test.describe("admin", () => {
  let cookies: Cookie[] = [];
  test.beforeAll(async ({ browser }, testInfo) => {
    cookies = await adminCookies(browser, testInfo);
  });

  for (const theme of THEMES) {
    for (const path of ADMIN_ROUTES) {
      test(`${theme} ${path}`, async ({ page, baseURL }, testInfo) => scan(page, testInfo, baseURL!, path, theme, cookies));
    }
  }
});
