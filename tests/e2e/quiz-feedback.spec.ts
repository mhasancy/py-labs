import { expect, test, type Page } from "@playwright/test";
import { FULL_LESSONS as LESSONS } from "../helpers/lessons";
import { GOOD_PASSWORD, answerQuestion, pagesOf, signUp, studyLesson, uniqueUsername } from "./helpers";

// Its bank ends with an order-lines and a match-output question, which a wrong answer leaves unanswered.
const lesson = LESSONS.find(item => item.id === "variables-constants")!;
const quizPath = pagesOf(lesson.id).quiz;

/**
 * Quiz XP policy from XP_SEASONS_PLAN.md X2 (src/lib/xp/rules.ts): 2 XP per
 * correct answer of the learner's best score, plus 6 once for a perfect score.
 * A retake pays only the improvement; wrong answers cost nothing.
 */
const bestScoreXp = (correct: number) => 2 * correct;

/** An attempt draws 12 of the lesson's bank (plan V13); the first `correctCount` shown are answered right. */
const ATTEMPT = Math.min(lesson.quiz.length, 12);

async function finishWithCorrectCount(page: Page, correctCount: number) {
  for (let index = 0; index < ATTEMPT; index += 1) {
    const id = await page.getByTestId("quiz").getAttribute("data-question-id");
    const item = lesson.quiz.find((question) => question.id === id)!;
    await answerQuestion(page, item, index < correctCount);
    if (index < ATTEMPT - 1) await page.getByTestId("button-next-question").click();
    else await page.getByTestId("button-finish-quiz").click();
  }
  await expect(page.getByTestId("quiz-results")).toBeVisible();
}

test("selected quiz colors persist through navigation and review shows authoritative incremental XP", async ({ page }) => {
  await page.clock.install();
  await signUp(page, uniqueUsername("quizcolour"), GOOD_PASSWORD);
  // A lesson quiz unlocks once the learner marks the lesson complete.
  await page.goto(pagesOf(lesson.id).read);
  await studyLesson(page);
  await page.goto(quizPath);
  await page.getByTestId("button-start-quiz").click();
  const first = page.getByTestId("option-0");
  const unselectedBackground = await first.evaluate(element => getComputedStyle(element).backgroundColor);
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(first).toHaveAttribute("data-answer-state", "selected");
  expect(await first.evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe(unselectedBackground);
  await page.getByTestId("option-1").click();
  await expect(first).toHaveAttribute("aria-pressed", "false");
  await page.getByTestId("button-next-question").click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByTestId("option-1")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("quiz").getByText("Correct answer:")).toHaveCount(0);

  const total = ATTEMPT;
  const firstCorrect = total - 2;
  await finishWithCorrectCount(page, firstCorrect);
  const result = page.getByTestId("quiz-results");
  await expect(result.getByTestId("quiz-xp")).toContainText(`+${bestScoreXp(firstCorrect)} XP earned`);
  await expect(result.locator('li[data-answer-state="correct"]')).toHaveCount(firstCorrect);
  await expect(result.locator('li[data-answer-state="incorrect"]')).toHaveCount(total - firstCorrect);
  // Every right answer shows what was answered; a wrong one may too.
  expect(await result.getByText("You answered:", { exact: true }).count()).toBeGreaterThanOrEqual(firstCorrect);
  const greenBackground = await result.locator('li[data-answer-state="correct"]').first().evaluate(element => getComputedStyle(element).backgroundColor);
  const redBackground = await result.locator('li[data-answer-state="incorrect"]').first().evaluate(element => getComputedStyle(element).backgroundColor);
  expect(greenBackground).not.toBe(redBackground);
  await expect(page.getByTestId("button-retry-quiz").locator("svg.lucide-rotate-ccw")).toBeVisible();

  // A perfect retake pays the improvement plus the perfect bonus, once.
  await page.getByTestId("button-retry-quiz").click();
  await finishWithCorrectCount(page, total);
  await expect(result.getByTestId("quiz-xp")).toContainText(`+${bestScoreXp(total - firstCorrect) + 6} XP earned`);
  await page.getByTestId("button-retry-quiz").click();
  await finishWithCorrectCount(page, total);
  await expect(result.getByTestId("quiz-xp")).toContainText("+0 XP earned");
});

test("a guest is asked to sign in before a lesson quiz and sees only the question prompts", async ({ page }) => {
  await page.goto(quizPath);
  const locked = page.getByTestId("quiz-signin");
  await expect(locked).toBeVisible();
  await expect(locked.getByRole("link", { name: "Sign in to start quiz" })).toHaveAttribute("href", /^\/signin\?next=/);
  // The prompts are public so the page says what it asks (and can be found in search);
  // an attempt, its options and the answer key are only issued once signed in.
  await expect(page.getByTestId("quiz-preview").getByRole("listitem")).toHaveCount(lesson.quiz.length);
  await expect(page.getByTestId("button-start-quiz")).toHaveCount(0);
  await expect(page.locator('[data-testid^="option-"]')).toHaveCount(0);
});

test("missed quiz questions show as a header review count that opens /review (WI-16)", async ({ page }) => {
  await signUp(page, uniqueUsername("reviewdue"), GOOD_PASSWORD);
  await page.goto(pagesOf(lesson.id).read);
  // A new learner has nothing due, so the header shows no review link.
  await expect(page.getByTestId("link-review-due")).toHaveCount(0);
  await page.goto(quizPath);
  await page.getByTestId("button-start-quiz").click();
  await finishWithCorrectCount(page, ATTEMPT - 2);
  await expect(page.getByTestId("review-due-count")).toHaveText("2");
  await expect(page.getByTestId("button-practise-review")).toHaveAttribute("href", "/review");
  await page.reload();
  await expect(page.getByTestId("review-due-count")).toHaveText("2");
  await page.getByTestId("link-review-due").click();
  await expect(page).toHaveURL(/\/review$/);
  await expect(page.getByTestId("review-due-panel")).toContainText("2");
});
