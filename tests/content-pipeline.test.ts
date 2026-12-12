import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { buildContent, OUTPUT_DIRS } from "../script/content/build.mjs";

const generatedDir = "src/content";

/**
 * The committed files are the production build. A staging deploy sets
 * BANGLA_DRAFTS=true so its build shows the Bangla drafts; that must not make
 * the deploy's own test gate compare a drafts build against the committed one.
 */
function productionBuild() {
  const drafts = process.env.BANGLA_DRAFTS;
  delete process.env.BANGLA_DRAFTS;
  try {
    return buildContent("content");
  } finally {
    if (drafts !== undefined) process.env.BANGLA_DRAFTS = drafts;
  }
}

describe("content pipeline output", () => {
  const { files, stats } = productionBuild();

  it("matches every committed generated file byte for byte (run pnpm content after editing /content)", () => {
    const stale = [...files].filter(([path, text]) => readFileSync(join(generatedDir, path), "utf8") !== text).map(([path]) => path);
    expect(stale).toEqual([]);
  });

  it("leaves no generated lesson file that the build would not write", () => {
    const onDisk = OUTPUT_DIRS.flatMap((dir) => readdirSync(join(generatedDir, dir)).map((name) => `${dir}/${name}`));
    expect(onDisk.filter((path) => !files.has(path))).toEqual([]);
  });

  it("writes one body, one public copy and one loader per lesson", () => {
    const loaders = files.get("lesson-loaders.ts")!;
    for (const id of JSON.parse(files.get("search-lessons.json")!).map((lesson: { id: string }) => lesson.id)) {
      expect(files.has(`lessons/${id}.json`)).toBe(true);
      expect(files.has(`lessons-public/${id}.json`)).toBe(true);
      expect(loaders).toContain(`"${id}": () => import("./lessons/${id}.json")`);
    }
    expect(stats.lessons).toBe(JSON.parse(files.get("search-lessons.json")!).length);
  });
});

/** A minimal /content tree: one course, one module, one lesson. */
function fixture(overrides: Record<string, unknown> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "pylabs-content-"));
  const tree: Record<string, unknown> = {
    "courses.json": { courses: [{ id: "py", name: "Python", badge: "P", prerequisite: null, released: true }] },
    "m1.json": { module: { id: "basics", course: "py", title: "Basics", blurb: "b" }, lessons: ["intro"] },
    "lessons/intro.json": {
      id: "intro",
      title: "Intro",
      summary: "Start here",
      minutes: 5,
      exercise: { prompt: "p", starter: "", solution: "print(1)", hints: ["h"], expectedOutput: "1" },
      enriched_content: {
        concept_explanation: "**Hi** <script>x()</script>",
        exercises: [{ title: "Try", solution: "s1", hints: ["one", "two"] }],
        quiz_questions: [
          { q: "Booster?", options: ["a", "b"], answer: 1, explain: "because" },
          { q: "  Scored   QUESTION? ", options: ["a"], answer: 0, explain: "leak" },
        ],
      },
    },
    "quizzes/intro.json": {
      lessonId: "intro",
      questions: [{ id: "intro-1", q: "Scored question?", options: ["a", "b"], answer: 0, explain: "e", difficulty: "easy", kind: "concept" }],
    },
    "related-references.json": { lessons: {}, modules: {} },
    "cheatsheets.json": [],
    ...Object.fromEntries(
      ["builtin", "list", "dict", "string", "set", "tuple", "file"].map((category) => [
        `reference/${category}.json`,
        { category, label: category, blurb: "", entries: category === "builtin" ? [{ id: "print", name: "print()", summary: "Prints" }] : [] },
      ]),
    ),
    ...overrides,
  };
  for (const [path, value] of Object.entries(tree)) {
    if (value === undefined) continue;
    mkdirSync(join(dir, path, ".."), { recursive: true });
    writeFileSync(join(dir, path), JSON.stringify(value));
  }
  return dir;
}

