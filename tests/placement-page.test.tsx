/**
 * Placement exam page (/quizzes/[course]/placement-exam), an optional skill check, and
 * the "builds on" card on /course/[courseId], with Foundations and Practical
 * Python marked released through a content mock. Every course is open: there is
 * no unlock decision. Session and progress queries are stubbed; this file only
 * proves which branch each page renders. Pages are called as functions and the
 * returned element tree is inspected without rendering child components.
 */
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { FINAL_EXAM_SIZE } from "../src/content";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
  permanentRedirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const state = vi.hoisted(() => ({
  user: null as null | { id: number },
  withQuestions: true,
}));

vi.mock("@/lib/session", () => ({ currentUser: async () => state.user }));
vi.mock("@/db/queries/analytics", () => ({
  progressSnapshot: async () => ({ lessons: {}, quizzes: {}, exercises: {} }),
  quizBestFor: async () => null,
}));
vi.mock("@/db/queries/certificates", () => ({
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
  const { default: PlacementExamPage } = await import("@/app/quizzes/[course]/placement-exam/page");
  const { courseSlug } = await import("@/lib/course-url");
  return inspect(await PlacementExamPage({ params: Promise.resolve({ course: courseSlug(courseId) }) }));
}

const runnerOf = (tree: Tree) => tree.elements.find((props) => props.scope === "final" && "targetId" in props)!;

beforeEach(() => {
  state.user = null;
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
    expect(runner.signedIn).toBe(false);
    expect(runner.signInHref).toBe(`/signin?next=${encodeURIComponent("/quizzes/python-foundations/placement-exam")}`);
    expect(tree.text).toContain("Practical Python");
    expect(tree.text).toContain("no XP and no certificate");
  });

  it("opens the exam to any signed-in learner", async () => {
    state.user = { id: 1 };
    const runner = runnerOf(await placement("python-foundations-v1"));
    expect(runner.signedIn).toBe(true);
    expect((runner.questions as unknown[]).length).toBe(Math.min(18, FINAL_EXAM_SIZE));
    // Answer keys never reach the page: questions are projected with publicQuestion.
    expect(JSON.stringify(runner.questions)).not.toMatch(/"explain"|"answer"/);
  });

  it("passes no questions while the course has none", async () => {
    state.user = { id: 1 };
    state.withQuestions = false;
    const runner = runnerOf(await placement("python-foundations-v1"));
    expect(runner.questions).toEqual([]);
  });

  it("says the next course is already open", async () => {
    state.user = { id: 1 };
    const tree = await placement("python-foundations-v1");
    expect(tree.elements.some((props) => props["data-testid"] === "placement-next-course")).toBe(true);
    expect(tree.elements.some((props) => props.href === "/courses/practical-python")).toBe(true);
  });
});

describe("builds-on course card", () => {
  async function coursePage(courseId: string) {
    const { default: CoursePage } = await import("@/app/courses/[course]/page");
    const { courseSlug } = await import("@/lib/course-url");
    return inspect(await CoursePage({ params: Promise.resolve({ course: courseSlug(courseId) }) }));
  }
  const buildsOnCard = (tree: Tree) => tree.elements.some((props) => props["data-testid"] === "course-builds-on");
  const lockedCard = (tree: Tree) => tree.elements.some((props) => props["data-testid"] === "course-locked");

  it("points a course to its prerequisite and placement exam without locking it", async () => {
    const tree = await coursePage("practical-python-v1");
    expect(buildsOnCard(tree)).toBe(true);
    expect(lockedCard(tree)).toBe(false);
    expect(tree.elements.some((props) => props.href === "/quizzes/python-foundations/placement-exam")).toBe(true);
  });

  it("never shows it on a course without a prerequisite", async () => {
    expect(buildsOnCard(await coursePage("python-foundations-v1"))).toBe(false);
  });
});
