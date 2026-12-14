/**
 * GET /api/classes/{id}/export (competitor review plan T6): only the class's
 * teacher gets the CSV; everyone else gets the same 404. The file is private,
 * never cached and has no usernames.
 */
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { ClassRoster } from "../../src/db/queries/classes";

const mocks = vi.hoisted(() => ({
  user: null as null | { id: number },
  allowed: true,
  classRoster: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ currentUser: async () => mocks.user }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: async () => mocks.allowed }));
vi.mock("@/db/client", () => ({ rawGet: vi.fn(), rawAll: vi.fn(), rawRun: vi.fn(), withDatabaseSession: (run: () => unknown) => run() }));
vi.mock("@/db/queries/classes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/db/queries/classes")>()),
  classRoster: mocks.classRoster,
}));

const TEACHER = 7;
const roster: ClassRoster = {
  id: 3,
  name: "9A",
  code: "ABCDEFGH",
  members: [
    {
      id: 11,
      name: "=Asha, \"A\"",
      username: "asha_secret",
      joinedAt: Date.UTC(2026, 11, 1, 23, 30),
      lessons: ["first-program"],
      quizzes: [{ scope: "lesson", targetId: "first-program", best: 3, total: 4 }],
      lab: { solved: 5, revealed: 1 },
    },
  ],
};

async function get(id: string) {
  const { GET } = await import("../../src/app/api/classes/[id]/export/route");
  return GET(new Request(`https://pylabs.test/api/classes/${id}/export`), { params: Promise.resolve({ id }) });
}

beforeEach(() => {
  mocks.user = null;
  mocks.allowed = true;
  mocks.classRoster.mockReset();
  mocks.classRoster.mockImplementation(async (teacherId: number, classId: number) => (teacherId === TEACHER && classId === 3 ? roster : null));
});

describe("class progress export", () => {
  it("is 404 for a guest, a member or another teacher, and for a bad id", async () => {
    expect((await get("3")).status).toBe(404);
    mocks.user = { id: 11 };
    expect((await get("3")).status).toBe(404);
    mocks.user = { id: 99 };
    expect((await get("3")).status).toBe(404);
    mocks.user = { id: TEACHER };
    expect((await get("x")).status).toBe(404);
    expect((await get("4")).status).toBe(404);
  });

  it("is refused when the rate limit is spent", async () => {
    mocks.user = { id: TEACHER };
    mocks.allowed = false;
    expect((await get("3")).status).toBe(429);
  });

  it("gives the teacher a private CSV attachment without usernames", async () => {
    mocks.user = { id: TEACHER };
    const response = await get("3");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="class-3-progress.csv"');
    const text = await response.text();
    const [header, row] = text.split("\r\n");
    expect(header.startsWith("Name,Joined (UTC),Lessons completed,Lab tasks solved,Answers shown,")).toBe(true);
    expect(header).toContain("quiz");
    expect(row).toBe('"\'=Asha, ""A""",2026-12-01,1,5,1,3/4');
    expect(text).not.toContain("asha_secret");
  });
});
