import { expect, test, type Page } from "@playwright/test";
import { LESSONS } from "../../src/content";
import { GOOD_PASSWORD, signUp, studyLesson, uniqueUsername } from "./helpers";

/**
 * The course itself: lessons, coding practice, quizzes, the graded exercise,
 * notes, bookmarks, the review queue, flashcards, the reference and the cheat
 * sheets.
 *
 * Most of this works signed out, which is the point of the site, so only the
 * tests that assert saved progress bother creating an account.
 */

// Pyodide is downloaded and booted in the browser the first time Python runs.
const PYTHON_TIMEOUT = 180_000;

const LESSON = "/lesson/first-program";
const QUIZ_LENGTH = LESSONS.find((lesson) => lesson.id === "first-program")!.quiz.length;

/** Starts the lesson quiz and answers every question with the same option. */
async function playQuiz(page: Page, option = 0): Promise<void> {
  await page.getByTestId("button-start-quiz").click();
  await expect(page.getByTestId("quiz")).toBeVisible();

  for (let question = 0; question < QUIZ_LENGTH; question += 1) {
    await page.getByTestId(`option-${option}`).click();
    const next = page.getByTestId("button-next-question");
    if (await next.count()) {
      await next.click();
    } else {
      await page.getByTestId("button-finish-quiz").click();
    }
  }
  await expect(page.getByTestId("quiz-results")).toBeVisible();
}

test("a lesson page carries the whole lesson without an account", async ({
  page,
}) => {
  await page.goto(LESSON);

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("practice-section")).toBeVisible();
  // Quizzes are graded on the server and need an account, so a guest gets a
  // locked card that signs them in and brings them back to this lesson.
  const quiz = page.getByTestId("quiz-locked");
  await expect(quiz).toBeVisible();
  await expect(quiz.getByRole("link", { name: "Sign in to start quiz" })).toHaveAttribute(
    "href",
    `/signin?next=${encodeURIComponent(LESSON)}`,
  );
  // Prev and next move through the 29 lessons in course order; the first lesson
  // has no previous one, so this second lesson is the one that has both.
  await expect(page.getByTestId("button-prev-lesson")).toBeVisible();
  await expect(page.getByTestId("button-next-lesson")).toBeVisible();

  // Notes and bookmarks are the two things that need an account, and the page
  // says so rather than showing controls that would fail.
  await expect(page.getByText(/Sign in to keep private notes/i)).toBeVisible();
  await expect(page.getByTestId("button-save")).toHaveCount(0);
});

test("lesson practice uses the interactive coding workflow", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("practice"), GOOD_PASSWORD);
  await page.goto(LESSON);

  // The old reveal-answer questions are replaced by the checked editor
  // exercise later in the lesson.
  await expect(page.getByTestId("button-reveal-answer")).toHaveCount(0);

  await expect(page.getByRole("region", { name: "Practice exercise" })).toBeVisible();
  const exercise = page.locator("#exercise-first-program");
  await expect(exercise.getByTestId("button-check")).toBeVisible();
  await expect(exercise.getByTestId("button-hint")).toBeVisible();
  await expect(exercise.getByText("Reset code")).toBeVisible();
  await expect(page.getByRole("link", { name: /More coding practice/i })).toBeVisible();
});

