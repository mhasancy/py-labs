/**
 * Server-renders the one lesson renderer for every lesson (page-smoke only
 * inspects the page's element tree). Proves each lesson renders, shows exactly
 * the sections its content has, and that no hint, solution, expected output or
 * answer key reaches the HTML before a signed-in reveal.
 */
import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));
// The reveal server action is only called on click; rendering must never call it.
const reveal = vi.hoisted(() => vi.fn());
vi.mock("@/app/actions/lesson-reveal", () => ({ revealLessonSecret: reveal }));

const { LESSONS, MODULES, loadLesson, moduleForLesson } = await import("@/content");
const { lessonSummary } = await import("@/lib/assessment-contract");
const { LessonBody, lessonSections } = await import("@/components/lesson/lesson-body");
const { splitLesson } = await import("../script/lesson-public.mjs");

const SECTION_IDS = [
  "foundations", "syntax-reference", "examples", "pitfalls", "real-world", "case-study",
  "guided-exercises", "practice-tasks", "quiz-booster", "key-takeaways", "faq", "deep-dive",
];

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#x27;": "'", "&#39;": "'" };
const squash = (text: string) => text.replace(/\s+/g, " ").trim();
const decode = (text: string) => text.replace(/&(?:amp|lt|gt|quot|#x27|#39);/g, (entity) => ENTITIES[entity]);
/**
 * Visible text of rendered HTML, entities decoded and whitespace collapsed.
 * Tags are dropped both with and without a separator, because highlighting
 * splits one code token across spans while block elements separate words.
 */
const visibleText = (html: string) => `${squash(decode(html.replace(/<[^>]*>/g, " ")))}\n${squash(decode(html.replace(/<[^>]*>/g, "")))}`;

/** Every string in the public lesson copies; a secret that public text repeats (a starter-code comment) is not a leak. */
const publicStrings: string[] = [];
const collect = (value: unknown): void => {
  if (typeof value === "string") publicStrings.push(squash(value));
  else if (Array.isArray(value)) value.forEach(collect);
  else if (value && typeof value === "object") Object.values(value).forEach(collect);
};
for (const name of readdirSync("src/content/lessons-public")) collect(JSON.parse(readFileSync(`src/content/lessons-public/${name}`, "utf8")));
const publicText = publicStrings.join("\n");

async function renderLesson(id: string, signedIn = false) {
  const lesson = await loadLesson(id);
  const courseModule = moduleForLesson(id);
  if (!lesson?.enriched || !courseModule) throw new Error(`no content for ${id}`);
  const summary = lessonSummary(lesson, {
    moduleNumber: MODULES.findIndex((m) => m.id === courseModule.id) + 1,
    lessonNumber: courseModule.lessons.findIndex((l) => l.id === id) + 1,
  });
  return { enriched: lesson.enriched, html: renderToStaticMarkup(<LessonBody lesson={summary} enriched={lesson.enriched} signedIn={signedIn} />) };
}

describe("lesson renderer", { timeout: 120_000 }, () => {
  it("renders every lesson with exactly the sections its content has", async () => {
    for (const { id } of LESSONS) {
      const { enriched, html } = await renderLesson(id);
      const expected = lessonSections(enriched).map((section) => section.id);
      expect(expected[0], id).toBe("foundations");
      for (const section of SECTION_IDS) {
        expect(html.includes(`<section id="${section}"`), `${id} ${section}`).toBe(expected.includes(section));
      }
      // Each section is a region named by its own heading.
      for (const section of expected) expect(html, `${id} ${section}`).toContain(`aria-labelledby="${section}-title"`);
    }
    expect(reveal).not.toHaveBeenCalled();
  });

  it("detects a solution rendered into an editor (control for the leak check below)", async () => {
    const { CodeCard } = await import("@/components/code");
    const solution = 'def process_numbers(numbers):\n    return [n * n for n in numbers if n > 0 and n % 2 == 0]\nprint("done")';
    expect(visibleText(renderToStaticMarkup(<CodeCard code={solution} caption="leak.py" />)).includes(squash(solution))).toBe(true);
  });

  it("puts no authored hint, solution, expected output or answer explanation in the HTML", async () => {
    for (const { id } of LESSONS) {
      const { html } = await renderLesson(id, true);
      const text = visibleText(html);
      const secrets = splitLesson(JSON.parse(readFileSync(`content/lessons/${id}.json`, "utf8"))).secrets as Record<string, unknown>;
      for (const [path, value] of Object.entries(secrets)) {
        for (const item of [value].flat()) {
          if (typeof item !== "string") continue;
          const secret = squash(item);
          if (secret.length < 12 || publicText.includes(secret)) continue;
          expect(text.includes(secret), `${id} ${path}`).toBe(false);
        }
      }
    }
  });

  it("starts every reveal closed and every self-check question unanswered", async () => {
    let labs = 0;
    let questions = 0;
    for (const { id } of LESSONS) {
      const { enriched, html } = await renderLesson(id, true);
      const guided = enriched.guided_exercises ?? [];
      labs += guided.length;
      expect(html, id).not.toContain('aria-expanded="true"');
      expect((html.match(/>Show a solution</g) ?? []).length, id).toBe(guided.filter((lab) => lab.solutionPath).length);
      const booster = enriched.additional_quiz_questions ?? [];
      questions += booster.length;
      expect(new Set(booster.map((question) => question.id)).size, `${id} question ids`).toBe(booster.length);
      expect((html.match(/aria-pressed="false"/g) ?? []).length, id).toBe(booster.reduce((sum, question) => sum + question.options.length, 0));
      if (booster.length) expect(html, id).toContain(`0 of ${booster.length} answered`);
    }
    // The 2.0 lessons author neither section (practice lives in the Lab and
    // the scored quiz), so the checks above hold for zero instances today.
    expect(labs).toBe(0);
    expect(questions).toBe(0);
  });
});
