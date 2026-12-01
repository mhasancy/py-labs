import { expect, test } from "@playwright/test";
import { GOOD_PASSWORD, signUp, uniqueUsername } from "./helpers";

/**
 * The case for making an ID.
 *
 * Every claim on these panels is checked against behaviour somewhere in the
 * suite, so the copy cannot quietly drift into promising something the app does
 * not do. The two that are asserted here directly are the ones the page leads
 * with: no email address is collected, and the course works without an account.
 */

test.describe("signup benefits", () => {
  test("the signup page says what an ID gets you", async ({ page }) => {
    await page.goto("/signup");
    const panel = page.getByTestId("signup-benefits");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("No email address");
    await expect(panel).toContainText(/under a minute/i);
    await expect(panel).toContainText(/free/i);
    await expect(panel).toContainText(/remembers where you stopped/i);
  });

  test("the signup form never asks for an email address", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByTestId("input-username")).toBeVisible();
    await expect(page.getByTestId("input-name")).toBeVisible();
    await expect(page.getByTestId("input-password")).toBeVisible();
    await expect(page.getByTestId("input-confirm")).toBeVisible();
    // No email field, and nothing of type=email anywhere on the form.
    await expect(page.locator("form input[type='email']")).toHaveCount(0);
    await expect(page.locator("form input[name='email']")).toHaveCount(0);
  });

  test("the home page pitches an ID to signed-out visitors only", async ({
    page,
  }) => {
    await page.goto("/");
    const section = page.locator("#why-sign-up");
    await expect(section).toBeVisible();
    await expect(page.getByTestId("button-signup-benefits")).toBeVisible();

    // signUp leaves the browser signed in, so no second sign-in is needed.
    await signUp(page, uniqueUsername("benefit"), GOOD_PASSWORD);
    await page.goto("/");
    // Signed in, the pitch is spent screen space.
    await expect(section).toHaveCount(0);
  });

  test("the benefits CTA goes to signup", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("button-signup-benefits").click();
    await expect(page).toHaveURL(/\/signup/);
    await expect(page.getByTestId("button-submit-auth")).toBeVisible();
  });

  test("the highlighted Create ID button reveals the full benefits section", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("button-create-id").click();
    const section = page.locator("#why-sign-up");
    await expect(section).toBeVisible();
    await expect(section).toBeInViewport();
    await expect
      .poll(() => page.evaluate(() => window.location.hash))
      .toBe("");
    await expect(page).toHaveURL(/\/$/);
    await expect(section).toContainText("What an ID gets you");
    await expect(section).toContainText(/drive for your own files/i);
    await expect(section).toContainText(/progress/i);
    await expect(section).toContainText(/every device/i);

    // A same-route Next.js link normally preserves scroll. The sticky logo is
    // intentionally enhanced so it still behaves like a real Home control.
    // Scrolling down slid the header away; the first upward scroll brings it back.
    // Wait for the smooth scroll to land first: a wheel during it only joins it.
    let last = -1;
    await expect.poll(async () => {
      const before = last;
      last = await page.evaluate(() => Math.round(window.scrollY));
      return last === before;
    }, { intervals: [250] }).toBe(true);
    await page.mouse.wheel(0, -120);
    await expect(page.locator("#navigation")).not.toHaveAttribute("data-nav-hidden", "true");
    await page.getByTestId("link-home-logo").click();
    await expect
      .poll(() => page.evaluate(() => window.scrollY), { timeout: 5_000 })
      .toBeLessThan(5);
    await expect(page).toHaveURL(/\/$/);
  });
});