test("further reading links into PyLabs's own topic reference", async ({
  page,
}) => {
  await page.goto("/lesson/what-is-python");
  const reading = page.getByTestId("further-reading");
  await expect(reading).toContainText("References & Further Reading");
  await expect(reading).toContainText(/PyLabs's own reference library/i);
  await expect(reading).not.toContainText("Programiz");
  await expect(reading.getByRole("link", { name: "print()" })).toBeVisible();
  const links = reading.getByRole("link");
  const count = await links.count();
  expect(count).toBeGreaterThan(1);

  for (let index = 0; index < count; index += 1) {
    await expect(links.nth(index)).toHaveAttribute(
      "href",
      /^\/reference\//,
    );
    await expect(links.nth(index)).not.toHaveAttribute("target", "_blank");
  }


  await page.goto("/lesson/lists");
  const copy = page
    .getByTestId("further-reading")
    .getByRole("link", { name: "copy()" });
  await expect(copy).toHaveAttribute("href", "/reference/list/list-copy");
  await expect(page.getByTestId("further-reading")).toContainText(
    "Make a shallow copy of a list.",
  );
});

test("a lesson quiz unlocks after study, waits to be started, and keeps answers hidden until it is finished", async ({
  page,
}) => {
  await page.clock.install();
  await signUp(page, uniqueUsername("quizzer"), GOOD_PASSWORD);
  await page.goto(LESSON);
  await expect(page.getByTestId("quiz-locked")).toBeVisible();
  await studyLesson(page);

  // Nothing is shown and no clock runs until the learner asks for it, so reading
  // time is not counted against them.
  await expect(page.getByTestId("quiz")).toHaveCount(0);
  await page.getByTestId("button-start-quiz").click();
  await expect(page.getByTestId("quiz")).toBeVisible();
  await expect(page.getByText(`Question 1 of ${QUIZ_LENGTH}`)).toBeVisible();

  // A choice is shown as selected, never as right or wrong: the answer key stays
  // on the server until the attempt is finalized.
  await page.getByTestId("option-0").click();
  await expect(page.getByTestId("option-0")).toHaveAttribute("data-answer-state", "selected");
  await expect(page.getByTestId("option-0")).toHaveAttribute("aria-pressed", "true");

  await page.getByTestId("button-next-question").click();
  await expect(page.getByText(`Question 2 of ${QUIZ_LENGTH}`)).toBeVisible();
});

test("finishing a quiz shows every answer and can be retaken", async ({
  page,
}) => {
  await page.clock.install();
  await signUp(page, uniqueUsername("finisher"), GOOD_PASSWORD);
  await page.goto(LESSON);
  await studyLesson(page);
  await playQuiz(page);

  const results = page.getByTestId("quiz-results");
  await expect(results).toContainText(new RegExp(`\\d+ / ${QUIZ_LENGTH} correct`));
  // Every question is shown with its correct answer and an explanation, so a
  // wrong answer is a teaching moment rather than a dead end.
  await expect(results.getByText("Correct answer:")).toHaveCount(QUIZ_LENGTH);

  await page.getByTestId("button-retry-quiz").click();
  await expect(page.getByTestId("quiz")).toBeVisible();
  await expect(page.getByText(`Question 1 of ${QUIZ_LENGTH}`)).toBeVisible();
});

test("signed out, the quiz asks for an account and sign-in returns to the lesson", async ({
  page,
}) => {
  const username = uniqueUsername("returner");
  await signUp(page, username, GOOD_PASSWORD);
  await page.context().clearCookies();

  await page.goto(LESSON);
  await page.getByTestId("quiz-locked").getByRole("link", { name: "Sign in to start quiz" }).click();
  await expect(page).toHaveURL(`/signin?next=${encodeURIComponent(LESSON)}`);
  await page.getByTestId("input-identity").fill(username);
  await page.getByTestId("input-password").fill(GOOD_PASSWORD);
  await page.getByTestId("button-submit-auth").click();
  await expect(page).toHaveURL(new RegExp(`${LESSON}$`));
});

test("a missed quiz question becomes a review card", async ({ page }) => {
  await page.clock.install();
  await signUp(page, uniqueUsername("review"), GOOD_PASSWORD, "Nadia Karim");
  await page.goto(LESSON);
  await studyLesson(page);
  await playQuiz(page);

  // Whatever the fixed content makes of one option per question, the number of
  // wrong answers is what should turn into cards.
  const wrong = await page
    .getByTestId("quiz-results")
    .getByText("Incorrect or unanswered", { exact: false })
    .count();
  expect(wrong).toBeGreaterThan(0);

  await page.goto("/review");
  const stats = page.getByLabel("Review statistics");
  await expect(stats).toContainText("Tracked cards");
  await expect(stats).toContainText(String(wrong));

  // Freshly missed questions are due at once rather than after box 0's wait, so
  // the corrections are available while the quiz is still fresh.
  const session = page.getByLabel("Review session");
  await expect(session).toContainText(`Card 1 of ${wrong}`);

  await session.getByTestId("option-0").click();
  await expect(session.getByTestId("text-review-feedback")).toContainText(
    /Correct|Not quite/,
  );
  // Options lock once one is chosen, so a learner cannot try again until the
  // card comes back round.
  await expect(session.getByTestId("option-1")).toBeDisabled();

  // Right or wrong, an answered card is pushed into the future, so reloading
  // leaves one fewer card due.
  await page.reload();
  await expect(page.getByLabel("Review session")).toContainText(
    `Card 1 of ${wrong - 1}`,
  );
});

test("a review session shows every card it opened with", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.clock.install();
  await signUp(page, uniqueUsername("skip"), GOOD_PASSWORD);
  await page.goto(LESSON);
  await studyLesson(page);
  await playQuiz(page);
  const due = await page
    .getByTestId("quiz-results")
    .getByText("Incorrect or unanswered", { exact: false })
    .count();
  expect(due).toBeGreaterThan(3);

  await page.goto("/review");
  const session = page.getByLabel("Review session");
  await expect(session).toContainText(`Card 1 of ${due}`);

  /*
   * Saving a review revalidates the page and the server recomputes the due list
   * without the card just answered, so the `cards` prop shrinks by one on every
   * answer. ReviewSession used to index into that moving list and skipped a card
   * each time: seven due cards ran "1 of 7", "2 of 6", "3 of 5", "4 of 4" and
   * then declared the session finished with three still due. It now snapshots
   * the deck at mount, so the count stays put and every card gets shown.
   */
  let shown = 0;
  for (let guard = 0; guard < due + 2; guard += 1) {
    const option = session.getByTestId("option-0");
    if (!(await option.count())) break;
    /*
     * Answering the last card drops the server's due count to zero, and the page
     * then swaps the whole session out for the statistics panel. That swap can
     * land between the count above and the click below, so a vanished card is a
     * finished session rather than a failure. Anything else — a card that is
     * there and will not answer — still fails, because the click is only
     * forgiven once the session itself has gone.
     */
    try {
      await option.click({ timeout: 5_000 });
      await expect(session.getByTestId("text-review-feedback")).toBeVisible({
        timeout: 10_000,
      });
    } catch (error) {
      if (await session.count()) throw error;
      break;
    }
    shown += 1;
    // The revalidation lands a moment after the answer is saved; waiting for it
    // is the whole point here, so this is a settle rather than a poll for a
    // locator that may never appear.
    await page.waitForTimeout(2500);
    const next = session.getByTestId("button-next-review");
    if (!(await next.count())) break;
    // The deck size in the counter must not move as the server's list shrinks.
    await expect(session).toContainText(`of ${due}`);
    await next.click();
    await page.waitForTimeout(2500);
  }

  expect(shown).toBe(due);

  // Answering the last card revalidates the page, the server finds nothing due
  // and swaps the session for the statistics panel, so the client's own
  // "finished" card is not what ends up on screen. What matters is the count:
  // every card that was due has been answered and none were passed over.
  const stats = page.getByLabel("Review statistics");
  await expect(stats).toContainText("Due now");
  await expect(stats.getByText("0").first()).toBeVisible();
  await expect(stats).toContainText(String(due));
  await expect(page.getByLabel("Review session")).toHaveCount(0);

  await page.reload();
  await expect(page.getByLabel("Review session")).toHaveCount(0);
});

