/**
 * Section-first URLs (docs/NAVIGATION_AND_CLEANUP_PLAN.md, Phase 1): the pure
 * builders, the server resolvers learning pages use, and the 308 handlers that
 * keep every pre-2026-12-07 singular address alive. Real curriculum, no mocks
 * beyond the framework's redirect and not-found signals.
 */
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  permanentRedirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

import { COURSES, LESSONS, MODULES, courseModules, getCourse, getLesson, moduleForLesson } from "@/content";
import {
  RESERVED_SEGMENTS,
  certificateHref,
  certificateVerifyHref,
  cheatSheetHref,
  courseHref,
  courseSlug,
  finalExamHref,
  labsHref,
  lessonHref,
  lessonLabHref,
  lessonPages,
  lessonQuizHref,
  moduleExamHref,
  moduleHref,
  moduleLabHref,
  placementHref,
  quizzesHref,
} from "@/lib/course-url";
import { lessonIdFromSlug, lessonSlug } from "@/lib/lesson-url";
import {
  canonicalLessonId,
  courseFromSlug,
  lessonParams,
  lessonPosition,
  moduleParams,
  pathForLesson,
  pathForModule,
  requireLesson,
  requireModule,
} from "@/lib/routes";

const F = "python-foundations-v1";

describe("section-first builders", () => {
  it("names every course without its version", () => {
    expect(COURSES.map((course) => courseSlug(course.id))).toEqual(["python-foundations", "practical-python", "python-in-depth"]);
    for (const course of COURSES) {
      expect(courseSlug(course.id)).not.toMatch(/-v\d+$/);
      expect(courseFromSlug(courseSlug(course.id))?.id).toBe(course.id);
    }
    expect(courseFromSlug(F)).toBeUndefined();
  });

  it("starts each path with its section and names the course", () => {
    expect([
      courseHref(F),
      moduleHref(F, "basics"),
      lessonHref(F, "basics", "first-program"),
      labsHref(),
      labsHref(F),
      moduleLabHref(F, "basics"),
      lessonLabHref(F, "basics", "first-program"),
      quizzesHref(),
      quizzesHref(F),
      quizzesHref(F, "basics"),
      lessonQuizHref(F, "basics", "first-program"),
      moduleExamHref(F, "basics"),
      finalExamHref(F),
      placementHref(F),
      certificateHref(F),
      cheatSheetHref(F, "basics"),
      certificateVerifyHref("abc"),
    ]).toEqual([
      "/courses/python-foundations",
      "/courses/python-foundations/basics",
      "/courses/python-foundations/basics/first-program",
      "/labs",
      "/labs/python-foundations",
      "/labs/python-foundations/basics",
      "/labs/python-foundations/basics/first-program",
      "/quizzes",
      "/quizzes/python-foundations",
      "/quizzes/python-foundations/basics",
      "/quizzes/python-foundations/basics/first-program",
      "/quizzes/python-foundations/basics/exam",
      "/quizzes/python-foundations/final-exam",
      "/quizzes/python-foundations/placement-exam",
      "/certificates/python-foundations",
      "/cheatsheets/python-foundations/basics",
      "/certificate/verify/abc",
    ]);
  });

  it("gives every lesson a Read, Lab and Quiz page under the same course and module", () => {
    expect(lessonPages(F, "basics", "what-is-python")).toEqual({
      read: "/courses/python-foundations/basics/introduction-to-python",
      lab: "/labs/python-foundations/basics/introduction-to-python",
      quiz: "/quizzes/python-foundations/basics/introduction-to-python",
    });
  });

  it("keeps the reader slug and the stored id in step", () => {
    expect(lessonSlug("what-is-python")).toBe("introduction-to-python");
    expect(lessonIdFromSlug("introduction-to-python")).toBe("what-is-python");
    for (const lesson of LESSONS) expect(lessonIdFromSlug(lessonSlug(lesson.id))).toBe(lesson.id);
  });

  it("never lets a module id or lesson slug take a reserved segment", () => {
    for (const courseModule of MODULES) expect(RESERVED_SEGMENTS).not.toContain(courseModule.id);
    for (const lesson of LESSONS) expect(RESERVED_SEGMENTS).not.toContain(lessonSlug(lesson.id));
  });

  it("gives every lesson and module one unique path", () => {
    const lessonPaths = LESSONS.map((lesson) => pathForLesson(lesson.id));
    expect(new Set(lessonPaths).size).toBe(LESSONS.length);
    expect(lessonPaths.every((path) => path.split("/").length === 5)).toBe(true);
    const modulePaths = MODULES.map((courseModule) => pathForModule(courseModule.id));
    expect(new Set(modulePaths).size).toBe(MODULES.length);
  });
});

