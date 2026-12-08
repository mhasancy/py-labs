import { expect, test, type Cookie, type Page } from "@playwright/test";
import { learnerCookies, openRoute, watchPageErrors } from "./routes";

/**
 * R7 reduced-motion pass, on desktop and phone. Two ways to ask for stillness
 * must give the same page (DESIGN_SYSTEM.md, Motion): the operating system's
 * `prefers-reduced-motion: reduce`, and the footer's "Pause motion" control
 * (`<html data-motion="off">`, kept in a cookie).
 *
 * Still means: once the page has settled, no CSS or Web Animation is running,
 * no scroll moment or reveal is waiting to play (content is at its end state,
 * fully opaque, before and after scrolling), smooth scrolling is off, and no
 * text keeps changing on its own (typewriters, tickers).
 */

const PUBLIC = ["/", "/courses", "/courses/python-foundations", "/courses/python-foundations/basics", "/courses/python-foundations/basics/first-program", "/labs", "/quizzes", "/leaderboard"];
const LEARNER = ["/", "/dashboard", "/xp"];

/** Elements that carry a scroll-driven moment (globals.css) or a reveal (src/components/motion/reveal.tsx). */
const MOMENTS = ".mm-draw .mm-bar, .mm-draw .mm-head, .hero-copy, .statement-words > span, .signed, .wordmark-ink, .sheet-in, .flood-over, [data-reveal]";

/** Text that may change on its own for reasons other than motion. */
const LIVE = 'time, [aria-live], [role="timer"], [role="status"], script, style, template';

async function stillness(page: Page) {
  return page.evaluate(({ moments }) => {
    const running = document.getAnimations()
      .filter(animation => animation.playState === "running")
      .map(animation => {
        const target = (animation.effect as KeyframeEffect | null)?.target as Element | null;
        const timing = animation.effect?.getComputedTiming();
        return {
          name: (animation as CSSAnimation).animationName ?? animation.constructor.name,
          target: target ? `${target.tagName.toLowerCase()}.${String(target.className).split(/\s+/).slice(0, 3).join(".")}` : "?",
          duration: timing?.duration, iterations: timing?.iterations,
        };
      });
    const restless = Array.from(document.querySelectorAll<HTMLElement>(moments))
      .filter(element => {
        const style = getComputedStyle(element);
        const animated = style.animationName !== "none";
        const scrollDriven = animated && style.animationTimeline !== "auto";
        // A part dimmed by design with no animation (the not-yet bars on the
        // brand ground) is already at its end state.
        return element.dataset.reveal === "pending" || (animated && Number(style.opacity) < 1) || scrollDriven;
      })
      .slice(0, 10)
      .map(element => `${element.tagName.toLowerCase()}.${String(element.className).split(/\s+/).slice(0, 3).join(".")}`);
    return { running, restless, scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior };
  }, { moments: MOMENTS });
}

async function pageText(page: Page): Promise<string> {
  return page.evaluate((live) => {
    const copy = document.body.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(live).forEach(node => node.remove());
    return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
  }, LIVE);
}

/** Settles, checks, scrolls through the whole page, and checks again. */
async function expectStill(page: Page, label: string) {
  await page.waitForTimeout(1_000);
  const top = await stillness(page);
  expect(top.running, `${label}: running animations at the top`).toEqual([]);
  expect(top.restless, `${label}: moments not at their end state at the top`).toEqual([]);
  expect(top.scrollBehavior, `${label}: smooth scrolling`).toBe("auto");

  const before = await pageText(page);
  await page.waitForTimeout(1_500);
  expect(await pageText(page), `${label}: text changed on its own`).toBe(before);

  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise(resolve => requestAnimationFrame(() => resolve(null)));
    }
  });
  await page.waitForTimeout(500);
  const bottom = await stillness(page);
  expect(bottom.running, `${label}: running animations after scrolling`).toEqual([]);
  expect(bottom.restless, `${label}: moments not at their end state after scrolling`).toEqual([]);
}

test.describe("prefers-reduced-motion: reduce", () => {
  test.use({ reducedMotion: "reduce" });

  for (const path of PUBLIC) {
    test(`${path} is still`, async ({ page, baseURL }) => {
      const check = watchPageErrors(page);
      await openRoute(page, baseURL!, path, "dark");
      await expectStill(page, path);
      check();
    });
  }

  test("signed-in pages are still", async ({ page, baseURL, browser }, testInfo) => {
    test.setTimeout(120_000);
    const cookies = await learnerCookies(browser, testInfo);
    for (const path of LEARNER) {
      await openRoute(page, baseURL!, path, "light", cookies);
      await expectStill(page, `signed-in ${path}`);
    }
  });
});

test.describe("Pause motion", () => {
  test.use({ reducedMotion: "no-preference" });

  async function pause(page: Page, baseURL: string, cookies: Cookie[] = []) {
    await openRoute(page, baseURL, "/", "dark", cookies);
    const control = page.getByTestId("button-pause-motion");
    await control.click();
    await expect(control).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
  }

  test("pausing stills every page and survives a reload and navigation", async ({ page, baseURL }) => {
    test.setTimeout(180_000);
    const check = watchPageErrors(page);
    await pause(page, baseURL!);
    await expectStill(page, "paused /");

    await page.reload();
    // Server-rendered from the cookie: still from the first byte.
    await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
    await expect(page.getByTestId("button-pause-motion")).toHaveAttribute("aria-pressed", "true");

    for (const path of PUBLIC.slice(1)) {
      await openRoute(page, baseURL!, path, "dark");
      await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
      await expectStill(page, `paused ${path}`);
    }
    check();
  });

  test("resuming motion clears the choice", async ({ page, baseURL }) => {
    await pause(page, baseURL!);
    await page.getByTestId("button-pause-motion").click();
    await expect(page.getByTestId("button-pause-motion")).toHaveAttribute("aria-pressed", "false");
    await page.reload();
    await expect(page.locator("html")).not.toHaveAttribute("data-motion", "off");
  });

  test("signed-in pages are still when paused", async ({ page, baseURL, browser }, testInfo) => {
    test.setTimeout(120_000);
    const cookies = await learnerCookies(browser, testInfo);
    await pause(page, baseURL!, cookies);
    for (const path of LEARNER) {
      await openRoute(page, baseURL!, path, "light", cookies);
      await expectStill(page, `paused signed-in ${path}`);
    }
  });
});
