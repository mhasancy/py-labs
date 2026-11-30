import { expect, test, type Cookie, type Page } from "@playwright/test";
import {
  ADMIN_ROUTES, LEARNER_ROUTES, PUBLIC_ROUTES, THEMES, adminCookies, detailRoutes, learnerCookies, openRoute, type Theme,
} from "../verification/routes";

/**
 * Full-page screenshots of every route in both themes, at desktop and phone
 * sizes (the projects in playwright.config.ts). Used to prove a CSS or component
 * refactor is pixel-identical; see playwright.visual.config.ts. The route lists
 * are shared with the other R7 passes in tests/verification/routes.ts.
 *
 * Each run starts from a fresh seeded database, so content is the same between
 * runs. What still moves on its own is frozen: the page clock is paused (the
 * typewriter and terminal animations stay on their first frame), Math.random is
 * seeded, CSS animations are disabled, and <time> stamps, session IDs and the
 * footer brand word are masked. /admin/activity is left out: it is a live event feed of this run.
 */

function snapshotName(theme: string, path: string, kind = ""): string {
  return `${theme}${kind}${path === "/" ? "-home" : path.replace(/[^a-z0-9]+/gi, "-").replace(/-$/, "")}.png`;
}

test.beforeEach(async ({ page }) => {
  // Seeded Math.random (mulberry32), reset on every document, so generated
  // decorations land in the same place.
  await page.addInitScript(() => {
    let seed = 0x5eed;
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
  // Paused from the first byte: no timer fires, so animated text keeps its
  // first frame. Replayed by Playwright on every navigation in this context.
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1_000);
});

async function capture(page: Page, baseURL: string, theme: Theme, path: string, cookies: Cookie[] = [], kind = "") {
  await openRoute(page, baseURL, path, theme, cookies, true);
  // toHaveScreenshot waits until two consecutive captures match.
  await expect(page).toHaveScreenshot(snapshotName(theme, path, kind), {
    fullPage: true,
    // The footer's "PyLabs" word rasterises differently on phone pages that
    // resize while loading (admin reports, dashboard).
    mask: [page.locator("time"), page.getByText(/^Session ID:/), page.locator("footer").getByText("PyLabs", { exact: true })],
  });
}

test.describe("public pages", () => {
  let details: string[] = [];
  test.beforeAll(async ({ browser }, testInfo) => {
    details = await detailRoutes(browser, testInfo);
  });

  for (const theme of THEMES) {
    for (const path of PUBLIC_ROUTES) {
      test(`${theme} ${path}`, async ({ page, baseURL }) => capture(page, baseURL!, theme, path));
    }
    test(`${theme} detail pages`, async ({ page, baseURL }) => {
      for (const path of details) await capture(page, baseURL!, theme, path);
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
      test(`${theme} ${path}`, async ({ page, baseURL }) =>
        capture(page, baseURL!, theme, path, cookies, path === "/" ? "-learner" : ""));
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
      test(`${theme} ${path}`, async ({ page, baseURL }) => capture(page, baseURL!, theme, path, cookies));
    }
  }
});
