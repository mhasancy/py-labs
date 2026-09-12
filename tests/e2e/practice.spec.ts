import { expect, test } from "@playwright/test";
import { GOOD_PASSWORD, signUp, uniqueUsername } from "./helpers";

const PYTHON_TIMEOUT = 180_000;

test("Practice is discoverable and grouped by every curriculum module", async ({
  page,
}) => {
  await page.goto("/");
  // Practice is a permanent quick action in the navbar at every viewport. It
  // no longer needs a duplicate entry in the hamburger drawer.
  await expect(page.getByTestId("link-practice")).toBeVisible();
  await page.getByTestId("link-practice").click();

  await expect(page).toHaveURL(/\/practice$/);
  await expect(
    page.getByRole("heading", { name: "Learn Python by writing Python" }),
  ).toBeVisible();
  for (const id of [
    "basics",
    "flow",
    "data-structures",
    "functions",
    "next-steps",
    "projects",
  ]) {
    await expect(page.getByTestId(`button-practice-${id}`)).toBeVisible();
  }
});

test("a practice module exposes lesson drills, labs and topic reading", async ({
  page,
}) => {
  await page.goto("/practice/basics");

  await expect(page.getByText("Lesson coding drills")).toBeVisible();
  await expect(page.getByText("Coding practice — write it yourself")).toBeVisible();
  await expect(page.locator("[data-exercise-id]")).toHaveCount(9);
  const reading = page.getByTestId("further-reading");
  await expect(reading.getByRole("link").first()).toBeVisible();
  await expect(reading).not.toContainText("Programiz:");
  await expect(page.getByText("Run checks").first()).toBeVisible();
  await expect(page.getByText("Show a hint").first()).toBeVisible();
  await expect(page.getByText("Reset code").first()).toBeVisible();
});

test("a module lab pass is saved and shared with the module page", async ({
  page,
}) => {
  test.setTimeout(PYTHON_TIMEOUT + 60_000);
  await signUp(page, uniqueUsername("practice"), GOOD_PASSWORD);
  await page.goto("/practice/basics");

  const lab = page.locator("#exercise-practice-basics-lab-hello");
  await lab.scrollIntoViewIfNeeded();
  await page.waitForFunction(() =>
    Boolean(
      document.querySelector(
        "#exercise-practice-basics-lab-hello .CodeMirror",
      ),
    ),
  );
  await page.evaluate(() => {
    const host = document.querySelector(
      "#exercise-practice-basics-lab-hello .CodeMirror",
    ) as unknown as {
      CodeMirror: { setValue: (value: string) => void };
    };
    host.CodeMirror.setValue('print("Hello, Bangladesh!")\n');
  });
  await lab.getByTestId("button-check").click();
  await expect(lab).toContainText("Browser practice checks passed.", {
    timeout: PYTHON_TIMEOUT,
  });

  await page.goto("/module/basics#coding-practice");
  await expect(
    page.locator("#exercise-practice-basics-lab-hello"),
  ).toContainText("Practice complete");
});
