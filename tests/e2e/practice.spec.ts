import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { getModule } from "../../src/content";
import { QUIZ_COMPLETED_LESSONS } from "../../src/lib/lesson-completion-rules";
import { FULL_LESSONS } from "../helpers/lessons";
import { GOOD_PASSWORD, answerQuestion, pagesOf, signUp, studyLesson, uniqueUsername } from "./helpers";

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
      await page.goto(pagesOf(lesson.id).read);
      await studyLesson(page);
    }
    await page.goto(pagesOf(lesson.id).quiz);
    await page.getByTestId("button-start-quiz").click();
    const drawn = Math.min(lesson.quiz.length, 12);
    for (let index = 0; index < drawn; index++) {
      const id = await page.getByTestId("quiz").getAttribute("data-question-id");
      await answerQuestion(page, lesson.quiz.find((item) => item.id === id)!, true);
      if (index < drawn - 1) await page.getByTestId("button-next-question").click();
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
    await page.getByTestId("menu-panel").getByRole("link", { name: "Labs", exact: true }).click();
  }

  await expect(page).toHaveURL(/\/labs$/);
  await expect(
    page.getByRole("heading", { name: "Learn Python by writing Python" }),
  ).toBeVisible();
  for (const id of [
    "basics",
    "flow",
    "sequences",
    "functions",
    "errors",
    "iteration",
  ]) {
    await expect(page.getByTestId(`button-lab-${id}`)).toBeVisible();
  }
});

test("old Practice addresses land on the Lab", async ({ page }) => {
  await page.goto("/practice");
  await expect(page).toHaveURL(/\/labs$/);
  await page.goto("/practice/basics");
  await expect(page).toHaveURL(/\/labs\/python-foundations\/basics$/);
});

test("old singular Lab addresses land on the section-first Lab pages", async ({ page }) => {
  await page.goto("/lab");
  await expect(page).toHaveURL(/\/labs$/);
  await page.goto("/lab/module/basics");
  await expect(page).toHaveURL(/\/labs\/python-foundations\/basics$/);
  await page.goto("/lab/for-loop");
  await expect(page).toHaveURL(/\/labs\/python-foundations\/flow\/for-loop$/);
});

test("guests are asked to sign in on the Lab hub and on module labs", async ({ page }) => {
  await page.goto("/labs");
  await expect(page.getByRole("heading", { name: "Sign in to keep your Lab progress" })).toBeVisible();
  await expect(page.getByText("Every editor and check works now")).toHaveCount(0);

  // Labs live only in the Lab section: the module page links there and hosts none.
  await page.goto("/courses/python-foundations/basics");
  await expect(page.getByTestId("exercise-collection")).toHaveCount(0);
  await expect(page.getByTestId("button-lab")).toHaveAttribute("href", "/labs/python-foundations/basics");

  await page.goto("/labs/python-foundations/basics");
  const labs = page.getByTestId("exercise-collection");
  await expect(labs).toContainText("The Lab needs an account.");
  await expect(labs).not.toContainText("this visit");
  await expect(labs.getByTestId("exercise-signin").first()).toBeVisible();
  await expect(labs.getByRole("link", { name: "Sign in" }).first()).toHaveAttribute(
    "href",
    `/signin?next=${encodeURIComponent("/labs/python-foundations/basics")}`,
  );
});

test("a module Lab is open to any signed-in learner from the start", async ({
  page,
}) => {
  // A guest is asked to sign in and is brought back here afterwards.
  await page.goto("/labs/python-foundations/basics");
  const signin = page.getByTestId("lab-signin");
  await expect(signin).toContainText("Sign in to use this Lab");
  await expect(signin.getByRole("link", { name: "Sign in", exact: true })).toHaveAttribute(
    "href",
    `/signin?next=${encodeURIComponent("/labs/python-foundations/basics")}`,
  );
  // Topic reading stays open to everyone.
  const reading = page.getByTestId("further-reading").first();
  await expect(reading.getByRole("link").first()).toBeVisible();
  await expect(reading).not.toContainText("Programiz:");

  // A new learner gets the drills at once: there is no progression lock.
  await signUp(page, uniqueUsername("drills"), GOOD_PASSWORD);
  await page.goto("/labs/python-foundations/basics");
  await expect(page.getByTestId("lab-signin")).toHaveCount(0);
  await expect(page.locator("[data-exercise-id]").first()).toBeVisible();

  await page.goto("/courses/python-foundations/basics");
  await expect(page.getByTestId("labs-locked")).toHaveCount(0);
});

test("a module lab pass is saved and shown when the module Lab is opened again", async ({
  page,
}) => {
  test.setTimeout(PYTHON_TIMEOUT + 240_000);
  await page.clock.install();
  await signUp(page, uniqueUsername("practice"), GOOD_PASSWORD);
  await completeModule(page, "basics");
  await page.goto("/labs/python-foundations/basics");
  await expect(page.getByTestId("lab-signin")).toHaveCount(0);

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

  await page.goto("/labs/python-foundations/basics#coding-practice");
  await expect(
    page.locator("#exercise-practice-basics-lab-hello"),
  ).toContainText("Practice complete");
});

test("a Lab task's used-up hints lead to arranging the lines, and the arranged code passes", async ({ page }) => {
  test.setTimeout(PYTHON_TIMEOUT + 60_000);
  const solution = (JSON.parse(readFileSync(join(process.cwd(), "src/content/lessons/lists.json"), "utf8")) as {
    labTasks: { id: string; solution: string }[];
  }).labTasks.find((task) => task.id === "shopping-list")!.solution;
  const wanted = solution.split("\n").filter((line) => line.trim() !== "");

  await signUp(page, uniqueUsername("arrange"), GOOD_PASSWORD);
  await page.goto(pagesOf("lists").lab);
  const task = page.getByRole("listitem", { name: /Build a shopping list/ });
  await expect(task.getByTestId("stuck-help")).toHaveCount(0);
  await task.getByTestId("button-hint").click();
  await expect(task.getByTestId("button-hint")).toContainText("Next hint (1/2)");
  await task.getByTestId("button-hint").click();
  await expect(task.getByTestId("button-hint")).toContainText("No hints left");
  // The whole solution is no longer one click away.
  await expect(task.getByTestId("button-toggle-solution")).toHaveCount(0);

  await task.getByTestId("button-arrange").click();
  const list = task.getByTestId("arrange-lines");
  await expect(list.locator("li")).toHaveCount(wanted.length);
  const shown = async () => list.locator("li code").allTextContents();
  expect(await shown()).not.toEqual(wanted);

  // A wrong order marks only the first line out of place.
  await task.getByTestId("button-check-order").click();
  await expect(task.getByTestId("text-arrange-status")).toContainText("first line out of place");
  await expect(list.locator("li[data-marked]")).toHaveCount(1);

  for (let target = 0; target < wanted.length; target++) {
    let at = (await shown()).findIndex((text, index) => index >= target && text === wanted[target]);
    while (at > target) {
      await list.getByRole("button", { name: `Move line ${at + 1} up` }).click();
      at -= 1;
    }
  }
  expect(await shown()).toEqual(wanted);
  await task.getByTestId("button-check-order").click();
  await expect(task.getByTestId("text-arrange-status")).toContainText("That order is right");

  await task.getByTestId("button-check").click();
  await expect(task.getByTestId("text-verdict")).toContainText("Browser practice checks passed.", { timeout: PYTHON_TIMEOUT });
});
