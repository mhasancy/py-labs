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

test("guests see coding practice locked on the hub and on module labs", async ({ page }) => {
  await page.goto("/practice");
  await expect(page.getByRole("heading", { name: "Sign in to practise" })).toBeVisible();
  await expect(page.getByText("Every editor and check works now")).toHaveCount(0);

  await page.goto("/module/basics");
  const labs = page.getByTestId("exercise-collection");
  await expect(labs).toContainText("Coding practice needs an account.");
  await expect(labs).not.toContainText("this visit");
  await expect(labs.getByTestId("exercise-locked").first()).toBeVisible();
  await expect(labs.getByRole("link", { name: "Sign in" }).first()).toHaveAttribute("href", "/signin");
});

test("module practice stays locked until the module's lessons and quizzes are done", async ({
  page,
}) => {
  // A guest is asked to sign in and is brought back here afterwards.
  await page.goto("/practice/basics");
  const locked = page.getByTestId("practice-locked");
  await expect(locked).toContainText("Coding Practice Locked");
  await expect(locked.getByRole("link", { name: "Sign in to practice" })).toHaveAttribute(
    "href",
    `/signin?next=${encodeURIComponent("/practice/basics")}`,
  );
  // Topic reading stays open to everyone.
  const reading = page.getByTestId("further-reading").first();
  await expect(reading.getByRole("link").first()).toBeVisible();
  await expect(reading).not.toContainText("Programiz:");

  // A new learner is shown what is left and where to go next, but no drills yet.
  await signUp(page, uniqueUsername("drills"), GOOD_PASSWORD);
  await page.goto("/practice/basics");
  await expect(page.getByTestId("practice-locked")).toContainText("Module Practice Locked");
  await expect(
    page.getByTestId("practice-locked").getByRole("link", { name: /^Next lesson:/ }),
  ).toBeVisible();
  await expect(page.locator("[data-exercise-id]")).toHaveCount(0);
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