test("meeting the study time completes a lesson and earns XP", async ({ page }) => {
  const name = "Completing Learner";
  await page.clock.install();
  await signUp(page, uniqueUsername("complete"), GOOD_PASSWORD, name);
  await page.goto(LESSON);

  const completion = page.getByTestId("lesson-completion-panel");
  // Completion waits for the active-study timer rather than accepting a click.
  await expect(page.getByTestId("button-complete")).toBeDisabled();
  await studyLesson(page);
  await expect(completion).toContainText("1/5 complete");
  await expect(page.getByTestId("button-complete")).toHaveCount(0);

  // The state is persisted, not merely painted in local component state.
  await page.reload();
  await expect(page.getByTestId("lesson-completion-panel")).toContainText(
    "Lesson complete",
  );

  // A finished lesson is worth 10 XP, which is what puts a learner on the board.
  await page.goto("/leaderboard");
  await expect(page.getByRole("table")).toContainText(name);

  // The dashboard is the other place progress has to appear, or a learner has no
  // reason to believe the click did anything.
  await page.goto("/dashboard");
  await expect(page.getByTestId("card-daily-goal")).toBeVisible();
  await expect(page.getByTestId("heatmap")).toBeVisible();
});

test("the first finished lesson earns an achievement", async ({ page }) => {
  await page.clock.install();
  await signUp(page, uniqueUsername("badges"), GOOD_PASSWORD);
  await page.goto(LESSON);
  await studyLesson(page);

  await page.goto("/achievements");
  await expect(
    page.getByRole("heading", { name: "Achievements" }),
  ).toBeVisible();
  // Earned badges are dated, so an undated grid would mean nothing was awarded.
  await expect(page.getByText(/Earned/).first()).toBeVisible();
});

