import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";
import { ALL_COURSES, seasonAt } from "../src/lib/seasons";

process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-seasons-")), "test.db");
vi.mock("server-only", () => ({}));

describe("season calendar (UTC)", () => {
  it("puts everything before 2027 in the launch Season 0", () => {
    expect(seasonAt(Date.UTC(2026, 10, 7)).id).toBe("2026-S0");
    expect(seasonAt(Date.UTC(2026, 11, 31, 23, 59, 59, 999)).id).toBe("2026-S0");
    expect(seasonAt(Date.UTC(2026, 11, 31, 23, 59, 59, 999)).endsAt).toBe(Date.UTC(2027, 0, 1));
  });

  it("starts Season 1 on 1 January 2027 and splits each year into three four-month seasons", () => {
    expect(seasonAt(Date.UTC(2027, 0, 1)).id).toBe("2027-S1");
    expect(seasonAt(Date.UTC(2027, 3, 30, 23, 59)).id).toBe("2027-S1");
    expect(seasonAt(Date.UTC(2027, 4, 1)).id).toBe("2027-S2");
    expect(seasonAt(Date.UTC(2027, 7, 31, 23, 59)).id).toBe("2027-S2");
    expect(seasonAt(Date.UTC(2027, 8, 1)).id).toBe("2027-S3");
    expect(seasonAt(Date.UTC(2027, 11, 31, 23, 59)).id).toBe("2027-S3");
    expect(seasonAt(Date.UTC(2028, 0, 1)).id).toBe("2028-S1");
  });

  it("reports the first millisecond of the next season as endsAt", () => {
    expect(seasonAt(Date.UTC(2027, 1, 1)).endsAt).toBe(Date.UTC(2027, 4, 1));
    expect(seasonAt(Date.UTC(2027, 9, 1)).endsAt).toBe(Date.UTC(2028, 0, 1));
  });
});

describe("season leaderboards", () => {
  let sqlite: Database.Database;
  let analytics: typeof import("../src/db/queries/analytics");
  const now = Date.UTC(2026, 10, 7);
  const season = "2026-S0";

  function addUser(id: number, name: string) {
    sqlite
      .prepare("INSERT INTO users (id,email,username,name,password_hash,role,active,created_at) VALUES (?,?,?,?,'h','learner',1,?)")
      .run(id, `u${id}@example.invalid`, `u${id}`, name, now);
  }
  function award(userId: number, amount: number, key: string, course: string, source = "lesson", at = now) {
    sqlite
      .prepare("INSERT INTO xp_ledger (user_id,amount,source,target_id,course_id,season_id,idempotency_key,created_at) VALUES (?,?,?,'t',?,?,?,?)")
      .run(userId, amount, source, course, season, key, at);
  }

  beforeAll(async () => {
    sqlite = new Database(process.env.PYLABS_DB);
    applyLocalMigrations(sqlite);
    addUser(1, "Ada");
    addUser(2, "Bo");
    addUser(3, "Cy");
    award(1, 5, "l1", "python");
    award(1, 5, "l2", "python");
    award(2, 10, "l3", "python", "lesson", now + 1);
    award(2, 40, "e1", "web", "exam_pass");
    award(3, 5, "l4", "web");
    analytics = await import("../src/db/queries/analytics");
  });
  afterAll(() => sqlite.close());

  it("ranks a course board by season XP, then lessons, then who reached it first", async () => {
    const board = await analytics.seasonLeaderboard(season, "python");
    expect(board.map((row) => [row.position, row.userId, row.xp])).toEqual([[1, 1, 10], [2, 2, 10]]);
    expect(board[0].lessonsCompleted).toBe(2);
  });

  it("sums every course on the overall board", async () => {
    const board = await analytics.seasonLeaderboard(season, ALL_COURSES);
    expect(board.map((row) => [row.userId, row.xp])).toEqual([[2, 50], [1, 10], [3, 5]]);
  });

  it("keeps lifetime XP separate from each season board", async () => {
    expect(await analytics.seasonLeaderboard("2027-S1", ALL_COURSES)).toEqual([]);
    expect((sqlite.prepare("SELECT xp FROM user_learning_stats WHERE user_id = 2").get() as { xp: number }).xp).toBe(50);
  });

  it("computes a live season rank and returns null for a learner with no season XP", async () => {
    expect(await analytics.seasonRankForUser(2, season, ALL_COURSES)).toBe(1);
    expect(await analytics.seasonRankForUser(3, season, ALL_COURSES)).toBe(3);
    expect(await analytics.seasonRankForUser(3, season, "python")).toBeNull();
  });

  it("drops an ineligible learner from the board and from ranks", async () => {
    sqlite.prepare("INSERT INTO leaderboard_overrides (user_id, included, updated_at) VALUES (2, 0, 1)").run();
    try {
      const board = await analytics.seasonLeaderboard(season, ALL_COURSES);
      expect(board.map((row) => row.userId)).toEqual([1, 3]);
      expect(await analytics.seasonRankForUser(2, season, ALL_COURSES)).toBeNull();
      expect(await analytics.seasonRankForUser(1, season, ALL_COURSES)).toBe(1);
    } finally {
      sqlite.prepare("DELETE FROM leaderboard_overrides WHERE user_id = 2").run();
    }
  });

  it("uses an index for the board read without a temp sort", () => {
    const plan = sqlite
      .prepare("EXPLAIN QUERY PLAN SELECT user_id FROM user_season_course_xp WHERE season_id='s' AND course_id='*' AND xp>0 ORDER BY xp DESC, lessons_completed DESC, reached_at, user_id LIMIT 50")
      .all() as { detail: string }[];
    expect(plan.some((row) => row.detail.includes("user_season_course_rank"))).toBe(true);
    expect(plan.some((row) => row.detail.includes("TEMP B-TREE"))).toBe(false);
  });
});
