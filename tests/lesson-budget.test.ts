/**
 * P8 lesson budget gate (script/validate-lessons.mjs): the pure word count and
 * budget rules, and every course-plan lesson as authored. Running the examples
 * on CPython is the script's own job (`pnpm validate:lessons`).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { LAB_TASK_KINDS } from "../script/content/lab-tasks.mjs";
import { QUIZ_KINDS } from "../script/content/quiz-questions.mjs";
import {
  DIFFICULTY_MIX,
  QUIZ_SIZE,
  conceptPrograms,
  conceptRunProblem,
  examplePrograms,
  fixTheBugPrograms,
  fixTheBugProblem,
  lessonProblems,
  proseWords,
} from "../script/validate-lessons.mjs";

const read = (...parts: string[]) => JSON.parse(readFileSync(join("content", ...parts), "utf8"));
const plan = read("course-plan.json") as {
  courses: Record<string, { lessons: string[]; projects: string[]; merges: Record<string, string[]>; budget: { minWords: number; maxWords: number } }>;
};
const foundations = plan.courses["python-foundations-v1"];
const practical = plan.courses["practical-python-v1"];
const inDepth = plan.courses["python-in-depth-v1"];
const budget = { minWords: 100, maxWords: 300 };

/** A lesson and bank that pass the budget above. */
function validLesson() {
  const tasks = LAB_TASK_KINDS.filter((kind) => kind !== "challenge").map((kind, index) => ({ id: `t${index}`, kind }));
  tasks.push({ id: "last", kind: "challenge" });
  const kinds = [...QUIZ_KINDS, "predict-output", "predict-output", "concept"];
  const levels = Object.entries(DIFFICULTY_MIX).flatMap(([level, count]) => Array(count).fill(level));
  return {
    lesson: {
      minutes: 1,
      readingTime: 1,
      enriched_content: {
        time_estimate_minutes: 1,
        // 125 words, so the lesson has 150 prose words: one minute at 150 words a minute.
        why_this_matters: "word ".repeat(125).trim(),
        concept_explanation: "Loops repeat work.\n\n```python\nfor i in range(3):\n    print(i)\n```",
        worked_examples: [{ problem: "Count up.", solution: "print(1)", output: "1" }, { problem: "Count down.", solution: "print(2)", output: "2" }],
        common_pitfalls: [{ name: "One" }, { name: "Two" }, { name: "Three" }],
        real_world_examples: [{ company_context: "A shop counts stock.", code: "print(3)", output: "3" }],
        key_takeaways: ["Repeat with for, and stop with break when done counting items."],
        syntax_reference: "for x in items: many code words that are not prose at all",
      },
      labTasks: tasks,
    },
    bank: { questions: kinds.map((kind, index) => ({ kind, difficulty: levels[index] })) },
  };
}

describe("prose word count", () => {
  it("counts prose and leaves out code, outputs, fenced blocks and the syntax reference", () => {
    expect(proseWords({ concept_explanation: "Two words\n\n```python\nprint('not counted here')\n```", syntax_reference: "a b c d" })).toBe(2);
    expect(proseWords({ worked_examples: [{ title: "Not counted", problem: "One two three", solution: "x = 1 + 2", output: "3" }] })).toBe(3);
    expect(proseWords({ common_pitfalls: [{ why_it_happens: "Because", buggy_code: "x y z", how_to_fix: "a b" }] })).toBe(1);
  });
});

describe("budget rules", () => {
  it("accepts a lesson that meets every rule", () => {
    const { lesson, bank } = validLesson();
    expect(bank.questions).toHaveLength(QUIZ_SIZE);
    expect(lessonProblems(lesson, bank, budget)).toEqual([]);
  });

  it("reports each broken rule", () => {
    const { lesson, bank } = validLesson();
    const broken = structuredClone(lesson) as ReturnType<typeof validLesson>["lesson"] & Record<string, unknown>;
    broken.enriched_content.worked_examples.pop();
    (broken.enriched_content as Record<string, unknown>).industry_case_study = { company: "x" };
    broken.enriched_content.key_takeaways.push(`Level 3 ${String.fromCodePoint(0x2014)} mastery`);
    broken.minutes = 9;
    broken.labTasks = broken.labTasks.slice(1);
    const problems = lessonProblems(broken, { questions: bank.questions.slice(1) }, budget).join("\n");
    expect(problems).toMatch(/needs 2 worked_examples, has 1/);
    expect(problems).toMatch(/drop industry_case_study/);
    expect(problems).toMatch(/em dash/);
    expect(problems).toMatch(/Level 3 tier/);
    expect(problems).toMatch(/minutes, readingTime and time_estimate_minutes differ/);
    expect(problems).toMatch(/Lab misses task kinds: write/);
    expect(problems).toMatch(/needs 12 quiz questions \(or a bank of 18\), has 11/);
  });

  it("rejects too few or too many words and a challenge that is not last", () => {
    const { lesson, bank } = validLesson();
    expect(lessonProblems(lesson, bank, { minWords: 500, maxWords: 600 }).join()).toMatch(/budget 500 to 600/);
    const reordered = { ...lesson, labTasks: [...lesson.labTasks].reverse() };
    expect(lessonProblems(reordered, bank, budget).join()).toMatch(/challenge/);
  });

  it("lists the worked and real-world examples it will run", () => {
    expect(examplePrograms(validLesson().lesson.enriched_content).map((example) => example.label)).toEqual([
      "worked example 1",
      "worked example 2",
      "real-world example 1",
    ]);
  });
});

