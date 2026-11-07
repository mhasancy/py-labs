import { expect, test, type Page } from "@playwright/test";
import type { ChoiceQuestion } from "../../src/content";
import { FULL_LESSONS as LESSONS } from "../helpers/lessons";
import { GOOD_PASSWORD, signUp, studyLesson, uniqueUsername } from "./helpers";

const lesson = LESSONS.find(item => item.id === "syntax-comments")!;
const quizPath = `/quiz/${lesson.id}`;

/**
 * Quiz XP policy from migration 0024: only the first completed attempt earns
 * XP, +2 per correct answer and -2 per wrong one (floored at zero), plus 10 for
 * a perfect score. Every later attempt earns nothing.
 */
function firstAttemptXp(correct: number, total: number): number {
  return Math.max(4 * correct - 2 * total, 0) + (correct === total ? 10 : 0);
}

async function finishWithCorrectCount(page: Page, correctCount: number) {
  for (const [index, question] of (lesson.quiz as ChoiceQuestion[]).entries()) {
    const chosen = index < correctCount ? question.answer : (question.answer + 1) % question.options.length;
    await page.getByTestId(`option-${chosen}`).click();
    if (index < lesson.quiz.length - 1) await page.getByTestId("button-next-question").click();
    else await page.getByTestId("button-finish-quiz").click();
  }
  await expect(page.getByTestId("quiz-results")).toBeVisible();
}

test("selected quiz colors persist through navigation and review shows authoritative incremental XP", async ({ page }) => {
  await page.clock.install();
  await signUp(page, uniqueUsername("quizcolour"), GOOD_PASSWORD);
  // A lesson quiz unlocks once the learner marks the lesson complete.
  await page.goto(`/lesson/${lesson.id}`);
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

  const total = lesson.quiz.length;
  const firstCorrect = total - 2;
  await finishWithCorrectCount(page, firstCorrect);
  const result = page.getByTestId("quiz-results");
  await expect(result.getByTestId("quiz-xp")).toContainText(`+${firstAttemptXp(firstCorrect, total)} XP earned`);
  await expect(result.locator('li[data-answer-state="correct"]')).toHaveCount(firstCorrect);
  await expect(result.locator('li[data-answer-state="incorrect"]')).toHaveCount(total - firstCorrect);
  await expect(result.getByText("You chose:", { exact: true })).toHaveCount(lesson.quiz.length);
  const greenBackground = await result.locator('li[data-answer-state="correct"]').first().evaluate(element => getComputedStyle(element).backgroundColor);
  const redBackground = await result.locator('li[data-answer-state="incorrect"]').first().evaluate(element => getComputedStyle(element).backgroundColor);
  expect(greenBackground).not.toBe(redBackground);
  await expect(page.getByTestId("button-retry-quiz").locator("svg.lucide-rotate-ccw")).toBeVisible();

  // Retakes are practice: even a perfect one earns nothing more.
  await page.getByTestId("button-retry-quiz").click();
  await finishWithCorrectCount(page, total);
  await expect(result.getByTestId("quiz-xp")).toContainText("+0 XP earned");
});

test("a guest is asked to sign in before a lesson quiz and sees no questions", async ({ page }) => {
  await page.goto(quizPath);
  const locked = page.getByTestId("quiz-locked");
  await expect(locked).toBeVisible();
  await expect(locked.getByRole("link", { name: "Sign in to start quiz" })).toHaveAttribute("href", /^\/signin\?next=/);
  // Questions and the answer key are only issued to a signed-in attempt.
  await expect(page.getByTestId("button-start-quiz")).toHaveCount(0);
  await expect(page.locator('[data-testid^="option-"]')).toHaveCount(0);
});
