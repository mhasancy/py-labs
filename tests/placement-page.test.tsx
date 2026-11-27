/**
 * P9 placement exam page (/exam/placement/[courseId]) and the locked-course card
 * on /course/[courseId], with Foundations and Practical Python marked released
 * through a content mock (nothing new is released in the real catalog yet).
 * Session, progress and unlock queries are stubbed: the unlock decision itself is
 * tested on real SQLite in the certificate and assessment suites; this file only
 * proves which branch each page renders. Pages are called as functions and the
 * returned element tree is inspected without rendering child components.
 */
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const state = vi.hoisted(() => ({
  user: null as null | { id: number },
  unlocked: new Set<string>(),
  withQuestions: true,
}));

vi.mock("@/lib/session", () => ({ currentUser: async () => state.user }));
vi.mock("@/db/queries/analytics", () => ({
  progressSnapshot: async () => ({ lessons: {}, quizzes: {}, exercises: {} }),
}));
vi.mock("@/db/queries/certificates", () => ({
  courseUnlocked: async (_userId: number, courseId: string) => state.unlocked.has(courseId),
  certificateForUser: async () => undefined,
}));
vi.mock("@/content", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/content")>();
  const released = new Set(["python-foundations-v1", "practical-python-v1"]);
  const COURSES = actual.COURSES.map((course) => (released.has(course.id) ? { ...course, released: true } : course));
  return {
    ...actual,
    COURSES,
    getCourse: (id: string) => COURSES.find((course) => course.id === id),
    // Foundations has no modules of its own until the restructure, so borrow a real bank.
    courseQuestions: async () => (state.withQuestions ? ((await actual.loadLesson("for-loop"))?.quiz ?? []) : []),
  };
});

type Tree = { text: string; elements: Record<string, unknown>[] };

function inspect(node: unknown): Tree {
  const tree: Tree = { text: "", elements: [] };
  const parts: string[] = [];
  const seen = new Set<unknown>();
  const walk = (value: unknown): void => {
    if (typeof value === "string" || typeof value === "number") return void parts.push(String(value));
    if (value === null || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) return value.forEach(walk);
    const record = value as Record<string, unknown>;
    if ("$$typeof" in record && "props" in record) {
      const props = (record.props ?? {}) as Record<string, unknown>;
      tree.elements.push(props);
      Object.values(props).forEach(walk);
      return;
    }
    Object.values(record).forEach(walk);
  };
  walk(node);
  tree.text = parts.join(" ");
  return tree;
}

async function placement(courseId: string) {
  const { default: PlacementExamPage } = await import("@/app/exam/placement/[courseId]/page");
  return inspect(await PlacementExamPage({ params: Promise.resolve({ courseId }) }));
}

const runnerOf = (tree: Tree) => tree.elements.find((props) => props.scope === "final" && "targetId" in props)!;

beforeEach(() => {
  state.user = null;
  state.unlocked = new Set();
  state.withQuestions = true;
});

describe("placement exam page", () => {
  it.each(["python-from-scratch-v1", "python-in-depth-v1", "no-such-course"])(
    "is a 404 for %s (removed, required by no course, or unknown)",
    async (courseId) => {
      await expect(placement(courseId)).rejects.toThrow("NOT_FOUND");
    },
  );

  it("asks a guest to sign in and targets the Foundations placement attempt", async () => {
    const tree = await placement("python-foundations-v1");
    const runner = runnerOf(tree);
    expect(runner.targetId).toBe("python-foundations-v1:placement");
    expect(runner.locked).toBe(true);
    expect(runner.lockedActionHref).toBe("/signin?next=/exam/placement/python-foundations-v1");
    expect(tree.text).toContain("Practical Python");
    expect(tree.text).toContain("no XP and no certificate");
  });

  it("opens the exam to a signed-in learner who may take Foundations", async () => {
    state.user = { id: 1 };
    state.unlocked = new Set(["python-foundations-v1"]);
    const runner = runnerOf(await placement("python-foundations-v1"));
    expect(runner.locked).toBe(false);
    expect((runner.questions as unknown[]).length).toBe(12);
    // Answer keys never reach the page: questions are projected with publicQuestion.
    expect(JSON.stringify(runner.questions)).not.toMatch(/"explain"|"answer"/);
  });

  it("locks the exam when the tested course itself is locked", async () => {
    state.user = { id: 1 };
    const { COURSE_LOCKED_MESSAGE } = await import("@/lib/courses");
    const runner = runnerOf(await placement("python-foundations-v1"));
    expect(runner.locked).toBe(true);
    expect(runner.lockedReason).toBe(COURSE_LOCKED_MESSAGE);
  });

  it("locks the exam while the course has no questions", async () => {
    state.user = { id: 1 };
    state.unlocked = new Set(["python-foundations-v1"]);
    state.withQuestions = false;
    const runner = runnerOf(await placement("python-foundations-v1"));
    expect(runner.locked).toBe(true);
    expect(runner.lockedReason).toContain("no questions yet");
  });

  it("tells a learner who already unlocked the next course", async () => {
    state.user = { id: 1 };
    state.unlocked = new Set(["python-foundations-v1", "practical-python-v1"]);
    const tree = await placement("python-foundations-v1");
    expect(tree.elements.some((props) => props["data-testid"] === "placement-unlocked")).toBe(true);
    expect(tree.elements.some((props) => props.href === "/course/practical-python-v1")).toBe(true);
  });
});

describe("locked course card", () => {
  async function coursePage(courseId: string) {
    const { default: CoursePage } = await import("@/app/course/[courseId]/page");
    return inspect(await CoursePage({ params: Promise.resolve({ courseId }) }));
  }
  const lockedCard = (tree: Tree) => tree.elements.some((props) => props["data-testid"] === "course-locked");

  it("links a locked course to its prerequisite's placement exam", async () => {
    const tree = await coursePage("practical-python-v1");
    expect(lockedCard(tree)).toBe(true);
    expect(tree.elements.some((props) => props.href === "/exam/placement/python-foundations-v1")).toBe(true);
  });

  it("hides the card once the learner has unlocked the course", async () => {
    state.user = { id: 1 };
    state.unlocked = new Set(["practical-python-v1"]);
    expect(lockedCard(await coursePage("practical-python-v1"))).toBe(false);
  });

  it("never shows it on a course without a prerequisite", async () => {
    expect(lockedCard(await coursePage("python-foundations-v1"))).toBe(false);
  });
});