describe("runnable Try it blocks (every Run is a fresh interpreter)", () => {
  const concept = [
    "Intro.",
    "```python\nprint(1)\n```",
    "```py\nprint(2)\n```",
    "```\nprint(3)\n```",
    "```text\nnot a program\n```",
    "```json\n{}\n```",
  ].join("\n\n");
  const presets = [
    { label: "Start", code: "print(4)" },
    { label: "Fix the bug", code: "print(oops)" },
  ];

  it("lists python, py and unlabelled fences and the playground presets except Fix the bug", () => {
    const programs = conceptPrograms({ concept_explanation: concept, activities: [{ type: "playground", presets }] });
    expect(programs.map((program) => [program.label, program.code])).toEqual([
      ["concept block 1", "print(1)"],
      ["concept block 2", "print(2)"],
      ["concept block 3", "print(3)"],
      ["try-it preset 1", "print(4)"],
    ]);
  });

  it("passes a block that finishes, waits for input, or raises the error its first line names", () => {
    expect(conceptRunProblem("print(1)", null)).toBeNull();
    expect(conceptRunProblem('name = input("Name: ")', "EOFError: EOF when reading a line")).toBeNull();
    const marked = "# This raises ValueError on purpose.\nint('x')";
    expect(conceptRunProblem(marked, "ValueError: invalid literal")).toBeNull();
    expect(conceptRunProblem(marked, "NameError: name 'x' is not defined")).toMatch(/not the ValueError/);
    expect(conceptRunProblem(marked, null)).toMatch(/finishes/);
    expect(conceptRunProblem("print(scores)", "NameError: name 'scores' is not defined")).toMatch(/^fails: NameError/);
  });
});

describe("Fix the bug presets (WI-4)", () => {
  const preset = (extra: object) => ({ type: "playground", presets: [{ label: "Start", code: "print(1)" }, { label: "Fix the bug", code: "print(oops)", ...extra }] });

  it("lists the code and the hidden fix of each Fix the bug preset", () => {
    const { programs, problems } = fixTheBugPrograms({ activities: [preset({ expect: "1", fixed: "print(1)" })] });
    expect(problems).toEqual([]);
    expect(programs).toEqual([{ code: "print(oops)", fixed: "print(1)", expect: "1", label: "try-it preset 2 (Fix the bug)" }]);
  });

  it("reports a preset without expect or fixed, or with a fix that changes nothing", () => {
    expect(fixTheBugPrograms({ activities: [preset({})] }).problems).toEqual([
      'try-it preset 2 (Fix the bug) needs a non-empty "expect"',
      'try-it preset 2 (Fix the bug) needs a "fixed" program',
    ]);
    expect(fixTheBugPrograms({ activities: [preset({ expect: "1", fixed: "print(oops)" })] }).problems).toEqual([
      'try-it preset 2 (Fix the bug) "fixed" is the same as its code',
    ]);
  });

  it("wants the bug to fail and the fix to print expect", () => {
    expect(fixTheBugProblem("bug", { output: "", error: "NameError: name 'oops' is not defined" }, "1")).toBeNull();
    expect(fixTheBugProblem("bug", { output: "2\n", error: null }, "1")).toBeNull();
    expect(fixTheBugProblem("bug", { output: "1\n", error: null }, "1")).toMatch(/no bug to fix/);
    expect(fixTheBugProblem("fixed", { output: "1\n", error: null }, "1")).toBeNull();
    expect(fixTheBugProblem("fixed", { output: "2\n", error: null }, "1")).toMatch(/not its "expect"/);
    expect(fixTheBugProblem("fixed", { output: "", error: "TypeError: x" }, "1")).toMatch(/raises TypeError/);
  });
});

