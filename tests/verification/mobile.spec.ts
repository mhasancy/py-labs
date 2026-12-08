import { expect, test, type Cookie, type Page } from "@playwright/test";
import { MORE_NAV, PRIMARY_NAV } from "../../src/components/shell/nav-items";
import {
  ADMIN_ROUTES, LEARNER_ROUTES, PUBLIC_ROUTES, adminCookies, detailRoutes, learnerCookies, openRoute, watchPageErrors,
} from "./routes";

/**
 * R7 mobile pass, on the phone project (Pixel 7, 412 CSS px, touch) and at
 * 320 CSS px, the WCAG 1.4.10 reflow width, plus landscape.
 *
 * Every page must fit the screen without sideways scrolling (wide tables and
 * code scroll inside their own container), and every control must meet the
 * WCAG 2.5.8 target minimum: 24 by 24 CSS px, or enough space that a 24 px
 * square on its centre touches no other target. Links that sit inline in a
 * sentence are exempt, as the criterion allows. The drawer must fit, list the
 * whole navigation, follow a link and close. The menu is a full sheet, so there
 * is no page left to tap: its own button and Escape close it.
 *
 * Emulated devices are not real phones: memory, GPU and touch latency stay
 * operator checks on hardware.
 */

test.skip(({ isMobile }) => !isMobile, "mobile pass runs on the phone project");

type Overflow = { width: number; viewport: number; offenders: string[] };

/** Page width against the viewport, and the elements that stick out without a scroll container of their own. */
async function overflow(page: Page): Promise<Overflow> {
  return page.evaluate(() => {
    const viewport = window.innerWidth;
    const width = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    const contained = (element: Element) => {
      for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.overflowX !== "visible" || style.position === "fixed") return true;
      }
      return false;
    };
    const offenders = width <= viewport + 1 ? [] : Array.from(document.body.querySelectorAll("*"))
      .filter(element => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && (rect.right > viewport + 1 || rect.left < -1) && !contained(element);
      })
      .slice(0, 8)
      .map(element => `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}.${String(element.className).split(/\s+/).slice(0, 4).join(".")}`);
    return { width, viewport, offenders };
  });
}

/** Controls under the WCAG 2.5.8 minimum with no spacing to spare. */
async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const selector = 'a[href], button, [role="button"], [role="link"], [role="tab"], [role="switch"], summary, select, textarea, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])';
    const targets = Array.from(document.querySelectorAll<HTMLElement>(selector))
      .filter(element => {
        if (element.closest('.CodeMirror, [aria-hidden="true"], [inert]')) return false;
        const style = getComputedStyle(element);
        if (style.visibility === "hidden" || style.pointerEvents === "none") return false;
        // Inline links in running text are exempt (WCAG 2.5.8, "Inline").
        if (element.tagName === "A" && style.display === "inline" && element.closest("p, li, dd, td, figcaption, blockquote, label")) return false;
        const rect = element.getBoundingClientRect();
        // Visually hidden until focused (skip links): not a touch target.
        return rect.width > 1 && rect.height > 1;
      })
      .map(element => ({ element, rect: element.getBoundingClientRect() }));
    const overlaps = (a: DOMRect, square: { left: number; top: number; right: number; bottom: number }) =>
      a.left < square.right && a.right > square.left && a.top < square.bottom && a.bottom > square.top;
    return targets
      .filter(({ element, rect }) => {
        if (rect.width >= 24 && rect.height >= 24) return false;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const square = { left: cx - 12, top: cy - 12, right: cx + 12, bottom: cy + 12 };
        // Spacing exception: undersized is fine when its 24 px square touches no other target.
        return targets.some(other => other.element !== element && !other.element.contains(element) && !element.contains(other.element) && overlaps(other.rect, square));
      })
      .slice(0, 10)
      .map(({ element, rect }) => `${element.tagName.toLowerCase()}${element.dataset.testid ? `[${element.dataset.testid}]` : ""} "${(element.getAttribute("aria-label") ?? element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}" ${Math.round(rect.width)}x${Math.round(rect.height)}`);
  });
}

async function expectFits(page: Page, label: string, targets = true) {
  const result = await overflow(page);
  expect(result.width, `${label}: page is ${result.width}px wide on a ${result.viewport}px screen; sticks out: ${result.offenders.join(", ")}`)
    .toBeLessThanOrEqual(result.viewport + 1);
  if (targets) expect(await smallTargets(page), `${label}: targets under 24 CSS px`).toEqual([]);
}

async function checkRoute(page: Page, baseURL: string, path: string, cookies: Cookie[] = []) {
  const check = watchPageErrors(page);
  await openRoute(page, baseURL, path, "dark", cookies);
  await expectFits(page, path);
  check();
}

