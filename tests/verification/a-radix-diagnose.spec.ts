import { test, type Page } from "@playwright/test";
import { learnerCookies, openRoute } from "./routes";

// TEMPORARY diagnostic for radix-ui 1.9.1 (removed before review).
test.skip(({ isMobile }) => isMobile, "desktop only");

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
async function trace(page: Page) {
  await page.evaluate(installTrace);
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

test("diag E: Explore on a cold server, exactly as the keyboard pass", async ({ page, baseURL }) => {
  await page.addInitScript(installTrace);
  await openRoute(page, baseURL!, "/", "dark");
  const trigger = page.getByTestId("button-more-menu");
  await trigger.focus();
  const state = await trigger.getAttribute("data-state");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(3000);
  console.log(`E trigger data-state at Enter: ${state}`);
  await dump(page, "E explore cold");
});

for (const [name, id, signedIn] of [["profile", "link-account", true], ["explore", "button-more-menu", false]] as const) {
  test(`diag D: ${name}, Enter before the menu code arrives`, async ({ page, baseURL, browser }, testInfo) => {
    const cookies = signedIn ? await learnerCookies(browser, testInfo) : [];
    await openRoute(page, baseURL!, signedIn ? "/dashboard" : "/", "dark", cookies);
    await page.route("**/_next/static/chunks/**", async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      await route.continue();
    });
    await trace(page);
    const trigger = page.getByTestId(id);
    await trigger.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(3500);
    await dump(page, `D ${name}`);
  });
}
