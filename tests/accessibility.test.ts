import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { GOOD_PASSWORD, signUp, uniqueUsername } from "./e2e/helpers";

const runtimeErrors = new WeakMap<Page, Array<{ name: string; message: string; stack: string }>>();

test.beforeEach(({ page }) => {
  const errors: Array<{ name: string; message: string; stack: string }> = [];
  runtimeErrors.set(page, errors);
  // A successful axe scan must not conceal failed hydration or unhandled app
  // errors. These diagnostics use only the isolated synthetic test environment.
  page.on("pageerror", error => errors.push({
    name: error.name, message: error.message.slice(0, 2000), stack: (error.stack ?? "").slice(0, 5000),
  }));
});

test.afterEach(async ({ page }, testInfo) => {
  const errors = runtimeErrors.get(page) ?? [];
  if (errors.length) await testInfo.attach("browser-runtime-errors", {
    body: JSON.stringify(errors, null, 2), contentType: "application/json",
  });
  expect(errors, "Unexpected browser runtime errors occurred during the accessibility journey").toEqual([]);
});

async function scan(page: Page, testInfo: TestInfo) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  await testInfo.attach("axe-results", { body: JSON.stringify(results, null, 2), contentType: "application/json" });
  expect(results.violations, JSON.stringify(results.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(node => node.target) })), null, 2)).toEqual([]);
}

for (const theme of ["light", "dark"]) {
  test(`dashboard has no automated WCAG2.1AA violations in ${theme} theme`, async ({ page, baseURL }, testInfo) => {
    await page.context().addCookies([{ name: "MahadiLabs_theme", value: theme, url: baseURL! }]);
    await signUp(page, uniqueUsername("axe"), GOOD_PASSWORD, "Accessibility Learner");
    await page.goto("/dashboard");
    await expect(page.getByTestId("heatmap")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Recent quiz attempts" })).toBeVisible();
    await scan(page, testInfo);
  });
}

/** Scrolls to the end so scroll-reveal sections finish their fade before axe measures contrast. */
async function revealEverything(page: Page) {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(600);
  await page.evaluate(() => window.scrollTo(0, 0));
}

for (const theme of ["light", "dark"]) {
  test(`home has no automated WCAG2.1AA violations for a guest and a learner in ${theme} theme`, async ({ page, baseURL }, testInfo) => {
    await page.context().addCookies([{ name: "MahadiLabs_theme", value: theme, url: baseURL! }]);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Learn Python by running it." })).toBeVisible();
    await revealEverything(page);
    await scan(page, testInfo);
    // A phone must not scroll sideways on Home.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

    await signUp(page, uniqueUsername("axehome"), GOOD_PASSWORD, "Maria Garcia");
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Welcome back, Maria." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "today" })).toBeVisible();
    await revealEverything(page);
    await scan(page, testInfo);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

test("playground is labelled, announces state and exposes all image alternatives", async ({ page }, testInfo) => {
  await page.goto("/playground");
  await expect(page.locator(".CodeMirror" )).toBeVisible();
  await expect(page.getByRole("region", { name: "Python execution output" })).toBeVisible();
  await expect(page.getByTestId("text-run-state")).toHaveAttribute("aria-live", "polite");
  await expect(page.locator("img:not([alt])")).toHaveCount(0);
  await scan(page, testInfo);
});

test("keyboard skip links move focus to content and responsive navigation", async ({ page }) => {
  await page.goto("/playground");
  const content = page.getByRole("link", { name: "Skip to content", exact: true });
  await content.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  const navigation = page.getByRole("link", { name: "Skip to navigation", exact: true });
  await navigation.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#navigation")).toBeFocused();
});

test("splitter keyboard bounds and editor escape preserve focus access", async ({ page, isMobile }) => {
  await page.goto("/playground");
  await expect(page.locator(".CodeMirror")).toBeVisible();
  const editor = page.getByRole("textbox", { name: "Python code editor. Press Escape to leave the editor.", exact: true });
  await editor.focus();
  await page.keyboard.press("Escape");
  // Escape explicitly returns to Run. Tab from Run may legitimately re-enter
  // the editor because it is the next control in DOM order.
  await expect(page.getByTestId("button-run")).toBeFocused();
  await expect(editor).not.toBeFocused();
  const divider = page.getByRole("separator", { name: "Resize code and output panes" });
  if (isMobile) { await expect(divider).toHaveCount(0); return; }
  await divider.focus();
  await page.keyboard.press("Home");
  await expect(divider).toHaveAttribute("aria-valuenow", "20");
  await page.keyboard.press("ArrowLeft");
  await expect(divider).toHaveAttribute("aria-valuenow", "20");
  await page.keyboard.press("ArrowRight");
  await expect(divider).toHaveAttribute("aria-valuenow", "23");
  await page.keyboard.press("End");
  await expect(divider).toHaveAttribute("aria-valuenow", "80");
  await page.keyboard.press("ArrowRight");
  await expect(divider).toHaveAttribute("aria-valuenow", "80");
  await expect(divider).toHaveAttribute("aria-controls", "playground-code-pane");
});