test.describe("phone, every page", () => {
  test.describe("public pages", () => {
    let details: string[] = [];
    test.beforeAll(async ({ browser }, testInfo) => {
      details = await detailRoutes(browser, testInfo);
    });

    for (const path of PUBLIC_ROUTES) {
      test(`${path} fits the screen`, async ({ page, baseURL }) => checkRoute(page, baseURL!, path));
    }
    test("detail pages fit the screen", async ({ page, baseURL }) => {
      for (const path of details) await checkRoute(page, baseURL!, path);
    });
  });

  test.describe("signed-in learner", () => {
    let cookies: Cookie[] = [];
    test.beforeAll(async ({ browser }, testInfo) => {
      cookies = await learnerCookies(browser, testInfo);
    });
    for (const path of LEARNER_ROUTES) {
      test(`${path} fits the screen`, async ({ page, baseURL }) => checkRoute(page, baseURL!, path, cookies));
    }
  });

  test.describe("admin", () => {
    let cookies: Cookie[] = [];
    test.beforeAll(async ({ browser }, testInfo) => {
      cookies = await adminCookies(browser, testInfo);
    });
    for (const path of ADMIN_ROUTES) {
      test(`${path} fits the screen`, async ({ page, baseURL }) => checkRoute(page, baseURL!, path, cookies));
    }
  });
});

test.describe("320 CSS px reflow", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const path of ["/", "/courses", "/courses/python-foundations/basics", "/courses/python-foundations/basics/first-program", "/labs/python-foundations/flow/for-loop", "/quizzes/python-foundations/basics/first-program", "/leaderboard", "/playground", "/signin", "/signup"]) {
    test(`${path} reflows`, async ({ page, baseURL }) => {
      await openRoute(page, baseURL!, path, "light");
      // Width only: the target minimum is checked at the phone width above.
      await expectFits(page, `320px ${path}`, false);
    });
  }

  test("signed-in dashboard and XP reflow", async ({ page, baseURL, browser }, testInfo) => {
    const cookies = await learnerCookies(browser, testInfo);
    for (const path of ["/dashboard", "/xp"]) {
      await openRoute(page, baseURL!, path, "light", cookies);
      await expectFits(page, `320px ${path}`, false);
    }
  });
});

test.describe("landscape", () => {
  test.use({ viewport: { width: 915, height: 412 } });

  for (const path of ["/", "/courses/python-foundations/basics/first-program", "/playground"]) {
    test(`${path} works in landscape`, async ({ page, baseURL }) => {
      await openRoute(page, baseURL!, path, "dark");
      await expectFits(page, `landscape ${path}`);
      await expect(page.locator("#main")).toBeVisible();
    });
  }
});

test.describe("drawer", () => {
  test("fits the screen, lists the navigation, follows a link and closes", async ({ page, baseURL }) => {
    await openRoute(page, baseURL!, "/", "dark");
    await page.getByTestId("button-menu").tap();
    const panel = page.getByTestId("menu-panel");
    await expect(panel).toBeVisible();

    const box = (await panel.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(box.x, "drawer left edge").toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, "drawer right edge").toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height, "drawer bottom edge").toBeLessThanOrEqual(viewport.height);

    for (const item of [...PRIMARY_NAV, ...MORE_NAV]) {
      await expect(panel.getByTestId(`drawer-${item.testId}`)).toBeAttached();
    }
    expect(await smallTargets(page), "drawer targets under 24 CSS px").toEqual([]);

    await panel.getByTestId("drawer-link-courses").tap();
    await expect(page).toHaveURL(/\/courses$/);
    await expect(panel).toBeHidden();

    await page.getByTestId("button-menu").tap();
    await expect(panel).toBeVisible();
    await page.getByTestId("button-menu").tap();
    await expect(panel).toBeHidden();

    await page.getByTestId("button-menu").tap();
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });

  test("the signed-in drawer adds the profile section and fits at 320 CSS px", async ({ page, baseURL, browser }, testInfo) => {
    const cookies = await learnerCookies(browser, testInfo);
    await page.setViewportSize({ width: 320, height: 640 });
    await openRoute(page, baseURL!, "/dashboard", "dark", cookies);
    await page.getByTestId("button-menu").tap();
    const panel = page.getByTestId("menu-panel");
    await expect(panel).toBeVisible();
    await expect(panel.getByTestId("drawer-link-profile-dashboard")).toBeAttached();
    const box = (await panel.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    // The panel scrolls inside itself; the page behind it must not widen.
    await expectFits(page, "320px drawer", false);
  });
});
