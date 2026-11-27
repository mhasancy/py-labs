import { expect, test, type Page } from "@playwright/test";

/**
 * The fixed header may slide out of the reading path — but it must always be
 * findable again. These checks pin the contract from the learner's side:
 * downwards hides it, the first upward scroll returns it, focus inside it keeps
 * it on screen, and visitors who prefer reduced motion keep a static bar.
 */

async function headerState(page: Page) {
  return page.evaluate(() => {
    const header = document.getElementById("navigation")!;
    const box = header.getBoundingClientRect();
    return {
      hidden: header.getAttribute("data-nav-hidden") === "true",
      top: Math.round(box.top),
      bottom: Math.round(box.bottom),
    };
  });
}

/** One scroll step plus the 380ms hide transition. */
async function scrollBy(page: Page, distance: number) {
  await page.evaluate((step) => window.scrollBy(0, step), distance);
  await page.waitForTimeout(450);
}

test("the header slides away on the way down and returns on the first upward scroll", async ({
  page,
}) => {
  await page.goto("/");
  const header = page.locator("#navigation");
  await expect(header).toBeVisible();
  expect((await headerState(page)).hidden).toBe(false);

  // Scrolling down past the header threshold takes it off screen entirely,
  // while the layout spacer keeps the page content from jumping.
  await scrollBy(page, 400);
  expect((await headerState(page)).hidden).toBe(true);
  // The slide is a CSS transition, so wait for it to finish rather than
  // sampling once after a fixed delay.
  await expect.poll(async () => (await headerState(page)).bottom).toBeLessThanOrEqual(0);

  // Continuing downwards must not bring it back.
  await scrollBy(page, 400);
  expect((await headerState(page)).hidden).toBe(true);

  // The first upward scroll returns it.
  await scrollBy(page, -120);
  expect((await headerState(page)).hidden).toBe(false);
  await expect.poll(async () => (await headerState(page)).top).toBe(0);
});

test("focus inside the header keeps the navigation reachable", async ({
  page,
}) => {
  await page.goto("/");

  await scrollBy(page, 600);
  expect((await headerState(page)).hidden).toBe(true);

  // A visible keyboard focus ring brings the header back and keeps it there
  // while the learner is tabbing through it.
  await page.getByTestId("link-home-logo").focus();
  await page.waitForTimeout(450);
  expect((await headerState(page)).hidden).toBe(false);
  await scrollBy(page, 200);
  expect((await headerState(page)).hidden).toBe(false);

  // A mouse click also leaves focus on that link, but it must not pin the bar
  // open for the rest of the session. Clear the keyboard focus first: clicking
  // an element that already shows a focus ring keeps it `:focus-visible`.
  await page.getByTestId("link-home-logo").blur();
  await page.getByTestId("link-home-logo").click();
  await expect
    .poll(() => page.evaluate(() => window.scrollY), { timeout: 5_000 })
    .toBeLessThan(5);
  await expect(page.getByTestId("link-home-logo")).toBeFocused();
  await scrollBy(page, 400);
  expect((await headerState(page)).hidden).toBe(true);
});

test("prefers-reduced-motion keeps the header in place", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  await scrollBy(page, 600);
  const state = await headerState(page);
  expect(state.hidden).toBe(false);
  expect(state.top).toBe(0);
});
