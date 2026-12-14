import { describe, expect, it } from "vite-plus/test";
import { classSummary } from "../src/lib/class-summary";
import type { ClassRoster, RosterMember } from "../src/db/queries/classes";

const member = (id: number, lessons: string[], quizzes: RosterMember["quizzes"]): RosterMember => ({
  id,
  name: `Learner ${id}`,
  username: null,
  joinedAt: 0,
  lessons,
  quizzes,
  lab: { solved: 0, revealed: 0 },
});
const quiz = (targetId: string, best: number, total = 10) => ({ scope: "lesson", targetId, best, total });

const lessons = [
  { id: "a", title: "Lesson A" },
  { id: "b", title: "Lesson B" },
  { id: "c", title: "Lesson C" },
  { id: "d", title: "Lesson D" },
  { id: "e", title: "Lesson E" },
];

const roster: ClassRoster = {
  id: 1,
  name: "9A",
  code: "ABCDEFGH",
  members: [
    member(1, ["a", "b", "gone"], [quiz("a", 9), quiz("b", 2), quiz("c", 5), quiz("d", 9), quiz("e", 1), { scope: "module", targetId: "m1", best: 1, total: 10 }]),
    member(2, ["a"], [quiz("a", 8), quiz("b", 4), quiz("c", 5), quiz("d", 7)]),
    member(3, [], [quiz("a", 7), quiz("b", 3), quiz("c", 6), quiz("d", 7)]),
  ],
};

describe("classSummary", () => {
  it("counts how many learners finished each lesson, in course order", () => {
    expect(classSummary(roster, lessons).lessonsDone).toEqual([
      { lessonId: "a", title: "Lesson A", done: 2 },
      { lessonId: "b", title: "Lesson B", done: 1 },
      { lessonId: "c", title: "Lesson C", done: 0 },
      { lessonId: "d", title: "Lesson D", done: 0 },
      { lessonId: "e", title: "Lesson E", done: 0 },
    ]);
  });

  it("names the three lesson quizzes with the lowest average, among quizzes at least three learners took", () => {
    expect(classSummary(roster, lessons).weakQuizzes).toEqual([
      { targetId: "b", title: "Lesson B", average: expect.closeTo(0.3, 6) },
      { targetId: "c", title: "Lesson C", average: expect.closeTo(0.5333, 3) },
      { targetId: "d", title: "Lesson D", average: expect.closeTo(0.7667, 3) },
    ]);
  });

  it("returns empty lists for an empty class", () => {
    expect(classSummary({ ...roster, members: [] }, lessons)).toEqual({
      lessonsDone: lessons.map((lesson) => ({ lessonId: lesson.id, title: lesson.title, done: 0 })),
      weakQuizzes: [],
    });
  });
});
