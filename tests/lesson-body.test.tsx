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

const { LESSONS, getCourse, loadLesson, moduleForLesson } = await import("@/content");
const { lessonPosition } = await import("@/lib/routes");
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

/** aria-pressed="false" buttons an activity renders before any click (the first anatomy part starts selected). */
function activityToggles(enriched: import("@/content").EnrichedContent): number {
  return (enriched.activities ?? []).reduce((sum, activity) => {
    switch (activity.type) {
      case "anatomy":
        return sum + activity.parts.filter((part) => part.label).length - 1;
      // Playground, robot, turtle and compare step with Back/Next (no toggles).
      case "guess":
        return sum + activity.questions.reduce((count, question) => count + question.options.length, 0);
      case "myths":
        return sum + activity.myths.length;
      default:
        return sum;
    }
  }, 0);
}

async function renderLesson(id: string, signedIn = false) {
  const lesson = await loadLesson(id);
  const courseModule = moduleForLesson(id);
  if (!lesson?.enriched || !courseModule) throw new Error(`no content for ${id}`);
  const course = getCourse(courseModule.course);
  if (!course) throw new Error(`no course for ${id}`);
  const summary = lessonSummary(lesson, lessonPosition(course, courseModule, id));
  return { enriched: lesson.enriched, html: renderToStaticMarkup(<LessonBody lesson={summary} enriched={lesson.enriched} signedIn={signedIn} />) };
}