// @python: needs the separate runner origin (pnpm runner:dev), so the CI
// critical run (test:e2e:critical) leaves it out.
test("coding practice runs Python and persists self-reported completion without mastery XP", { tag: "@python" }, async ({
  page,
}) => {
  test.setTimeout(PYTHON_TIMEOUT + 60_000);
  await signUp(page, uniqueUsername("exercise"), GOOD_PASSWORD);
  await page.goto(LESSON);

  const exercise = page.locator("#exercise-first-program");
  await expect(exercise).toContainText("Not passed yet");

  // Hints are handed out one at a time, and the solution only unlocks once they
  // have all been read, so it cannot be used to skip the thinking.
  await expect(page.getByText("Show solution")).toHaveCount(0);
  const hint = page.getByTestId("button-hint");
  await hint.click();
  await expect(exercise).toContainText("Hint 1:");
  await hint.click();
  await hint.click();
  await expect(hint).toBeDisabled();
  await expect(hint).toContainText(/No hints left/i);
  await expect(page.getByText("Show solution")).toBeVisible();

  // Typing into CodeMirror character by character is slow and flaky; its own API
  // is the supported way to replace the document.
  await page.waitForFunction(() =>
    Boolean(document.querySelector("#exercise-first-program .CodeMirror")),
  );
  await page.evaluate(() => {
    const host = document.querySelector(
      "#exercise-first-program .CodeMirror",
    ) as unknown as {
      CodeMirror: { setValue: (value: string) => void };
    };
    host.CodeMirror.setValue('print("red", "green", "blue", sep=" | ")\n');
  });

  await page.getByTestId("button-check").click();
  await expect(exercise).toContainText("Practice complete", {
    timeout: PYTHON_TIMEOUT,
  });

  // Practice completion persists, but browser output never earns assessment XP.
  await expect(exercise).toContainText("does not award assessment XP");
  await page.reload();
  await expect(page.locator("#exercise-first-program")).toContainText("Practice complete");
});

test("a note is saved against the lesson and found again in the notebook", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("notes"), GOOD_PASSWORD);
  await page.goto(LESSON);

  const note = page.getByTestId("input-note");
  await note.fill("sep changes what goes between printed values");
  // The editor debounces, and blur forces the write, so this does not depend on
  // the timer.
  await note.blur();
  await expect(page.getByTestId("text-note-status")).toHaveText("Saved");

  await page.goto("/notes");
  await expect(page.getByText(/sep changes what goes between/i)).toBeVisible();

  await page.getByTestId("input-note-search").fill("nothing like this");
  await expect(page.getByText(/sep changes what goes between/i)).toHaveCount(0);
  await page.getByTestId("input-note-search").fill("sep changes");
  await expect(page.getByText(/sep changes what goes between/i)).toBeVisible();

  // Reopening the lesson has to bring the note back with it.
  await page.goto(LESSON);
  await expect(page.getByTestId("input-note")).toHaveValue(
    "sep changes what goes between printed values",
  );
});

