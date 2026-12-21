import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { learnerCookies, openRoute, watchPageErrors } from "./routes";

/**
 * R7 keyboard pass. Desktop only: the phone project has no physical keyboard,
 * and the narrow-window drawer is covered below at a desktop width under `lg`.
 *
 * What a keyboard learner needs from the Run it shell and pages: the skip
 * links come first, the primary navigation is in reading order, both menus
 * open, move and close with focus returned, the drawer closes with focus on
 * its toggle, the footer and header toggles work by key, and every Tab stop on
 * the main pages is visible, outlined and outside hidden content.
 *
 * This is automated evidence only; it is not a screen reader result.
 */

test.skip(({ isMobile }) => isMobile, "keyboard pass runs on the desktop project");

// TEMPORARY radix-ui 1.9.1 focus trace (removed before review).
function installTrace() {
  {
    const w = window as unknown as { __f: string[] };
    w.__f = [];
    const t0 = performance.now();
    const d = (el: EventTarget | null) => {
      const e = el as HTMLElement | null;
      if (!e || !e.tagName) return String(el);
      return `${e.tagName}${e.getAttribute("data-testid") ? `[${e.getAttribute("data-testid")}]` : ""}${e.getAttribute("role") ? `{${e.getAttribute("role")}}` : ""}${e.getAttribute("data-state") ? `<${e.getAttribute("data-state")}>` : ""}`;
    };
    for (const type of ["focusin", "focusout", "keydown", "click"]) {
      document.addEventListener(type, (ev) => {
        w.__f.push(`${Math.round(performance.now() - t0)}ms ${type} target=${d(ev.target)} related=${d((ev as FocusEvent).relatedTarget ?? null)} key=${(ev as KeyboardEvent).key ?? ""} detail=${(ev as MouseEvent).detail ?? ""}`);
      }, true);
    }
    document.addEventListener("DOMContentLoaded", () => w.__f.push(`${Math.round(performance.now() - t0)}ms DOMContentLoaded`));
    window.addEventListener("load", () => w.__f.push(`${Math.round(performance.now() - t0)}ms load`));
  }
}
async function dump(page: Page, label: string) {
  const out = await page.evaluate(() => {
    const w = window as unknown as { __f: string[] };
    const a = document.activeElement as HTMLElement | null;
    const items = Array.from(document.querySelectorAll('[role="menu"] [role="menuitem"]')).slice(0, 3).map((i) => `${i.getAttribute("data-testid")} tabindex=${i.getAttribute("tabindex")}`);
    const menu = document.querySelector('[role="menu"]') as HTMLElement | null;
    return { log: w.__f, active: a ? `${a.tagName}[${a.getAttribute("data-testid")}] role=${a.getAttribute("role")}` : "none", items, menu: menu ? `${menu.id} wrapper=${(menu.parentElement as HTMLElement).getAttribute("style")}` : "no menu" };
  });
  console.log(`\n===== ${label} =====\nactive: ${out.active}\nmenu: ${out.menu}\nitems: ${out.items.join(" | ")}\n${out.log.join("\n")}\n`);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(installTrace);
});
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) await dump(page, `TRACE ${testInfo.title}`).catch(() => {});
});

type Stop = {
  tag: string;
  testId: string | null;
  name: string;
  inEditor: boolean;
  editorIndex: number;
  visible: boolean;
  hidden: boolean;
  outlined: boolean;
};

