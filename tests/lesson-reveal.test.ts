import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const state = vi.hoisted(() => ({ user: null as { id: number } | null, allow: true }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ currentUser: async () => state.user }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: async () => state.allow }));
// The 2.0 lessons author no in-page reveals (their practice is in the Lab), so
// the generated file is empty; the action is checked against a fixture entry.
vi.mock("@/content/lesson-secrets.json", () => ({ default: { "for-loop": { "exercises.0.hints": ["Count from 1."], "exercises.0.solution": "print(1)" } } }));

import { revealLessonSecret } from "@/app/actions/lesson-reveal";
import lessonSecrets from "@/content/lesson-secrets.json";

const secretsByLesson = lessonSecrets as Record<string, Record<string, unknown>>;
const [lessonId, paths] = Object.entries(secretsByLesson).map(([id, known]) => [id, Object.keys(known)] as const)[0];

beforeEach(() => {
  state.user = { id: 1 };
  state.allow = true;
});

describe("revealLessonSecret", () => {
  it("refuses guests", async () => {
    state.user = null;
    expect(await revealLessonSecret(lessonId, [paths[0]])).toMatchObject({ ok: false });
  });

  it("returns only the requested value for a signed-in learner", async () => {
    const result = await revealLessonSecret(lessonId, [paths[0]]);
    expect(result).toEqual({ ok: true, data: { values: { [paths[0]]: secretsByLesson[lessonId][paths[0]] } } });
  });

  it("returns null for an unknown path and fails for an unknown lesson", async () => {
    expect(await revealLessonSecret(lessonId, ["exercises.999.solution"])).toEqual({
      ok: true,
      data: { values: { "exercises.999.solution": null } },
    });
    expect(await revealLessonSecret("no-such-lesson", [paths[0]])).toMatchObject({ ok: false });
  });

  it("rejects malformed input and prototype lookups", async () => {
    expect(await revealLessonSecret("../x", [paths[0]])).toMatchObject({ ok: false });
    expect(await revealLessonSecret(lessonId, [])).toMatchObject({ ok: false });
    expect(await revealLessonSecret(lessonId, new Array(7).fill(paths[0]))).toMatchObject({ ok: false });
    expect(await revealLessonSecret("constructor", [paths[0]])).toMatchObject({ ok: false });
  });

  it("never reveals a scored lesson-quiz key, even for an authored path", async () => {
    // content/lessons/assert-defensive.json used to author a root `quiz` bank that repeated the scored
    // quiz (dropped in the P10 rewrite); the path must stay refused if any lesson authors one again.
    for (const [lesson, path] of [["assert-defensive", "quiz.0.answer"], [lessonId, "quiz.0.answer"]]) {
      const result = await revealLessonSecret(lesson, [path]);
      expect(result.ok ? result.data.values[path] : null, `${lesson} ${path}`).toBeNull();
    }
  });

  it("is rate limited", async () => {
    state.allow = false;
    expect(await revealLessonSecret(lessonId, [paths[0]])).toMatchObject({ ok: false });
  });
});
