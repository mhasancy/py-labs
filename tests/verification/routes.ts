import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, type Browser, type Cookie, type Page, type TestInfo } from "@playwright/test";
import { GOOD_PASSWORD, signInAsAdmin, signUp } from "../e2e/helpers";

/**
 * One route inventory for the browser verification passes (R7): the visual
 * spec, the axe page scan, the reduced-motion pass and the mobile pass all
 * walk these lists, so a new page is added once.
 *
 * Content ids are the seeded legacy course (`first-program`, `basics`,
 * `for-loop`), already pinned by the e2e and visual suites. Detail pages whose
 * ids are generated (cheat sheets, reference) come from `firstLink`.
 */

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_COOKIE = "MahadiLabs_theme";

/** Signed-out pages: Tier 1, Tier 2 and Tier 3 (REDESIGN_PLAN section 6) plus the 404. */
export const PUBLIC_ROUTES = [
  "/", "/courses", "/courses/python-foundations", "/courses/python-foundations/basics", "/courses/python-foundations/basics/first-program", "/quizzes/python-foundations/basics/first-program",
  "/playground", "/labs", "/labs/python-foundations/flow/for-loop", "/labs/python-foundations/basics", "/cheatsheets", "/reference", "/guide", "/quizzes",
  "/quizzes/python-foundations/final-exam", "/quizzes/python-foundations/basics/exam", "/leaderboard", "/search?q=list", "/signin", "/signup", "/forgot",
  "/privacy", "/terms", "/certificate/verify", "/no-such-page",
] as const;

/** "/" again: signed in, Home shows the today layer instead of the ID pitch (R4). */
export const LEARNER_ROUTES = [
  "/", "/dashboard", "/account", "/achievements", "/xp", "/certificates", "/notes", "/files",
  "/review", "/flashcards", "/notifications",
] as const;

/** /admin/activity is left out: it is a live event feed of the current run. */
export const ADMIN_ROUTES = [
  "/admin", "/admin/learners", "/admin/feedback", "/admin/files", "/admin/notifications",
  "/admin/recovery", "/admin/reports",
] as const;

/** The first detail route linked from an index page, so no content id is hard-coded. */
export async function firstLink(page: Page, index: string, pattern: RegExp): Promise<string> {
  await page.goto(index);
  const hrefs = await page.locator("a[href]").evaluateAll(links => links.map(link => link.getAttribute("href") ?? ""));
  const href = hrefs.find(value => pattern.test(value));
  if (!href) throw new Error(`No link matching ${pattern} on ${index}`);
  return href;
}

/** Cheat sheet, reference category and reference entry detail pages. */
export async function detailRoutes(browser: Browser, testInfo: TestInfo): Promise<string[]> {
  const page = await browser.newPage({ baseURL: testInfo.project.use.baseURL });
  try {
    return [
      await firstLink(page, "/cheatsheets", /^\/cheatsheets\/[^/]+\/[^/]+$/),
      await firstLink(page, "/reference", /^\/reference\/[^/]+$/),
      await firstLink(page, "/reference", /^\/reference\/[^/]+\/[^/]+$/),
    ];
  } finally {
    await page.close();
  }
}

/**
 * Signs in once per project per run and keeps the cookies in the run's output
 * folder (emptied when a run starts). Playwright restarts the worker after a
 * failed test and reruns beforeAll; a second login would add a session row and
 * change the account and dashboard pages for every later test.
 */
async function signedIn(browser: Browser, testInfo: TestInfo, kind: string, login: (page: Page) => Promise<void>): Promise<Cookie[]> {
  const file = join(testInfo.project.outputDir, `verification-${kind}-${testInfo.project.name}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as Cookie[];
  const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  await login(await context.newPage());
  const cookies = await context.cookies();
  await context.close();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(cookies));
  return cookies;
}

/** A fixed username per project keeps pages identical between runs; each run has a fresh database. */
export function learnerCookies(browser: Browser, testInfo: TestInfo): Promise<Cookie[]> {
  return signedIn(browser, testInfo, "learner", page => signUp(page, `vis${testInfo.project.name}`.slice(0, 15), GOOD_PASSWORD));
}

export function adminCookies(browser: Browser, testInfo: TestInfo): Promise<Cookie[]> {
  return signedIn(browser, testInfo, "admin", signInAsAdmin);
}

/**
 * Opens a route in a theme and waits until it is complete: fonts loaded and
 * every streamed Suspense boundary resolved (React's "B:" placeholders gone).
 * Not "networkidle": some pages hold a request open and never reach it.
 */
export async function openRoute(page: Page, baseURL: string, path: string, theme: Theme, cookies: Cookie[] = [], clockPaused = false): Promise<void> {
  await page.context().addCookies([...cookies, { name: THEME_COOKIE, value: theme, url: baseURL }]);
  await page.goto(path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // React reveals later boundaries from a timer (up to 2.3 s), which a paused
  // clock never fires. Step it only while something is still waiting.
  for (let step = 0; clockPaused && step < 10 && await page.locator('template[id^="B:"]').count(); step += 1) await page.clock.runFor(300);
  await page.waitForFunction(() => !document.querySelector('template[id^="B:"]'), undefined, { timeout: 30_000 });
}

/**
 * Fails a test on uncaught page errors: a passing scan must not hide failed
 * hydration. Call at the start of a test; await the result at the end.
 */
export function watchPageErrors(page: Page): () => void {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(`${error.name}: ${error.message.slice(0, 500)}`));
  return () => expect(errors, "Unexpected browser runtime errors").toEqual([]);
}