test("a lesson can be bookmarked and unbookmarked", async ({ page }) => {
  await signUp(page, uniqueUsername("saves"), GOOD_PASSWORD);
  await page.goto(LESSON);

  const save = page.getByTestId("button-save");
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");

  await page.goto("/saved");
  await expect(page.getByRole("heading", { name: "Bookmarks", level: 1 })).toBeVisible();
  const savedLesson = page.getByRole("link", { name: /first python program/i });
  await expect(savedLesson.first()).toBeVisible();

  // Toggling it off has to empty the library again, not leave a dead entry.
  await page.goto(LESSON);
  await page.getByTestId("button-save").click();
  await expect(page.getByTestId("button-save")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.goto("/saved");
  await expect(
    page.getByRole("link", { name: /first python program/i }),
  ).toHaveCount(0);
});

test("flashcards flip and move through a chosen deck", async ({ page }) => {
  await page.goto("/flashcards");

  const front = page.getByTestId("text-card-front");
  await expect(front).toBeVisible();
  await expect(page.getByTestId("text-card-back")).toHaveCount(0);
  const firstCard = await front.textContent();

  // Flipping swaps the face out entirely rather than stacking both, so the
  // answer cannot be read off the question side.
  await page.getByTestId("button-flip").click();
  await expect(page.getByTestId("text-card-back")).toBeVisible();
  await expect(front).toHaveCount(0);

  await page.getByTestId("button-next-card").click();
  // Moving on hides the answer again, otherwise the next card arrives spoiled.
  await expect(page.getByTestId("text-card-back")).toHaveCount(0);
  await expect(front).not.toHaveText(firstCard ?? "");

  // Narrowing to one module restarts the deck at its first card. The deck
  // picker is a themed Radix listbox, not a native <select>, so open it and
  // choose the first module (index 1; index 0 is "All modules").
  await page.getByTestId("select-deck").click();
  await page.getByRole("option").nth(1).click();
  await expect(page.getByText(/^1\/\d+$/)).toBeVisible();
  await expect(page.getByTestId("text-card-back")).toHaveCount(0);
});

test("the reference can be browsed from group to entry", async ({ page }) => {
  await page.goto("/reference");
  await expect(
    page.getByRole("heading", { name: "Browse by group" }),
  ).toBeVisible();

  await page.getByRole("link", { name: /Built-in Functions/i }).first().click();
  await expect(page).toHaveURL(/\/reference\/builtin$/);

  const entry = page.getByRole("link", { name: /abs\(\)/ }).first();
  await entry.click();
  await expect(page).toHaveURL(/\/reference\/builtin\/builtin-abs$/);
  // An entry is only useful with its signature and an explanation, not just a
  // name.
  await expect(page.getByText("abs(num)", { exact: true })).toBeVisible();
});

test("a module cheat sheet lists its sections", async ({ page }) => {
  await page.goto("/cheatsheets");
  await expect(
    page.getByRole("heading", { name: "Python Cheat Sheets", level: 1 }),
  ).toBeVisible();

  await page.goto("/cheatsheet/basics");
  await expect(
    page.getByRole("heading", { name: /Python Basics/i }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Printing" })).toBeVisible();
  await expect(page.getByText('print("Hello, World!")')).toBeVisible();
});

test("the theme toggle survives a reload", async ({ page }) => {
  // Dark is the default until a visitor chooses otherwise.
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveClass(/dark/);

  await page.getByTestId("button-theme").click();
  await expect(html).not.toHaveClass(/dark/);

  // The choice is a cookie, not localStorage, so the server can render the right
  // class in the first byte and there is no flash of the wrong theme.
  const cookies = await page.context().cookies();
  expect(
    cookies.find((cookie) => cookie.name === "MahadiLabs_theme")?.value,
  ).toBe("light");
  await page.reload();
  await expect(html).not.toHaveClass(/dark/);

  await page.getByTestId("button-theme").click();
  await expect(html).toHaveClass(/dark/);
});