describe("lesson renderer", { timeout: 120_000 }, () => {
  it("renders every lesson with exactly the sections its content has", async () => {
    for (const { id } of LESSONS) {
      const { enriched, html } = await renderLesson(id);
      const expected = lessonSections(enriched).map((section) => section.id);
      // Hands-on activities lead; the concept comes first among the reading sections.
      expect(expected[enriched.activities?.length ?? 0], id).toBe("foundations");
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
      // Unpressed toggles: every booster option, every takeaway tick and the
      // activity toggles that start unselected.
      const toggles =
        booster.reduce((sum, question) => sum + question.options.length, 0) + enriched.key_takeaways.length + activityToggles(enriched);
      expect((html.match(/aria-pressed="false"/g) ?? []).length, id).toBe(toggles);
      if (booster.length) expect(html, id).toContain(`0 of ${booster.length} answered`);
      // Pitfall fixes, FAQ answers and example explanations all start closed.
      expect(html, id).not.toMatch(/<details[^>]*\sopen/);
    }
    // The 2.0 lessons author neither section (practice lives in the Lab and
    // the scored quiz), so the checks above hold for zero instances today.
    expect(labs).toBe(0);
    expect(questions).toBe(0);
  });

  it("shows the syntax reference as static code with no editor and no Run button", async () => {
    let checked = 0;
    for (const { id } of LESSONS) {
      const { enriched, html } = await renderLesson(id);
      if (!enriched.syntax_reference?.trim()) continue;
      checked += 1;
      const start = html.indexOf('<section id="syntax-reference"');
      expect(start, `${id} syntax section`).toBeGreaterThan(-1);
      const section = html.slice(start, html.indexOf("</section>", start));
      expect(section, id).not.toContain("data-python-editor");
      expect(section, id).not.toContain('data-testid="button-run"');
      expect(section, id).toContain("cm-s-PyLabs");
      // Wide patterns scroll sideways on a phone, so the block is a focusable region.
      expect(section, id).toMatch(/<pre[^>]*tabindex="0"[^>]*role="region"[^>]*aria-label="Syntax pattern"/);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("makes concept code runnable and asks for a prediction on every worked example", async () => {
    const { conceptSegments } = await import("@/components/lesson/reading");
    for (const { id } of LESSONS) {
      const { enriched, html } = await renderLesson(id);
      const codeBlocks = conceptSegments(enriched.concept_html).filter((segment) => segment.kind === "code").length;
      expect((html.match(/>Try it \d+: edit me, then Run</g) ?? []).length, `${id} concept cards`).toBe(codeBlocks);
      const predicted = enriched.worked_examples.filter((example) => example.output?.trim()).length;
      expect((html.match(/data-testid="button-check-prediction"/g) ?? []).length, `${id} predictions`).toBe(predicted);
      const buggy = enriched.common_pitfalls.filter((pitfall) => pitfall.buggy_code?.trim()).length;
      expect((html.match(/>Buggy code: run it</g) ?? []).length, `${id} pitfalls`).toBe(buggy);
    }
  });

  it("offers Step through only on worked examples that opt in (WI-20)", async () => {
    let offered = 0;
    for (const { id } of LESSONS) {
      const { enriched, html } = await renderLesson(id);
      const flagged = enriched.worked_examples.filter((example) => example.stepThrough).length;
      const buttons = (html.match(/data-testid="button-lesson-step-through"/g) ?? []).length;
      expect(buttons, `${id} step through`).toBe(flagged);
      offered += buttons;
    }
    // The owner picked the loop and function lessons of Foundations: one example each.
    expect(offered).toBe(5);
  });
});

describe("lesson activities", () => {
  it("renders the pilot activities on Introduction to Python, folds the notes and keeps the jump bar short", async () => {
    const { enriched, html } = await renderLesson("what-is-python");
    const activities = enriched.activities ?? [];
    expect(activities.map((activity) => activity.type).sort()).toEqual(
      ["anatomy", "cards", "compare", "guess", "myths", "playground", "robot", "tour", "turtle"].sort(),
    );
    for (const activity of activities) expect(html).toContain(`<section id="${activity.id}"`);
    expect(html).toContain('data-testid="button-robot-run"');
    expect(html).toContain('data-testid="concept-notes"');
    const { lessonNav } = await import("@/components/lesson/lesson-body");
    expect(lessonNav(enriched).map((section) => section.id)).toEqual([...activities.map((activity) => activity.id), "foundations", "key-takeaways"]);
  });

  it("renders each diagram with its picture, steps and text view, and lists it in the jump bar", async () => {
    const { lessonNav } = await import("@/components/lesson/lesson-body");
    const withDiagram: { id: string }[] = [];
    for (const lesson of LESSONS) if ((await loadLesson(lesson.id))?.enriched?.activities?.some((activity) => activity.type === "diagram")) withDiagram.push(lesson);
    expect(withDiagram.length).toBeGreaterThanOrEqual(12);
    for (const { id } of withDiagram) {
      const { enriched, html } = await renderLesson(id);
      const diagrams = (enriched.activities ?? []).filter((activity) => activity.type === "diagram");
      for (const diagram of diagrams) {
        expect(html, id).toContain(`data-testid="diagram-${diagram.id}"`);
        expect(lessonNav(enriched).map((section) => section.id), id).toContain(diagram.id);
      }
      expect((html.match(/role="img"/g) ?? []).length, id).toBeGreaterThanOrEqual(diagrams.length);
      expect(html, id).toContain("Read as text");
    }
  });

  it("leaves deep-dive parts out when an activity lesson already says them elsewhere", async () => {
    const { deepDiveParts } = await import("@/components/lesson/lesson-body");
    const part = (id: string) => ({ id, title: id, html: "<p>x</p>" });
    const deep_dive = ["why-this-matters", "learning-objectives", "summary-next-steps", "cheat-sheet-reference", "edge-cases"].map(part);
    const ids = (enriched: object) => deepDiveParts(enriched as import("@/content").EnrichedContent).map((entry) => entry.id);
    expect(ids({ deep_dive })).toEqual(deep_dive.map((entry) => entry.id));
    expect(ids({ deep_dive, syntax_reference: "print()" })).not.toContain("cheat-sheet-reference");
    const activities = [{ type: "myths", id: "m", nav: "M", title: "M", myths: [] }];
    expect(ids({ deep_dive, syntax_reference: "print()", activities })).toEqual(["edge-cases"]);
  });

  it("ends with four next-step boxes, the cheat sheet last, and lists each reference once", async () => {
    const { LessonOutro } = await import("@/components/lesson-outro");
    const outro = (cheatRows: { code: string; note: string }[], hasCheatSheet: boolean) =>
      renderToStaticMarkup(
        <LessonOutro
          quizHref="/quizzes/python-foundations/basics/introduction-to-python"
          labHref="/labs/python-foundations/basics/introduction-to-python"
          cheatSheetHref={hasCheatSheet ? "/cheatsheets/python-foundations/basics" : undefined}
          quizCount={12}
          labTasks={7}
          cheatRows={cheatRows}
          extras={{ docs: [{ label: "print()", url: "https://docs.python.org/3/library/functions.html#print" }, { label: "The Python Tutorial", url: "https://docs.python.org/3/tutorial/" }] }}
          references={[{ label: "print()", url: "/reference/builtins/builtin-print" }]}
        />,
      );
    const withRows = outro([{ code: 'print("hi")', note: "show text" }], true);
    // Three next-step boxes; the cheat sheet is a bar under them, not a fourth box.
    expect(withRows).toContain("lg:grid-cols-3");
    expect(withRows).not.toContain("xl:grid-cols-4");
    expect(withRows).toContain('data-testid="button-lesson-cheat-sheet"');
    expect(withRows.indexOf("Spaced review")).toBeLessThan(withRows.indexOf("This lesson at a glance"));
    expect(withRows.match(/>print\(\)</g)).toHaveLength(1);
    expect(withRows).toContain("The Python Tutorial");
    expect(outro([], true)).toContain('href="/cheatsheets/python-foundations/basics"');
    const none = outro([], false);
    expect(none).toContain("lg:grid-cols-3");
    expect(none).not.toContain("Cheat sheet");
  });

  it("sends learners to PyLabs pages, never to a web search, with at most one python.org link", async () => {
    const { LessonOutro } = await import("@/components/lesson-outro");
    const html = renderToStaticMarkup(
      <LessonOutro
        quizHref="/quizzes/python-foundations/basics/introduction-to-python"
        labHref="/labs/python-foundations/basics/introduction-to-python"
        quizCount={12}
        labTasks={7}
        extras={{
          explore: [{ query: "python print tutorial", desc: "More on print" }],
          docs: [{ label: "The Python Tutorial", url: "https://docs.python.org/3/tutorial/" }, { label: "Built-in Functions", url: "https://docs.python.org/3/library/functions.html" }],
        }}
        references={[]}
      />,
    );
    expect(html).not.toMatch(/google\./i);
    expect(html).not.toContain("python print tutorial");
    for (const href of ["/reference", "/projects", "/playground", "/cheatsheets"]) expect(html).toContain(`href="${href}"`);
    expect(html.match(/https:\/\/docs\.python\.org/g)).toHaveLength(1);
    expect(html).toContain("The Python Tutorial");
  });

  it("checks the optional lead line of a cards block's second row", async () => {
    const { checkedActivities } = await import("../script/content/activities.mjs");
    const cards = (intro: unknown) => [
      { id: "c", nav: "C", title: "C", type: "cards", cards: [{ title: "t", body: "b" }], more: { title: "More", intro, cards: [{ title: "t2", body: "b2", tag: "pandas" }] } },
    ];
    expect(checkedActivities(cards("A lead line."), "x")).toBeTruthy();
    expect(() => checkedActivities(cards(" "), "x")).toThrow(/more intro/);
  });

  it("rejects bad activity shapes and guess cards that repeat a scored question", async () => {
    const { checkedActivities } = await import("../script/content/activities.mjs");
    const base = { id: "a", nav: "A", title: "A" };
    expect(checkedActivities(undefined, "x")).toBeNull();
    expect(() => checkedActivities([{ ...base, type: "nope" }], "x")).toThrow(/type must be/);
    expect(() => checkedActivities([{ ...base, type: "anatomy", code: "print()", parts: [{ text: "print", label: "c", note: "n" }] }], "x")).toThrow(/do not join/);
    expect(() => checkedActivities([{ ...base, type: "robot", levels: [{ title: "t", hint: "h", goal: [0, 0] }] }], "x")).toThrow(/other than the start/);
    expect(() => checkedActivities([{ ...base, type: "tour", code: "a = 1", steps: [{ line: 2, note: "n" }] }], "x")).toThrow(/names line 2/);
    expect(() => checkedActivities([{ ...base, type: "cards", cards: [{ title: "t", body: "b", icon: "sparkles" }] }], "x")).toThrow(/icon/);
    expect(() => checkedActivities([base, base].map((entry) => ({ ...entry, type: "myths", myths: [{ myth: "m", truth: "t" }] })), "x")).toThrow(/repeats id/);
    const guess = { ...base, type: "guess", questions: [{ q: "What prints?", code: "print(2 + 3)", options: ["5", "6"], answer: 0, explain: "e" }] };
    expect(() => checkedActivities([guess], "x", new Set(["what does this print? print(2 + 3)"]))).toThrow(/reuses a scored quiz question/);
    expect(checkedActivities([guess], "x", new Set(["something else"]))).toBeTruthy();
  });

  it("simulates the turtle and writes matching code", async () => {
    const { turtlePath, turtleCode } = await import("@/components/lesson/activities/turtle-draw");
    const square = turtlePath({ move: "forward", repeat: 4, size: 10, turn: 90 });
    expect(square).toHaveLength(5);
    expect(square[4][0]).toBeCloseTo(0);
    expect(square[4][1]).toBeCloseTo(0);
    expect(turtleCode({ move: "forward", repeat: 6, size: 50, turn: 60 })).toContain("for i in range(6):\n    t.forward(50)\n    t.right(60)");
  });

  it("moves the robot and stops it at walls and edges", async () => {
    const { moveRobot } = await import("@/components/lesson/activities/robot-game");
    const start = { x: 0, y: 0, d: 0 };
    expect(moveRobot(start, "forward", 5, [])).toEqual({ x: 1, y: 0, d: 0 });
    expect(moveRobot(start, "forward", 5, [[1, 0]])).toBe("wall");
    expect(moveRobot(start, "left", 5, [])).toEqual({ x: 0, y: 0, d: 3 });
    expect(moveRobot({ x: 0, y: 0, d: 3 }, "forward", 5, [])).toBe("wall");
  });

  it("finds the fewest robot moves for every pilot level and rates them with stars", async () => {
    const { fewestMoves, robotStars } = await import("@/components/lesson/activities/robot-game");
    expect(fewestMoves(5, [4, 0], [])).toBe(4);
    expect(fewestMoves(5, [4, 4], [])).toBe(9);
    expect(fewestMoves(3, [2, 0], [[1, 0], [1, 1], [1, 2]])).toBeNull();
    const { enriched } = await renderLesson("what-is-python");
    for (const activity of enriched.activities ?? []) {
      if (activity.type !== "robot") continue;
      for (const level of activity.levels) {
        const best = fewestMoves(activity.size ?? 5, level.goal, level.walls ?? []);
        // Every authored level can be solved within its step limit.
        expect(best, level.title).not.toBeNull();
        expect(best!, level.title).toBeLessThanOrEqual(activity.maxSteps ?? 12);
      }
    }
    expect([robotStars(4, 4), robotStars(6, 4), robotStars(9, 4)]).toEqual([3, 2, 1]);
  });
});

describe("prediction checks", () => {
  it("compares line by line, ignoring trailing spaces and blank lines", async () => {
    const { comparePrediction } = await import("@/components/lesson/interactive");
    expect(comparePrediction("12\n3 * 4  \n9\n\n", "12\n3 * 4\n9")).toEqual([
      { expected: "12", guess: "12", ok: true },
      { expected: "3 * 4", guess: "3 * 4", ok: true },
      { expected: "9", guess: "9", ok: true },
    ]);
    expect(comparePrediction("12", "12\n9").map((line) => line.ok)).toEqual([true, false]);
    expect(comparePrediction(" 12", "12")[0].ok).toBe(false);
  });

  it("splits concept HTML around Python blocks and decodes their entities", async () => {
    const { conceptSegments } = await import("@/components/lesson/reading");
    const html = '<p>Intro</p>\n<pre tabindex="0"><code class="language-python">print(&quot;a &lt; b&quot;)\n</code></pre>\n<p>After</p><pre><code class="language-text">x</code></pre>';
    expect(conceptSegments(html)).toEqual([
      { kind: "html", html: "<p>Intro</p>" },
      { kind: "code", code: 'print("a < b")' },
      { kind: "html", html: '<p>After</p><pre><code class="language-text">x</code></pre>' },
    ]);
  });
});

describe("activity wording", { timeout: 120_000 }, () => {
  const text = (html: string) => html.replace(/<[^>]+>/g, "");

  it("keeps a space between the Python label and its line count", async () => {
    const { html } = await renderLesson("variables-constants");
    expect(text(html)).toContain("Python 2 lines");
    expect(text(html)).not.toContain("Python2 lines");
  });

  it("explains the turtle window without naming another site", async () => {
    const { html } = await renderLesson("what-is-python");
    expect(text(html)).toContain("On your own computer, Python opens the turtle in its own window");
    expect(text(html)).not.toContain("Real Python");
  });
});
