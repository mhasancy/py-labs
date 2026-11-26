import { expect, test, type Page } from "@playwright/test";
import { getModule } from "../../src/content";
import { QUIZ_COMPLETED_LESSONS } from "../../src/lib/lesson-completion-rules";
import { FULL_LESSONS } from "../helpers/lessons";
import { choice } from "../helpers/quiz";
import { GOOD_PASSWORD, signUp, studyLesson, uniqueUsername } from "./helpers";

const PYTHON_TIMEOUT = 180_000;

/**
 * Unlocks a module's labs the way a learner does: complete every lesson, then
 * finish every lesson quiz. A quiz-completed lesson (first-program) has no
 * complete button; passing its quiz completes it, so every quiz is answered
 * correctly. Needs `page.clock.install()` before sign-up, for `studyLesson`.
 */
async function completeModule(page: Page, moduleId: string): Promise<void> {
  for (const meta of getModule(moduleId)!.lessons) {
    const lesson = FULL_LESSONS.find((item) => item.id === meta.id)!;
    if (!QUIZ_COMPLETED_LESSONS.has(lesson.id)) {
      await page.goto(`/lesson/${lesson.id}`);
      await studyLesson(page);
    }
    await page.goto(`/quiz/${lesson.id}`);
    await page.getByTestId("button-start-quiz").click();
    for (let index = 0; index < lesson.quiz.length; index++) {
      await page.getByTestId(`option-${choice(lesson.quiz[index]).answer}`).click();
      if (index < lesson.quiz.length - 1) await page.getByTestId("button-next-question").click();
      else await page.getByTestId("button-finish-quiz").click();
    }
    await expect(page.getByTestId("quiz-results")).toBeVisible();
  }
}

test("the Lab is discoverable and grouped by every curriculum module", async ({
  page,
}) => {
  await page.goto("/");
  // The Lab is a top-level link at lg and up, and in the mobile menu below it.
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    await page.getByTestId("link-lab").click();
  } else {
    await page.getByTestId("button-menu").click();
    await page.getByTestId("menu-panel").getByRole("link", { name: "Lab", exact: true }).click();
  }

  await expect(page).toHaveURL(/\/lab$/);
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
    await expect(page.getByTestId(`button-lab-${id}`)).toBeVisible();
  }
});

test("old Practice addresses land on the Lab", async ({ page }) => {
  await page.goto("/practice");
  await expect(page).toHaveURL(/\/lab$/);
  await page.goto("/practice/basics");
  await expect(page).toHaveURL(/\/lab\/module\/basics$/);
});

test("guests see the Lab locked on the hub and on module labs", async ({ page }) => {
  await page.goto("/lab");
  await expect(page.getByRole("heading", { name: "Sign in to use the Lab" })).toBeVisible();
  await expect(page.getByText("Every editor and check works now")).toHaveCount(0);

  await page.goto("/module/basics");
  const labs = page.getByTestId("exercise-collection");
  await expect(labs).toContainText("The Lab needs an account.");
  await expect(labs).not.toContainText("this visit");
  await expect(labs.getByTestId("exercise-locked").first()).toBeVisible();
  await expect(labs.getByRole("link", { name: "Sign in" }).first()).toHaveAttribute("href", "/signin");
});

test("a module Lab stays locked until the module's lessons and quizzes are done", async ({
  page,
}) => {
  // A guest is asked to sign in and is brought back here afterwards.
  await page.goto("/lab/module/basics");
  const locked = page.getByTestId("lab-locked");
  await expect(locked).toContainText("Sign in to use this Lab");
  await expect(locked.getByRole("link", { name: "Sign in", exact: true })).toHaveAttribute(
    "href",
    `/signin?next=${encodeURIComponent("/lab/module/basics")}`,
  );
  // Topic reading stays open to everyone.
  const reading = page.getByTestId("further-reading").first();
  await expect(reading.getByRole("link").first()).toBeVisible();
  await expect(reading).not.toContainText("Programiz:");

  // A new learner is shown what is left and where to go next, but no drills yet.
  await signUp(page, uniqueUsername("drills"), GOOD_PASSWORD);
  await page.goto("/lab/module/basics");
  await expect(page.getByTestId("lab-locked")).toContainText("This Lab is locked");
  await expect(
    page.getByTestId("lab-locked").getByRole("link", { name: /^Next lesson:/ }),
  ).toBeVisible();
  await expect(page.locator("[data-exercise-id]")).toHaveCount(0);

  // The module page applies the same lock to its labs.
  await page.goto("/module/basics");
  await expect(page.getByTestId("labs-locked")).toContainText("0/5 lessons complete");
  await expect(page.getByTestId("exercise-collection")).toHaveCount(0);
});

test("a module lab pass is saved and shared with the module page", async ({
  page,
}) => {
  test.setTimeout(PYTHON_TIMEOUT + 240_000);
  await page.clock.install();
  await signUp(page, uniqueUsername("practice"), GOOD_PASSWORD);
  await completeModule(page, "basics");
  await page.goto("/lab/module/basics");
  await expect(page.getByTestId("lab-locked")).toHaveCount(0);

  const lab = page.locator("#exercise-practice-basics-lab-hello");
  // The page re-renders once after the quizzes' progress refresh; wait for the
  // settled lab before scrolling to it.
  await expect(lab).toBeVisible();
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