describe("resolvers", () => {
  it("returns the module under its own course", () => {
    expect(requireModule("python-foundations", "basics", moduleHref).courseModule.id).toBe("basics");
  });

  it("sends a module under the wrong course to its canonical path, and 404s an unknown one", () => {
    expect(() => requireModule("python-in-depth", "basics", moduleHref)).toThrow("REDIRECT:/courses/python-foundations/basics");
    expect(() => requireModule("python-foundations", "no-such-module", moduleHref)).toThrow("NOT_FOUND");
  });

  it("accepts a lesson by its reader slug and redirects its id, a merged id or the wrong module", () => {
    expect(requireLesson("python-foundations", "basics", "introduction-to-python", lessonHref).lesson.id).toBe("what-is-python");
    expect(() => requireLesson("python-foundations", "basics", "what-is-python", lessonHref)).toThrow(
      "REDIRECT:/courses/python-foundations/basics/introduction-to-python",
    );
    expect(() => requireLesson("python-foundations", "basics", "syntax-comments", lessonLabHref)).toThrow(
      `REDIRECT:${lessonLabHref(F, moduleForLesson("first-program")!.id, "first-program")}`,
    );
    expect(() => requireLesson("python-foundations", "flow", "first-program", lessonHref)).toThrow(
      "REDIRECT:/courses/python-foundations/basics/first-program",
    );
    expect(() => requireLesson("python-foundations", "basics", "no-such-lesson", lessonHref)).toThrow("NOT_FOUND");
  });

  it("maps a merged lesson to the lesson that absorbed it", () => {
    expect(getLesson("syntax-comments")).toBeUndefined();
    expect(canonicalLessonId("syntax-comments")).toBe("first-program");
    expect(canonicalLessonId("introduction-to-python")).toBe("what-is-python");
  });

  it("prebuilds nested params that resolve to their own pages", () => {
    const modules = moduleParams();
    expect(modules).toHaveLength(MODULES.length);
    for (const params of modules) expect(() => requireModule(params.course, params.module, moduleHref)).not.toThrow();
    const lessons = lessonParams();
    expect(lessons).toHaveLength(COURSES.flatMap((course) => courseModules(course.id).flatMap((courseModule) => courseModule.lessons)).length);
    for (const params of lessons) expect(() => requireLesson(params.course, params.module, params.lesson, lessonHref)).not.toThrow();
  });
});