/** The focused element, or null when focus left the document (end of the walk). */
async function focusStop(page: Page): Promise<Stop | null> {
  return page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    if (!element || element === document.body || element === document.documentElement) return null;
    // CodeMirror's real input is an off-screen textarea; its ring is an overlay border on the frame.
    const editor = element.closest<HTMLElement>(".CodeMirror");
    const target = editor ?? element;
    const rect = target.getBoundingClientRect();
    const style = getComputedStyle(target);
    const ring = editor ? getComputedStyle(editor, "::after") : style;
    const ringStyle = editor ? ring.borderTopStyle : ring.outlineStyle;
    const ringWidth = editor ? ring.borderTopWidth : ring.outlineWidth;
    const color = (editor ? ring.borderTopColor : ring.outlineColor).replace(/\s/g, "");
    return {
      tag: element.tagName,
      testId: element.getAttribute("data-testid"),
      name: (element.getAttribute("aria-label") ?? element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60),
      inEditor: Boolean(editor),
      editorIndex: editor ? Array.from(document.querySelectorAll(".CodeMirror")).indexOf(editor) : -1,
      visible: rect.width > 0 && rect.height > 0 && style.visibility !== "hidden",
      hidden: Boolean(element.closest('[aria-hidden="true"], [inert], [hidden]')),
      outlined: ringStyle !== "none" && Number.parseFloat(ringWidth) >= 2
        && color !== "transparent" && !/^rgba\(\d+,\d+,\d+,0\)$/.test(color),
    };
  });
}

function describe(stop: Stop): string {
  return `${stop.tag}${stop.testId ? `[${stop.testId}]` : ""} "${stop.name}"`;
}

/** Moves focus to the first tabbable element after the given editor, as a learner leaving it would want. */
async function focusPastEditor(page: Page, editorIndex: number): Promise<void> {
  await page.evaluate((index) => {
    const editor = document.querySelectorAll(".CodeMirror")[index];
    const candidates = document.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
    );
    const next = Array.from(candidates).find(candidate =>
      !editor.contains(candidate)
      && Boolean(editor.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING)
      && candidate.getClientRects().length > 0);
    next?.focus();
  }, editorIndex);
}

/**
 * Tabs through a page from the top. Every stop must be visible, outlined and
 * outside hidden content. An editor is left with Escape (its announced exit);
 * when Tab from there re-enters the same editor the walk records a finding and
 * steps past it, so the rest of the page is still checked.
 */
async function tabWalk(page: Page, testInfo: TestInfo, label: string, maxStops = 160): Promise<void> {
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo(0, 0);
  });
  const problems: string[] = [];
  const trapped = new Set<number>();
  let stops = 0;
  for (; stops < maxStops; stops += 1) {
    await page.keyboard.press("Tab");
    const stop = await focusStop(page);
    if (!stop) break;
    if (!stop.visible) problems.push(`invisible stop ${describe(stop)}`);
    if (stop.hidden) problems.push(`stop inside hidden content ${describe(stop)}`);
    if (!stop.outlined) problems.push(`no focus outline on ${describe(stop)}`);
    if (!stop.inEditor) continue;

    await page.keyboard.press("Escape");
    const after = await focusStop(page);
    if (!after || after.inEditor) {
      problems.push(`Escape did not leave editor ${stop.editorIndex}`);
      await focusPastEditor(page, stop.editorIndex);
      continue;
    }
    // Walk forward from the exit point until the stop after the editor.
    let back: Stop | null = after;
    for (let guard = 0; guard < 12 && back && !back.inEditor; guard += 1) {
      const position = await page.evaluate((index) => {
        const editor = document.querySelectorAll(".CodeMirror")[index];
        const active = document.activeElement;
        return active ? editor.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING : 0;
      }, stop.editorIndex);
      if (position) break;
      await page.keyboard.press("Tab");
      back = await focusStop(page);
    }
    if (back?.inEditor && back.editorIndex === stop.editorIndex && !trapped.has(stop.editorIndex)) {
      trapped.add(stop.editorIndex);
      testInfo.annotations.push({
        type: "finding",
        description: `${label}: Escape leaves editor ${stop.editorIndex} backwards, and Tab returns into it; moving past it needs Shift+Tab around or a pointer.`,
      });
    }
    if (back?.inEditor) await focusPastEditor(page, stop.editorIndex);
  }
  await testInfo.attach(`tab-walk-${label}`, {
    body: JSON.stringify({ stops, reachedEnd: stops < maxStops, problems }, null, 2), contentType: "application/json",
  });
  expect(problems, `${label} tab walk`).toEqual([]);
  expect(stops, `${label} has at least one Tab stop`).toBeGreaterThan(0);
}

