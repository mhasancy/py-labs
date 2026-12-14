import { describe, expect, it } from "vite-plus/test";
import { assignmentDone, assignmentQuizKey, type AssignmentProgress } from "../src/lib/class-assignment-status";

const progress = (over: Partial<AssignmentProgress> = {}): AssignmentProgress => ({
  lessons: new Set(),
  quizzes: new Map(),
  labSolved: new Set(),
  ...over,
});
const labs = (lessonId: string) => (lessonId === "l1" ? ["lab:l1:a", "lab:l1:b"] : []);

describe("assignmentDone", () => {
  it("marks a lesson done when it is completed", () => {
    expect(assignmentDone({ kind: "lesson", targetId: "l1" }, progress(), labs)).toBe(false);
    expect(assignmentDone({ kind: "lesson", targetId: "l1" }, progress({ lessons: new Set(["l1"]) }), labs)).toBe(true);
  });

  it("marks a lesson quiz done once any best exists", () => {
    const taken = progress({ quizzes: new Map([["lesson:l1", { best: 1, total: 5 }]]) });
    expect(assignmentDone({ kind: "lesson_quiz", targetId: "l1" }, taken, labs)).toBe(true);
    expect(assignmentDone({ kind: "lesson_quiz", targetId: "l2" }, taken, labs)).toBe(false);
  });

  it("needs the pass mark on a module exam: 79% is not done, 80% is", () => {
    const at = (best: number) => progress({ quizzes: new Map([["module:m1", { best, total: 100 }]]) });
    expect(assignmentDone({ kind: "module_exam", targetId: "m1" }, at(79), labs)).toBe(false);
    expect(assignmentDone({ kind: "module_exam", targetId: "m1" }, at(80), labs)).toBe(true);
  });

  it("needs the pass mark on a course final", () => {
    const at = (best: number) => progress({ quizzes: new Map([["final:c1", { best, total: 30 }]]) });
    expect(assignmentDone({ kind: "final_exam", targetId: "c1" }, at(23), labs)).toBe(false);
    expect(assignmentDone({ kind: "final_exam", targetId: "c1" }, at(24), labs)).toBe(true);
  });

  it("marks a Lab done only when every task of the lesson is solved", () => {
    expect(assignmentDone({ kind: "lab", targetId: "l1" }, progress({ labSolved: new Set(["lab:l1:a"]) }), labs)).toBe(false);
    expect(assignmentDone({ kind: "lab", targetId: "l1" }, progress({ labSolved: new Set(["lab:l1:a", "lab:l1:b"]) }), labs)).toBe(true);
    expect(assignmentDone({ kind: "lab", targetId: "l2" }, progress(), labs)).toBe(false);
  });

  it("names the quiz key of each quiz kind", () => {
    expect(assignmentQuizKey({ kind: "lesson_quiz", targetId: "l1" })).toBe("lesson:l1");
    expect(assignmentQuizKey({ kind: "module_exam", targetId: "m1" })).toBe("module:m1");
    expect(assignmentQuizKey({ kind: "final_exam", targetId: "c1" })).toBe("final:c1");
    expect(assignmentQuizKey({ kind: "lesson", targetId: "l1" })).toBeNull();
  });
});