describe("old singular addresses", () => {
  type Handler = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response> | Response;
  const follow = async (load: () => Promise<{ GET: Handler; HEAD: Handler }>, url: string, params: Record<string, string> = {}) => {
    const route = await load();
    const response = await route.GET(new Request(`https://pylabs.test${url}`), { params: Promise.resolve(params) });
    const head = await route.HEAD(new Request(`https://pylabs.test${url}`), { params: Promise.resolve(params) });
    expect(head.status).toBe(response.status);
    return { status: response.status, location: response.headers.get("location") };
  };

  it.each([
    [() => import("@/app/lesson/[id]/route"), "/lesson/first-program", { id: "first-program" }, "/courses/python-foundations/basics/first-program"],
    [() => import("@/app/lesson/[id]/route"), "/lesson/what-is-python?x=1", { id: "what-is-python" }, "/courses/python-foundations/basics/introduction-to-python?x=1"],
    [() => import("@/app/lesson/[id]/route"), "/lesson/syntax-comments", { id: "syntax-comments" }, "/courses/python-foundations/basics/first-program"],
    [() => import("@/app/lesson/[id]/route"), "/lesson/no-such-lesson", { id: "no-such-lesson" }, "/courses"],
    [() => import("@/app/module/[id]/route"), "/module/basics", { id: "basics" }, "/courses/python-foundations/basics"],
    [() => import("@/app/quiz/[lessonId]/route"), "/quiz/syntax-comments", { lessonId: "syntax-comments" }, "/quizzes/python-foundations/basics/first-program"],
    [() => import("@/app/exam/module/[id]/route"), "/exam/module/basics", { id: "basics" }, "/quizzes/python-foundations/basics/exam"],
    [() => import("@/app/exam/final/[courseId]/route"), `/exam/final/${F}`, { courseId: F }, "/quizzes/python-foundations/final-exam"],
    [() => import("@/app/exam/placement/[courseId]/route"), `/exam/placement/${F}`, { courseId: F }, "/quizzes/python-foundations/placement-exam"],
    [() => import("@/app/lab/route"), "/lab?kind=trace", {}, "/labs?kind=trace"],
    [() => import("@/app/lab/[lessonId]/route"), "/lab/for-loop", { lessonId: "for-loop" }, "/labs/python-foundations/flow/for-loop"],
    [() => import("@/app/lab/module/[moduleId]/route"), "/lab/module/basics", { moduleId: "basics" }, "/labs/python-foundations/basics"],
    [() => import("@/app/practice/[moduleId]/route"), "/practice/basics", { moduleId: "basics" }, "/labs/python-foundations/basics"],
    [() => import("@/app/course/[courseId]/route"), `/course/${F}`, { courseId: F }, "/courses/python-foundations"],
    [() => import("@/app/course/[courseId]/route"), "/course/python-from-scratch-v1", { courseId: "python-from-scratch-v1" }, "/courses"],
    [() => import("@/app/cheatsheet/[id]/route"), "/cheatsheet/basics", { id: "basics" }, "/cheatsheets/python-foundations/basics"],
    [() => import("@/app/certificate/route"), "/certificate", {}, "/certificates"],
    [() => import("@/app/certificate/[courseId]/route"), `/certificate/${F}`, { courseId: F }, "/certificates/python-foundations"],
  ] as const)("%#: %s answers 308 to its new path", async (load, url, params, target) => {
    expect(await follow(load as never, url, params)).toEqual({ status: 308, location: target });
  });

  it("keeps certificate verification on its old, printed address", async () => {
    const verify = await import("@/app/certificate/verify/[id]/page");
    expect(typeof verify.default).toBe("function");
  });
});

describe("lesson position in the header", () => {
  it("numbers modules within the lesson's own course, the way the course page does", () => {
    for (const course of COURSES) {
      courseModules(course.id).forEach((courseModule, index) => {
        courseModule.lessons.forEach((lesson, lessonIndex) => {
          const position = lessonPosition(course, courseModule, lesson.id);
          expect(position.moduleNumber).toBe(index + 1);
          expect(position.lessonNumber).toBe(lessonIndex + 1);
        });
      });
    }
  });

  it("calls only the first three modules of the starting course beginner friendly", () => {
    for (const lesson of LESSONS) {
      const courseModule = moduleForLesson(lesson.id)!;
      const course = getCourse(courseModule.course)!;
      const position = lessonPosition(course, courseModule, lesson.id);
      expect(position.beginner).toBe(course.prerequisite === null && position.moduleNumber <= 3);
    }
    const later = COURSES.find((course) => course.prerequisite !== null)!;
    const first = courseModules(later.id)[0];
    expect(lessonPosition(later, first, first.lessons[0].id)).toMatchObject({ moduleNumber: 1, lessonNumber: 1, beginner: false });
  });
});