test.describe("shell", () => {
  test("the first Tab stops are the skip links, shown on focus, and they move focus", async ({ page, baseURL }) => {
    const check = watchPageErrors(page);
    for (const path of ["/", "/courses/python-foundations/basics/first-program"]) {
      await openRoute(page, baseURL!, path, "dark");
      await page.keyboard.press("Tab");
      const content = page.getByRole("link", { name: "Skip to content", exact: true });
      await expect(content).toBeFocused();
      const box = await content.boundingBox();
      expect(box && box.width > 1 && box.height > 1, `${path}: skip link is visible when focused`).toBe(true);
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "Skip to navigation", exact: true })).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Enter");
      await expect(page.locator("#main")).toBeFocused();
    }
    check();
  });

  test("the primary navigation is reachable in reading order", async ({ page, baseURL }) => {
    await openRoute(page, baseURL!, "/", "dark");
    const order: string[] = [];
    for (let i = 0; i < 25 && !order.includes("button-more-menu"); i += 1) {
      await page.keyboard.press("Tab");
      const stop = await focusStop(page);
      if (stop?.testId) order.push(stop.testId);
    }
    const expected = ["link-courses", "link-lab", "link-quizzes", "link-playground", "button-more-menu"];
    expect(order.filter(id => expected.includes(id))).toEqual(expected);
  });

  test("Explore opens from the keyboard, moves with arrows, closes on Escape and follows a link", async ({ page, baseURL }) => {
    await openRoute(page, baseURL!, "/", "dark");
    const trigger = page.getByTestId("button-more-menu");
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeVisible();
    // Gate G5: Explore opens on its Practise group, so Flashcards comes first.
    await expect(page.getByTestId("link-more-flashcards")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByTestId("link-more-review")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(trigger).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(page.getByTestId("link-more-flashcards")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    // The menu moves focus on a timer; Enter before that would follow the first link.
    await expect(page.getByTestId("link-more-review")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/review$/);
  });

  test("the profile menu reaches every item, Sign out included, and returns focus", async ({ page, baseURL, browser }, testInfo) => {
    const cookies = await learnerCookies(browser, testInfo);
    await openRoute(page, baseURL!, "/dashboard", "dark", cookies);
    const trigger = page.getByTestId("link-account");
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeVisible();
    await expect(page.getByTestId("link-profile-dashboard")).toBeFocused();
    await page.keyboard.press("End");
    await expect(page.getByTestId("button-logout")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("the narrow-window drawer opens by key and Escape hands focus back to its toggle", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 900, height: 800 });
    await openRoute(page, baseURL!, "/", "dark");
    const toggle = page.getByTestId("button-menu");
    await toggle.focus();
    await page.keyboard.press("Enter");
    const panel = page.getByTestId("menu-panel");
    await expect(panel).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("input-mobile-search")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test("Pause motion and the theme toggle work from the keyboard", async ({ page, baseURL }) => {
    await openRoute(page, baseURL!, "/", "dark");
    const pause = page.getByTestId("button-pause-motion");
    await pause.focus();
    await page.keyboard.press("Space");
    await expect(pause).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
    await page.keyboard.press("Enter");
    await expect(pause).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("html")).not.toHaveAttribute("data-motion", "off");

    const theme = page.getByTestId("button-theme");
    await theme.focus();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    await expect(theme).toBeFocused();
  });
});

test.describe("tab walks", () => {
  for (const path of ["/", "/courses", "/courses/python-foundations/basics/first-program", "/quizzes/python-foundations/basics/first-program", "/leaderboard"]) {
    test(`every Tab stop on ${path} is visible and outlined`, async ({ page, baseURL }, testInfo) => {
      const check = watchPageErrors(page);
      await openRoute(page, baseURL!, path, "dark");
      await tabWalk(page, testInfo, path);
      check();
    });
  }

  test("every Tab stop on the signed-in Home and dashboard is visible and outlined", async ({ page, baseURL, browser }, testInfo) => {
    const cookies = await learnerCookies(browser, testInfo);
    for (const path of ["/", "/dashboard"]) {
      await openRoute(page, baseURL!, path, "light", cookies);
      await tabWalk(page, testInfo, `signed-in ${path}`);
    }
  });
});
