import { expect, test, type Page } from "@playwright/test";
import { LESSONS } from "../../src/content";
import { GOOD_PASSWORD, signUp, uniqueUsername } from "./helpers";

const lesson = LESSONS.find(item => item.id === "first-program")!;
const quizPath = `/quiz/${lesson.id}`;

async function finishWithCorrectCount(page: Page, correctCount: number) {
  for (const [index, question] of lesson.quiz.entries()) {
    const chosen = index < correctCount ? question.answer : (question.answer + 1) % question.options.length;
    await page.getByTestId(`option-${chosen}`).click();
    if (index < lesson.quiz.length - 1) await page.getByTestId("button-next-question").click();
    else await page.getByTestId("button-finish-quiz").click();
  }
  await expect(page.getByTestId("quiz-results")).toBeVisible();
}

test("selected quiz colors persist through navigation and review shows authoritative incremental XP", async ({ page }) => {
  await signUp(page, uniqueUsername("quizcolour"), GOOD_PASSWORD);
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

  await finishWithCorrectCount(page, 2);
  const result = page.getByTestId("quiz-results");
  await expect(result.getByTestId("quiz-xp")).toContainText("+10 XP earned");
  await expect(result.locator('li[data-answer-state="correct"]')).toHaveCount(2);
  await expect(result.locator('li[data-answer-state="incorrect"]')).toHaveCount(lesson.quiz.length - 2);
  await expect(result.getByText("You chose:", { exact: true })).toHaveCount(lesson.quiz.length);
  const greenBackground = await result.locator('li[data-answer-state="correct"]').first().evaluate(element => getComputedStyle(element).backgroundColor);
  const redBackground = await result.locator('li[data-answer-state="incorrect"]').first().evaluate(element => getComputedStyle(element).backgroundColor);
  expect(greenBackground).not.toBe(redBackground);
  await expect(page.getByTestId("button-retry-quiz").locator("svg.lucide-rotate-ccw")).toBeVisible();

  await page.getByTestId("button-retry-quiz").click();
  await finishWithCorrectCount(page, 2);
  await expect(result.getByTestId("quiz-xp")).toContainText("+0 XP earned");
  await page.getByTestId("button-retry-quiz").click();
  await finishWithCorrectCount(page, 3);
  await expect(result.getByTestId("quiz-xp")).toContainText("+5 XP earned");
});

test("guest lesson practice retains immediate green/red feedback and awards no XP", async ({ page }) => {
  await page.goto(quizPath);
  await page.getByTestId("button-start-quiz").click();
  const first = lesson.quiz[0];
  const wrong = (first.answer + 1) % first.options.length;
  await page.getByTestId(`option-${wrong}`).click();
  await expect(page.getByTestId(`option-${wrong}`)).toHaveAttribute("data-answer-state", "incorrect");
  await expect(page.getByTestId(`option-${first.answer}`)).toHaveAttribute("data-answer-state", "correct");
  await expect(page.getByTestId(`option-${wrong}`)).toBeDisabled();
  await page.getByTestId("button-next-question").click();
  for (let index = 1; index < lesson.quiz.length; index += 1) {
    await page.getByTestId(`option-${lesson.quiz[index].answer}`).click();
    if (index < lesson.quiz.length - 1) await page.getByTestId("button-next-question").click();
    else await page.getByTestId("button-finish-quiz").click();
  }
  await expect(page.getByTestId("quiz-xp")).toContainText("+0 XP earned");
  await expect(page.getByTestId("quiz-xp")).toContainText("Guest practice awards no XP");
});
