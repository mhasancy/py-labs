import { expect, test } from "@playwright/test";

test("the ring plot changes density and projection without navigating", async ({ page }) => {
  await page.goto("/");
  const plot = page.getByRole("region", { name: "Interactive ring plot" });
  await expect(plot.locator("svg circle")).toHaveCount(64);
  await plot.getByRole("button", { name: "More rings" }).click();
  await expect(plot.locator("svg circle")).toHaveCount(72);
  await plot.getByRole("button", { name: "Tilt" }).click();
  await expect(plot.getByRole("img")).toHaveAccessibleName(/0.85 radians/);
  await plot.getByRole("button", { name: "Fewer rings" }).click();
  await expect(plot.locator("svg circle")).toHaveCount(64);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("the curriculum index leads into the course and its lesson", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("link-home-courses").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Choose a course");
  await page.getByTestId("button-open-course-python-foundations-v1").click();
  await page.getByTestId("link-lesson-first-program").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your First Python Program");
});

test("a reader can step through the example with motion paused", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const steps = page.getByRole("group", { name: "Choose a step in the example" });
  const first = steps.getByRole("button", { name: "Step 1: Read the task" });
  await first.focus();
  await first.press("Enter");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("1 test failing", { exact: true })).toBeVisible();
});
