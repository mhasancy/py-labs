import { test, type Page } from "@playwright/test";
import { learnerCookies, openRoute } from "./routes";

// TEMPORARY diagnostic for radix-ui 1.9.1 (removed before review).
test.skip(({ isMobile }) => isMobile, "desktop only");

async function trace(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __f: string[] };
    w.__f = [];
    const t0 = performance.now();
    const d = (el: EventTarget | null) => {
      const e = el as HTMLElement | null;
      if (!e || !e.tagName) return String(el);
      return `${e.tagName}${e.getAttribute("data-testid") ? `[${e.getAttribute("data-testid")}]` : ""}${e.getAttribute("role") ? `{${e.getAttribute("role")}}` : ""}${e.getAttribute("data-state") ? `<${e.getAttribute("data-state")}>` : ""}`;
    };
    for (const type of ["focusin", "focusout", "keydown", "click", "pointerdown"]) {
      document.addEventListener(type, (ev) => {
        w.__f.push(`${Math.round(performance.now() - t0)}ms ${type} target=${d(ev.target)} related=${d((ev as FocusEvent).relatedTarget ?? null)} key=${(ev as KeyboardEvent).key ?? ""} detail=${(ev as MouseEvent).detail ?? ""}`);
      }, true);
    }
  });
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

test("diag A: profile, Enter straight after focus", async ({ page, baseURL, browser }, testInfo) => {
  const cookies = await learnerCookies(browser, testInfo);
  await openRoute(page, baseURL!, "/dashboard", "dark", cookies);
  await trace(page);
  const trigger = page.getByTestId("link-account");
  await trigger.focus();
  const state = await trigger.getAttribute("data-state");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  console.log(`trigger data-state at Enter: ${state}`);
  await dump(page, "A");
});

test("diag B: profile, Enter after the loaded menu swapped in", async ({ page, baseURL, browser }, testInfo) => {
  const cookies = await learnerCookies(browser, testInfo);
  await openRoute(page, baseURL!, "/dashboard", "dark", cookies);
  await trace(page);
  const trigger = page.getByTestId("link-account");
  await trigger.focus();
  await page.locator('[data-testid="link-account"][data-state]').waitFor();
  await page.waitForTimeout(300);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  await dump(page, "B");
});

test("diag C: explore menu, Enter after swap", async ({ page, baseURL, browser }, testInfo) => {
  const cookies = await learnerCookies(browser, testInfo);
  await openRoute(page, baseURL!, "/dashboard", "dark", cookies);
  await trace(page);
  const trigger = page.getByTestId("button-more-menu");
  await trigger.focus();
  await page.locator('[data-testid="button-more-menu"][data-state]').waitFor();
  await page.waitForTimeout(300);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  await dump(page, "C");
});
