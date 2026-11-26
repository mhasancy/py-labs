import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test, type Browser, type Cookie, type Page, type TestInfo } from "@playwright/test";
import { GOOD_PASSWORD, signInAsAdmin, signUp } from "../e2e/helpers";

/**
 * Full-page screenshots of every route in both themes, at desktop and phone
 * sizes (the projects in playwright.config.ts). Used to prove a CSS or component
 * refactor is pixel-identical; see playwright.visual.config.ts.
 *
 * Each run starts from a fresh seeded database, so content is the same between
 * runs. What still moves on its own is frozen: the page clock is paused (the
 * typewriter and terminal animations stay on their first frame), Math.random is
 * seeded, CSS animations are disabled, and <time> stamps, session IDs and the
 * footer brand word are masked. /admin/activity is left out: it is a live event feed of this run.
 */

const THEMES = ["light", "dark"] as const;

const PUBLIC = [
  "/", "/courses", "/course/python-from-scratch-v1", "/module/basics", "/lesson/first-program", "/quiz/first-program",
  "/playground", "/lab", "/lab/for-loop", "/lab/module/basics", "/cheatsheets", "/reference", "/docs", "/quizzes",
  "/exam/final", "/exam/module/basics", "/leaderboard", "/search?q=list", "/signin", "/signup", "/forgot",
  "/privacy", "/terms", "/certificate/verify", "/no-such-page",
];

// "/" again: signed in, Home shows the today layer instead of the ID pitch (R4).
const LEARNER = [
  "/", "/dashboard", "/account", "/achievements", "/xp", "/notes", "/files", "/bookmarks",
  "/saved", "/review", "/flashcards", "/notifications",
];

const ADMIN = [
  "/admin", "/admin/learners", "/admin/feedback", "/admin/files", "/admin/notifications",
  "/admin/recovery", "/admin/reports",
];

/** The first detail route linked from an index page, so no content id is hard-coded. */
async function firstLink(page: Page, index: string, pattern: RegExp): Promise<string> {
  await page.goto(index);
  const hrefs = await page.locator("a[href]").evaluateAll(links => links.map(link => link.getAttribute("href") ?? ""));
  const href = hrefs.find(value => pattern.test(value));
  if (!href) throw new Error(`No link matching ${pattern} on ${index}`);
  return href;
}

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

async function capture(page: Page, baseURL: string, theme: string, path: string, cookies: Cookie[] = [], kind = "") {
  await page.context().addCookies([...cookies, { name: "MahadiLabs_theme", value: theme, url: baseURL }]);
  // Not "networkidle": some pages hold a request open and never reach it.
  // toHaveScreenshot already waits until two consecutive captures match.
  await page.goto(path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // Streamed sections (dashboard) arrive after "load": wait until React has
  // resolved every Suspense boundary (its "B:" placeholders are gone), or a
  // capture can match itself mid-stream.
  await page.waitForFunction(() => !document.querySelector('template[id^="B:"]'), undefined, { timeout: 30_000 });
  await expect(page).toHaveScreenshot(snapshotName(theme, path, kind), {
    fullPage: true,
    // The footer's "PyLabs" word rasterises differently on phone pages that
    // resize while loading (admin reports, dashboard).
    mask: [page.locator("time"), page.getByText(/^Session ID:/), page.locator("footer").getByText("PyLabs", { exact: true })],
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

/**
 * Signs in once per project per run and keeps the cookies in the run's output
 * folder (emptied when a run starts). Playwright restarts the worker after a
 * failed test and reruns beforeAll; a second login would add a session row and
 * change the account and dashboard pages for every later test.
 */
async function signedIn(browser: Browser, testInfo: TestInfo, kind: string, login: (page: Page) => Promise<void>) {
  const file = join(testInfo.project.outputDir, `visual-${kind}-${testInfo.project.name}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as Cookie[];
  const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  await login(await context.newPage());
  const cookies = await context.cookies();
  await context.close();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(cookies));
  return cookies;
}

test.describe("signed-in learner", () => {
  let cookies: Cookie[] = [];
  test.beforeAll(async ({ browser }, testInfo) => {
    // A fixed username per project keeps pages identical between runs; each run
    // has a fresh database.
    cookies = await signedIn(browser, testInfo, "learner", page =>
      signUp(page, `vis${testInfo.project.name}`.slice(0, 15), GOOD_PASSWORD));
  });

  for (const theme of THEMES) {
    for (const path of LEARNER) {
      test(`${theme} ${path}`, async ({ page, baseURL }) =>
        capture(page, baseURL!, theme, path, cookies, path === "/" ? "-learner" : ""));
    }
  }
});

test.describe("admin", () => {
  let cookies: Cookie[] = [];
  test.beforeAll(async ({ browser }, testInfo) => {
    cookies = await signedIn(browser, testInfo, "admin", signInAsAdmin);
  });

  for (const theme of THEMES) {
    for (const path of ADMIN) {
      test(`${theme} ${path}`, async ({ page, baseURL }) => capture(page, baseURL!, theme, path, cookies));
    }
  }
});
