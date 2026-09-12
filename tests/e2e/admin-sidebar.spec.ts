import { expect, test, type Locator, type Page } from "@playwright/test";
import { ADMIN, signIn } from "./helpers";

async function expectUnobscuredBelowNavigation(page: Page, button: Locator) {
  await expect(button).toBeVisible();
  await expect(async () => {
    const header = await page.locator("#navigation").boundingBox();
    const control = await button.boundingBox();
    expect(header).not.toBeNull();
    expect(control).not.toBeNull();
    expect(control!.y).toBeGreaterThanOrEqual(header!.y + header!.height + 8);
    expect(control!.height).toBeGreaterThanOrEqual(40);
    expect(control!.width).toBeGreaterThanOrEqual(40);
    // Check the edges as well as the center: a negative border offset used to
    // clip half of the control while the fixed site header covered the rest.
    expect(await button.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return [0.1, 0.5, 0.9].every((fraction) => {
        const target = document.elementFromPoint(box.x + box.width * fraction, box.y + box.height / 2);
        return target !== null && element.contains(target);
      });
    })).toBe(true);
  }).toPass();
}

test("admin collapse control stays below the header and visible at both desktop widths", async ({ page, isMobile }) => {
  test.skip(isMobile, "Desktop sidebar uses a separate mobile menu below 1024px.");
  await signIn(page, ADMIN.username, ADMIN.password);
  await page.evaluate(() => localStorage.removeItem("pylabs_admin_sidebar_collapsed"));
  await page.goto("/admin");
  const sidebar = page.getByRole("complementary", { name: "Admin sidebar", exact: true });
  const button = page.getByTestId("button-collapse-sidebar");

  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(sidebar).toHaveAttribute("data-hydrated", "true");
    await expect(button).toHaveAccessibleName("Collapse sidebar");
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expectUnobscuredBelowNavigation(page, button);

    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAccessibleName("Expand sidebar");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toBeFocused();
    await expectUnobscuredBelowNavigation(page, button);

    // Persisting the preference must not hide the only route back to labels.
    await page.reload();
    await expect(sidebar).toHaveAttribute("data-hydrated", "true");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expectUnobscuredBelowNavigation(page, button);
    await button.focus();
    await page.keyboard.press("Space");
    await expect(button).toHaveAccessibleName("Collapse sidebar");
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expectUnobscuredBelowNavigation(page, button);
  }
});

test("mobile admin menu stays below navigation and restores keyboard focus on Escape", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Mobile drawer replaces the desktop collapse control.");
  await signIn(page, ADMIN.username, ADMIN.password);
  await page.goto("/admin");
  const trigger = page.getByRole("button", { name: "Open admin sidebar menu" });
  const drawer = page.locator("#mobile-admin-navigation");
  await expect(page.getByTestId("button-collapse-sidebar")).not.toBeVisible();
  await expectUnobscuredBelowNavigation(page, trigger);
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(drawer).toHaveAttribute("inert", "");
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(drawer).not.toHaveAttribute("inert", "");
  await expect(drawer.getByRole("link", { name: "Learners", exact: true })).toBeVisible();
  await drawer.getByRole("button", { name: "Close admin menu" }).focus();
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
  await expect(drawer).toHaveAttribute("inert", "");
});