describe("content pipeline rules", () => {
  it("splits lesson secrets out of the public copy and reveals only renderer paths", () => {
    const { files } = buildContent(fixture());
    const publicLesson = files.get("lessons-public/intro.json")!;
    expect(publicLesson).not.toMatch(/print\(1\)|"s1"|"because"|"leak"/);
    const secrets = JSON.parse(files.get("lesson-secrets.json")!);
    expect(secrets.intro).toEqual({
      "enriched_content.exercises.0.hints": ["one", "two"],
      "enriched_content.exercises.0.solution": "s1",
      "enriched_content.quiz_questions.0.answer": 1,
      "enriched_content.quiz_questions.0.explain": "because",
    });
    const body = JSON.parse(files.get("lessons/intro.json")!);
    // A booster copy of a scored quiz question is dropped, so its key is never revealable.
    expect(body.enriched.additional_quiz_questions.map((q: { q: string }) => q.q)).toEqual(["Booster?"]);
    expect(body.enriched.guided_exercises[0]).toMatchObject({ hintCount: 2, hintsPath: "enriched_content.exercises.0.hints" });
    expect(body.enriched.concept_html).toBe("<p><strong>Hi</strong> </p>\n");
    // The server-only body keeps the graded exercise for grading.
    expect(body.exercise.solution).toBe("print(1)");
  });

  it("keeps list metadata in the bundle and bodies out of it", () => {
    const { files } = buildContent(fixture());
    const bundle = JSON.parse(files.get("bundle.json")!);
    expect(bundle.modules[0].lessons).toEqual([
      expect.objectContaining({ id: "intro", title: "Intro", hasExercise: true, quizCount: 1, quizRevision: expect.stringMatching(/^[0-9a-f]{64}$/) }),
    ]);
    expect(files.get("bundle.json")).not.toContain("print(1)");
    expect(JSON.parse(files.get("stats.json")!)).toMatchObject({ modules: 1, lessons: 1, questions: 1, lessonExercises: 1, exercises: 1, minutes: 5 });
  });

  it("resolves related reading by reference id and rejects unknown ids", () => {
    const linked = buildContent(fixture({ "related-references.json": { lessons: { intro: ["print"] }, modules: {} } }));
    expect(JSON.parse(linked.files.get("lessons/intro.json")!).practice).toEqual({
      references: [{ label: "print()", url: "/reference/builtin/print", note: "Prints" }],
    });
    expect(() => buildContent(fixture({ "related-references.json": { lessons: { intro: ["nope"] }, modules: {} } }))).toThrow(
      "Unknown related reference nope for lessons.intro",
    );
  });

  it("lists the lessons whose code uses an entry, links its first mention, and fails on a broken reference link", () => {
    const lesson = (concept: string) => ({
      "lessons/intro.json": {
        id: "intro",
        title: "Intro",
        summary: "Start here",
        minutes: 5,
        enriched_content: { concept_explanation: concept, worked_examples: [{ title: "One", code: "print(1)" }] },
      },
    });
    const { files } = buildContent(fixture(lesson("Use `print()`, then `print(2)`.")));
    const bundle = JSON.parse(files.get("bundle.json")!);
    expect(bundle.reference[0].entries[0].usedIn).toEqual([{ lessonId: "intro", title: "Intro" }]);
    expect(JSON.parse(files.get("lessons/intro.json")!).enriched.concept_html).toBe(
      '<p>Use <a href="/reference/builtin/print" class="reference-link"><code>print()</code></a>, then <code>print(2)</code>.</p>\n',
    );
    expect(() => buildContent(fixture(lesson('See <a href="/reference/builtin/nope">nope</a>.')))).toThrow("Reference links to no entry");
  });

  it.each([
    ["a duplicate course id", { "courses.json": { courses: [
      { id: "py", prerequisite: null },
      { id: "py", prerequisite: null },
    ] } }, "Duplicate course id"],
    ["an unknown prerequisite", { "courses.json": { courses: [{ id: "py", prerequisite: "x" }] } }, "Unknown prerequisite for course py"],
    ["no course", { "courses.json": { courses: [] } }, "needs at least one course"],
    ["a course serving lessons outside its plan", { "course-plan.json": { courses: { py: { lessons: ["other"], projects: [] } } } }, "Modules of py do not serve exactly"],
    ["a merged-away lesson that is still served", { "course-plan.json": { courses: { py: { lessons: ["intro"], projects: [], merges: { intro: ["intro"] } } } } }, "Merged lesson intro must not be served"],
    ["a module in an unknown course", { "m1.json": { module: { id: "basics", course: "nope" }, lessons: ["intro"] } }, "m1.json: module.course"],
    ["an unsafe lesson id", { "m1.json": { module: { id: "basics", course: "py" }, lessons: ["../x"] } }, "Unsafe lesson id"],
    ["a lesson file whose id differs", { "m1.json": { module: { id: "basics", course: "py" }, lessons: ["other"] }, "lessons/other.json": { id: "intro" } }, "content/lessons/other.json has id intro"],
  ])("fails the build on %s", (_name, overrides, message) => {
    expect(() => buildContent(fixture(overrides))).toThrow(message);
  });

  it("emits the merged-away lesson map from the course plan", () => {
    const { files } = buildContent(fixture({ "course-plan.json": { courses: { py: { lessons: ["intro"], projects: [], merges: { intro: ["old-intro"] } } } } }));
    expect(JSON.parse(files.get("bundle.json")!).aliases).toEqual({ "old-intro": "intro" });
  });
});