describe("Foundations content (P8)", () => {
  const ids = [...foundations.lessons, ...foundations.projects];

  it("plans 28 lessons (with the 5 exam skills lessons), and merges only into planned lessons", () => {
    expect(ids).toHaveLength(28);
    for (const survivor of Object.keys(foundations.merges)) expect(foundations.lessons).toContain(survivor);
    // Since the 2.0 restructure an absorbed lesson is deleted; its id only aliases the survivor.
    for (const absorbed of Object.values(foundations.merges).flat()) expect(() => read("lessons", `${absorbed}.json`)).toThrow();
  });

  it.each(ids)("%s meets the lesson budget", (id) => {
    expect(lessonProblems(read("lessons", `${id}.json`), read("quizzes", `${id}.json`), foundations.budget)).toEqual([]);
  });
});

describe("Practical Python content (P9)", () => {
  const ids = [...practical.lessons, ...practical.projects];

  it("plans 21 lessons and 3 projects, with datetime-parsing merged into datetime-dates", () => {
    expect(practical.lessons).toHaveLength(21);
    expect(practical.projects).toHaveLength(3);
    expect(practical.merges).toEqual({ "datetime-dates": ["datetime-parsing"] });
    expect(practical.budget).toEqual({ minWords: 1200, maxWords: 2000 });
    // Since the 2.0 restructure the absorbed lesson is deleted; its id only aliases the survivor.
    expect(() => read("lessons", "datetime-parsing.json")).toThrow();
  });

  it("shares no lesson with Foundations", () => {
    const foundationIds = new Set([...foundations.lessons, ...foundations.projects]);
    expect(ids.filter((id) => foundationIds.has(id))).toEqual([]);
  });

  it.each(ids)("%s meets the lesson budget", (id) => {
    expect(lessonProblems(read("lessons", `${id}.json`), read("quizzes", `${id}.json`), practical.budget)).toEqual([]);
  });

  it.each(ids)("%s has no placeholder quiz options", (id) => {
    expect(JSON.stringify(read("quizzes", `${id}.json`))).not.toMatch(/Option [A-D]\b/);
  });
});

describe("Python in Depth content (P10)", () => {
  const ids = [...inDepth.lessons, ...inDepth.projects];

  it("plans 21 lessons (6 in the data structures and algorithms module) and 3 projects with no merges", () => {
    expect(inDepth.lessons).toHaveLength(21);
    expect(inDepth.projects).toEqual(["project-log-analyzer", "project-caesar-cipher", "project-password-generator"]);
    expect(inDepth.merges).toEqual({});
    expect(inDepth.budget).toEqual({ minWords: 1200, maxWords: 2500 });
  });

  it("shares no lesson with the other two courses", () => {
    const earlier = new Set([...foundations.lessons, ...foundations.projects, ...practical.lessons, ...practical.projects]);
    expect(ids.filter((id) => earlier.has(id))).toEqual([]);
  });

  it.each(ids)("%s meets the lesson budget", (id) => {
    expect(lessonProblems(read("lessons", `${id}.json`), read("quizzes", `${id}.json`), inDepth.budget)).toEqual([]);
  });

  it.each(ids)("%s has no placeholder quiz options", (id) => {
    expect(JSON.stringify(read("quizzes", `${id}.json`))).not.toMatch(/Option [A-D]\b/);
  });
});

describe("a playful visual activity in every Foundations module (WI-5)", () => {
  const modules = Array.from({ length: 17 }, (_, index) => index + 1).filter((number) => number !== 12).map((number) => read(`m${number}.json`) as { module: { id: string; course: string }; lessons: string[] })
    .filter(({ module }) => module.course === "python-foundations-v1");

  it("finds the six Foundations modules", () => {
    expect(modules.map(({ module }) => module.id)).toEqual(["basics", "flow", "sequences", "dictionaries-sets", "functions", "foundations-projects"]);
  });

  it.each(modules.map(({ module, lessons }) => [module.id, lessons] as const))("%s has a turtle or robot activity", (_id, lessons) => {
    const visual = lessons.filter((lesson) => {
      const activities = (read("lessons", `${lesson}.json`).enriched_content.activities ?? []) as { type: string }[];
      return activities.some(({ type }) => type === "turtle" || type === "robot");
    });
    expect(visual.length).toBeGreaterThan(0);
  });
});
