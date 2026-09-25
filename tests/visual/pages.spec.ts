import { expect, test, type Cookie, type Page } from "@playwright/test";
import { GOOD_PASSWORD, signIn, signInAsAdmin, signUp } from "../e2e/helpers";

/**
 * Full-page screenshots of every route in both themes, at desktop and phone
 * sizes (the projects in playwright.config.ts). Used to prove a CSS or component
 * refactor is pixel-identical; see playwright.visual.config.ts.
 *
 * Each run starts from a fresh seeded database, so content is the same between
 * runs. What still moves on its own is frozen: the page clock is paused (the
 * typewriter and terminal animations stay on their first frame), Math.random is
 * seeded, CSS animations are disabled, and <time> stamps are masked.
 */

const THEMES = ["light", "dark"] as const;

const PUBLIC = [
  "/", "/course", "/module/basics", "/lesson/first-program", "/quiz/first-program",
  "/playground", "/practice", "/cheatsheets", "/reference", "/docs", "/quizzes",
  "/exam/final", "/leaderboard", "/search?q=list", "/signin", "/signup", "/forgot",
  "/privacy", "/terms", "/certificate/verify", "/no-such-page",
];

const LEARNER = [
  "/dashboard", "/account", "/achievements", "/xp", "/notes", "/files", "/bookmarks",
  "/saved", "/review", "/flashcards", "/notifications",
];

const ADMIN = [
  "/admin", "/admin/learners", "/admin/feedback", "/admin/files", "/admin/notifications",
  "/admin/recovery", "/admin/reports", "/admin/activity",
];

/** The first detail route linked from an index page, so no content id is hard-coded. */
async function firstLink(page: Page, index: string, pattern: RegExp): Promise<string> {
  await page.goto(index);
  const hrefs = await page.locator("a[href]").evaluateAll(links => links.map(link => link.getAttribute("href") ?? ""));
  const href = hrefs.find(value => pattern.test(value));
  if (!href) throw new Error(`No link matching ${pattern} on ${index}`);
  return href;
}

function snapshotName(theme: string, path: string): string {
  return `${theme}${path === "/" ? "-home" : path.replace(/[^a-z0-9]+/gi, "-").replace(/-$/, "")}.png`;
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

async function capture(page: Page, baseURL: string, theme: string, path: string, cookies: Cookie[] = []) {
  await page.context().addCookies([...cookies, { name: "MahadiLabs_theme", value: theme, url: baseURL }]);
  // Not "networkidle": some pages hold a request open and never reach it.
  // toHaveScreenshot already waits until two consecutive captures match.
  await page.goto(path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot(snapshotName(theme, path), {
    fullPage: true,
    mask: [page.locator("time")],
  });
}

test.describe("public pages", () => {
  const details: string[] = [];
  test.beforeAll(async ({ browser }, testInfo) => {
    const page = await browser.newPage({ baseURL: testInfo.project.use.baseURL });
    details.push(
      await firstLink(page, "/cheatsheets", /^\/cheatsheet\/[^/]+$/),
      await firstLink(page, "/reference", /^\/reference\/[^/]+$/),
      await firstLink(page, "/reference", /^\/reference\/[^/]+\/[^/]+$/),
    );
    await page.close();
  });

  for (const theme of THEMES) {
    for (const path of PUBLIC) {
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
    const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
    const page = await context.newPage();
    // A fixed username per project keeps pages identical between runs (each run
    // has a fresh database). Playwright restarts the worker after a failed test,
    // so a rerun of this hook signs in to the account it already created.
    const username = `vis${testInfo.project.name}`.slice(0, 15);
    try {
      await signUp(page, username, GOOD_PASSWORD);
    } catch {
      await signIn(page, username, GOOD_PASSWORD);
    }
    cookies = await context.cookies();
    await context.close();
  });

  for (const theme of THEMES) {
    for (const path of LEARNER) {
      test(`${theme} ${path}`, async ({ page, baseURL }) => capture(page, baseURL!, theme, path, cookies));
    }
  }
});

test.describe("admin", () => {
  let cookies: Cookie[] = [];
  test.beforeAll(async ({ browser }, testInfo) => {
    const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
    await signInAsAdmin(await context.newPage());
    cookies = await context.cookies();
    await context.close();
  });

  for (const theme of THEMES) {
    for (const path of ADMIN) {
      test(`${theme} ${path}`, async ({ page, baseURL }) => capture(page, baseURL!, theme, path, cookies));
    }
  }
});
