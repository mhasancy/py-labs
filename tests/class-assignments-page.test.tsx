/**
 * Class assignments on the class page (plan T8): the teacher gets the form and
 * "Done by" counts; a learner gets their own done state; a target that left
 * the curriculum says so instead of linking.
 */
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  teaching: true,
  lessonId: "",
  progressFor: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`redirect:${to}`); },
  notFound: () => { throw new Error("notFound"); },
}));
vi.mock("@/lib/session", () => ({ currentUser: async () => ({ id: mocks.teaching ? 1 : 2 }), signInPath: async () => "/signin" }));
vi.mock("@/db/client", () => ({ rawGet: vi.fn(), rawAll: vi.fn(), rawRun: vi.fn() }));
vi.mock("@/db/queries/analytics", () => ({ progressFor: mocks.progressFor }));
vi.mock("@/app/actions/classes", () => ({
  deleteClassAction: vi.fn(),
  removeClassMemberAction: vi.fn(),
  removeClassShareAction: vi.fn(),
  renewClassCodeAction: vi.fn(),
  addClassAssignmentAction: vi.fn(),
  removeClassAssignmentAction: vi.fn(),
  setShareCommentAction: vi.fn(),
  setClassBoardAction: vi.fn(),
}));
vi.mock("@/db/queries/classes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/db/queries/classes")>()),
  shareCommentsFor: async () => new Map(),
  classBoard: async () => null,
  classSpace: async () => ({ id: 5, name: "Class 9A", teacherName: "Teacher", teaching: mocks.teaching, files: [], notes: [] }),
  classRoster: async () =>
    mocks.teaching
      ? {
          id: 5, name: "Class 9A", code: "KQ7MZ2PA",
          members: [
            { id: 2, name: "Asha", username: "asha", joinedAt: 0, lessons: [mocks.lessonId], quizzes: [], lab: { solved: 0, revealed: 0 } },
            { id: 3, name: "Babu", username: "babu", joinedAt: 0, lessons: [], quizzes: [], lab: { solved: 0, revealed: 0 } },
          ],
        }
      : null,
  listClassAssignments: async () => [
    { id: 11, kind: "lesson", targetId: mocks.lessonId, note: "Read it before Friday", dueOn: "2026-12-20", createdAt: 0 },
    { id: 12, kind: "lesson", targetId: "gone-from-course", note: null, dueOn: null, createdAt: 0 },
  ],
  solvedLabTasks: async () => new Map(),
}));

async function render() {
  const { default: ClassPage } = await import("../src/app/classes/[id]/page");
  return renderToStaticMarkup((await ClassPage({ params: Promise.resolve({ id: "5" }) })) as ReactElement);
}

beforeEach(async () => {
  const { LESSONS } = await import("../src/content");
  mocks.lessonId = LESSONS[0].id;
  mocks.teaching = true;
  mocks.progressFor.mockReset();
});

describe("class assignments on the class page", () => {
  it("gives the teacher the form and how many learners have done each item", async () => {
    const html = await render();
    expect(html).toContain("Work set for the class");
    expect(html).toContain('data-testid="form-class-assignment"');
    expect(html).toMatch(/data-testid="text-assignment-done-by-11"[^>]*>Done by (<!-- -->)?1(<!-- -->)? of (<!-- -->)?2</);
    expect(html).toContain("Read it before Friday");
    expect(html).toContain("This item is no longer in the course");
    expect(mocks.progressFor).not.toHaveBeenCalled();
  });

  it("shows a learner their own done state, with no form", async () => {
    mocks.teaching = false;
    mocks.progressFor.mockResolvedValue({ lessons: { [mocks.lessonId]: { completed: true, viewedAt: 0 } }, quizzes: {}, exercises: {} });
    const html = await render();
    expect(html).not.toContain('data-testid="form-class-assignment"');
    expect(html).toMatch(/data-testid="text-assignment-done-11"[^>]*>Done: /);
    expect(html).toMatch(/data-testid="text-assignment-done-12"[^>]*>To do: /);
    expect(mocks.progressFor).toHaveBeenCalledWith(2, expect.objectContaining({ lessonIds: [mocks.lessonId, "gone-from-course"] }));
  });
});
