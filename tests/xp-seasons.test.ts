/**
 * XP_SEASONS_PLAN.md phase X3: the season calendar (src/lib/xp/seasons.ts),
 * the season summaries derived from the XP ledger (migration 0032) and the
 * season leaderboard queries (src/db/queries/analytics.ts). Real migrated
 * SQLite, no mocks of the database.
 */
import { readFileSync } from "node:fs";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { migrationFiles } from "../script/migrations";
import { queryFixture } from "./db/queries/fixture";
import {
  currentSeason, isSeasonId, nextSeason, parseSeasonId, previousSeason, recentSeasons,
  seasonAt, seasonHasEnded, seasonIdAt, seasonLabel,
} from "@/lib/xp/seasons";

vi.mock("server-only", () => ({}));
const fixture = queryFixture("seasons");
const db = fixture.sqlite;
const analytics = await import("@/db/queries/analytics");
const writer = await import("@/lib/xp/ledger");
const users = await import("@/db/queries/users");
afterAll(() => fixture.close());

const IN_DEPTH = "python-in-depth-v1";
const FOUNDATIONS = "python-foundations-v1";
let nextUser = 100;
let nextKey = 0;

function addUser(name = "Learner", target: Database.Database = db): number {
  const id = nextUser++;
  target.prepare("INSERT INTO users (id,email,username,name,password_hash,role,active,created_at) VALUES (?,?,?,?,'h','learner',1,?)")
    .run(id, `s${id}@example.invalid`, `s${id}`, name, Date.UTC(2027, 0, 1));
  return id;
}
async function award(userId: number, amount: number, at: number, courseId: string | null = IN_DEPTH, source: "quiz" | "lesson" = "quiz") {
  const targetId = `t${nextKey++}`;
  return writer.awardXp({ userId, amount, at, courseId, source, targetId, key: `test:${userId}:${targetId}` });
}
type Summary = { season_id: string; course_id?: string; xp: number; lessons_completed: number; reached_at: number };
const courseRows = (id: number) => db.prepare("SELECT season_id, course_id, xp, lessons_completed, reached_at FROM user_season_course_xp WHERE user_id = ? ORDER BY season_id, course_id").all(id) as Summary[];
const overallRows = (id: number) => db.prepare("SELECT season_id, xp, lessons_completed, reached_at FROM user_season_xp WHERE user_id = ? ORDER BY season_id").all(id) as Summary[];

describe("season calendar", () => {
  it("splits each UTC year into three four-month seasons with half-open bounds", () => {
    expect(seasonIdAt(Date.UTC(2027, 0, 1))).toBe("2027-S1");
    expect(seasonIdAt(Date.UTC(2027, 4, 1) - 1)).toBe("2027-S1");
    expect(seasonIdAt(Date.UTC(2027, 4, 1))).toBe("2027-S2");
    expect(seasonIdAt(Date.UTC(2027, 8, 1) - 1)).toBe("2027-S2");
    expect(seasonIdAt(Date.UTC(2027, 8, 1))).toBe("2027-S3");
    expect(seasonIdAt(Date.UTC(2028, 0, 1) - 1)).toBe("2027-S3");
    const s2 = seasonAt(Date.UTC(2027, 5, 15));
    expect(s2).toEqual({ id: "2027-S2", year: 2027, index: 2, startsAt: Date.UTC(2027, 4, 1), endsAt: Date.UTC(2027, 8, 1) });
    expect(currentSeason(Date.UTC(2026, 10, 25)).id).toBe("2026-S3");
  });

  it("labels seasons as the plan displays them", () => {
    expect(seasonLabel(parseSeasonId("2027-S1")!)).toBe("2027 Season 1 (Jan to Apr)");
    expect(seasonLabel(parseSeasonId("2027-S2")!)).toBe("2027 Season 2 (May to Aug)");
    expect(seasonLabel(parseSeasonId("2027-S3")!)).toBe("2027 Season 3 (Sep to Dec)");
  });

  it("parses only strict season ids", () => {
    expect(parseSeasonId("2027-S3")?.startsAt).toBe(Date.UTC(2027, 8, 1));
    for (const bad of ["2027-S4", "2027-S0", "2027-s1", " 2027-S1", "2027-S1 ", "27-S1", "1969-S3", "2027S1", "", null, 2027, undefined]) {
      expect(parseSeasonId(bad)).toBeNull();
      expect(isSeasonId(bad)).toBe(false);
    }
  });

  it("steps across year boundaries and bounds the picker list", () => {
    expect(previousSeason(parseSeasonId("2027-S1")!)?.id).toBe("2026-S3");
    expect(nextSeason(parseSeasonId("2026-S3")!)?.id).toBe("2027-S1");
    expect(nextSeason(parseSeasonId("9999-S3")!)).toBeNull();
    const now = Date.UTC(2027, 5, 1);
    expect(recentSeasons(now, 4).map((season) => season.id)).toEqual(["2027-S2", "2027-S1", "2026-S3", "2026-S2"]);
    expect(recentSeasons(now, 10, parseSeasonId("2026-S3")!).map((season) => season.id)).toEqual(["2027-S2", "2027-S1", "2026-S3"]);
    expect(recentSeasons(now, 1000)).toHaveLength(30);
    expect(recentSeasons(now, 0)).toHaveLength(1);
    expect(seasonHasEnded(parseSeasonId("2027-S1")!, Date.UTC(2027, 4, 1) - 1)).toBe(false);
    expect(seasonHasEnded(parseSeasonId("2027-S1")!, Date.UTC(2027, 4, 1))).toBe(true);
    expect(() => seasonAt(Number.NaN)).toThrow(RangeError);
  });

  it("agrees with the ledger's generated season_id at every boundary", async () => {
    const id = addUser();
    const stamps: number[] = [];
    for (let year = 2026; year <= 2029; year += 1) {
      for (let month = 0; month < 12; month += 1) {
        const start = Date.UTC(year, month, 1);
        stamps.push(start - 1, start, start + 1, start + 43_200_000);
      }
    }
    for (const at of stamps) {
      const key = `cal:${id}:${at}`;
      await writer.awardXp({ userId: id, amount: 1, at, courseId: IN_DEPTH, source: "quiz", targetId: String(at), key });
      const row = db.prepare("SELECT season_id FROM xp_ledger WHERE idempotency_key = ?").get(key) as { season_id: string };
      expect(row.season_id, new Date(at).toISOString()).toBe(seasonIdAt(at));
    }
  });
});

describe("migration 0032 season summaries", () => {
  it("adds each award to its season, per course and overall", async () => {
    const id = addUser();
    const at = Date.UTC(2027, 4, 10, 12);
    await writer.awardXp({ userId: id, amount: 5, at, courseId: IN_DEPTH, source: "lesson", targetId: "for-loop", key: writer.xpKeys.once("lesson", id, "for-loop") });
    await award(id, 8, at + 1000);
    await award(id, 40, at + 2000, FOUNDATIONS);
    await award(id, 6, Date.UTC(2027, 8, 2));

    expect(courseRows(id)).toEqual([
      { season_id: "2027-S2", course_id: FOUNDATIONS, xp: 40, lessons_completed: 0, reached_at: at + 2000 },
      { season_id: "2027-S2", course_id: IN_DEPTH, xp: 13, lessons_completed: 1, reached_at: at + 1000 },
      { season_id: "2027-S3", course_id: IN_DEPTH, xp: 6, lessons_completed: 0, reached_at: Date.UTC(2027, 8, 2) },
    ]);
    expect(overallRows(id)).toEqual([
      { season_id: "2027-S2", xp: 53, lessons_completed: 1, reached_at: at + 2000 },
      { season_id: "2027-S3", xp: 6, lessons_completed: 0, reached_at: Date.UTC(2027, 8, 2) },
    ]);
  });

  it("counts an award without a course on the overall board only", async () => {
    const id = addUser();
    await award(id, 9, Date.UTC(2027, 4, 11), null);
    expect(courseRows(id)).toEqual([]);
    expect(overallRows(id)).toEqual([{ season_id: "2027-S2", xp: 9, lessons_completed: 0, reached_at: Date.UTC(2027, 4, 11) }]);
  });

  it("adds nothing on a replayed award", async () => {
    const id = addUser();
    const once = { userId: id, amount: 40, at: Date.UTC(2027, 4, 12), courseId: IN_DEPTH, source: "module_exam" as const, targetId: "basics", key: writer.xpKeys.once("module_exam", id, "basics") };
    expect(await writer.awardXp(once)).toBe(40);
    expect(await writer.awardXp(once)).toBe(0);
    expect(overallRows(id)).toEqual([{ season_id: "2027-S2", xp: 40, lessons_completed: 0, reached_at: Date.UTC(2027, 4, 12) }]);
  });

  it("keeps every summary equal to its ledger rows", () => {
    const drift = db.prepare(`
      SELECT 'course' AS kind, s.user_id FROM user_season_course_xp s
      WHERE (s.xp, s.lessons_completed, s.reached_at) IS NOT (
        SELECT SUM(amount), SUM(source = 'lesson'), MAX(created_at) FROM xp_ledger l
        WHERE l.user_id = s.user_id AND l.season_id = s.season_id AND l.course_id = s.course_id)
      UNION ALL
      SELECT 'overall', s.user_id FROM user_season_xp s
      WHERE (s.xp, s.lessons_completed, s.reached_at) IS NOT (
        SELECT SUM(amount), SUM(source = 'lesson'), MAX(created_at) FROM xp_ledger l
        WHERE l.user_id = s.user_id AND l.season_id = s.season_id)
      UNION ALL
      SELECT 'missing', l.user_id FROM xp_ledger l WHERE l.season_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM user_season_xp s WHERE s.user_id = l.user_id AND s.season_id = l.season_id)`).all();
    expect(drift).toEqual([]);
    expect((db.prepare("SELECT COUNT(*) AS n FROM user_season_xp").get() as { n: number }).n).toBeGreaterThan(0);
  });

  it("refuses any write that does not come from a ledger award", async () => {
    const id = addUser();
    await award(id, 10, Date.UTC(2027, 4, 13));
    const refused = /season_xp_changes_only_through_ledger/;
    expect(() => db.prepare("UPDATE user_season_xp SET xp = xp + 1 WHERE user_id = ?").run(id)).toThrow(refused);
    expect(() => db.prepare("UPDATE user_season_course_xp SET lessons_completed = 3 WHERE user_id = ?").run(id)).toThrow(refused);
    expect(() => db.prepare("UPDATE user_season_course_xp SET reached_at = 1 WHERE user_id = ?").run(id)).toThrow(refused);
    expect(() => db.prepare("UPDATE user_season_xp SET season_id = '2027-S1' WHERE user_id = ?").run(id)).toThrow(refused);
    expect(() => db.prepare("UPDATE user_season_course_xp SET course_id = ? WHERE user_id = ?").run(FOUNDATIONS, id)).toThrow(refused);
    expect(() => db.prepare("INSERT INTO user_season_xp VALUES (?, '2027-S1', 50, 0, 1)").run(id)).toThrow(refused);
    expect(() => db.prepare("INSERT INTO user_season_course_xp VALUES (?, '2027-S1', ?, 0, 2, 1)").run(id, IN_DEPTH)).toThrow(refused);
    expect(() => db.prepare("DELETE FROM user_season_xp WHERE user_id = ?").run(id)).toThrow(refused);
    expect(() => db.prepare("DELETE FROM user_season_course_xp WHERE user_id = ?").run(id)).toThrow(refused);
    expect(() => db.prepare("INSERT INTO user_season_xp VALUES (?, '2027-S4', 0, 0, 1)").run(id)).toThrow(/CHECK/);
    expect(overallRows(id)).toEqual([{ season_id: "2027-S2", xp: 10, lessons_completed: 0, reached_at: Date.UTC(2027, 4, 13) }]);
  });

  it("does not let a stray empty row block or distort the next award", async () => {
    const id = addUser();
    db.prepare("INSERT INTO user_season_xp VALUES (?, '2027-S3', 0, 0, 99999999999999)").run(id);
    expect(await award(id, 4, Date.UTC(2027, 9, 1))).toBe(4);
    expect(overallRows(id)).toEqual([{ season_id: "2027-S3", xp: 4, lessons_completed: 0, reached_at: Date.UTC(2027, 9, 1) }]);
  });

  it("summarises ledger rows written before the migration once", () => {
    const older = new Database(":memory:");
    older.pragma("foreign_keys = ON");
    try {
      for (const file of migrationFiles()) {
        if (file >= "0032_") break;
        older.exec(readFileSync(`migrations/${file}`, "utf8"));
      }
      const learner = addUser("Older", older);
      const insert = older.prepare("INSERT INTO xp_ledger(user_id, amount, source, target_id, course_id, idempotency_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
      insert.run(learner, 5, "lesson", "a", IN_DEPTH, "lesson:a", Date.UTC(2026, 10, 1));
      insert.run(learner, 8, "quiz", "a", IN_DEPTH, "attempt:a", Date.UTC(2026, 10, 2));
      insert.run(learner, 3, "quiz", "b", null, "attempt:b", Date.UTC(2026, 10, 3));
      insert.run(learner, 40, "module_exam", "m", FOUNDATIONS, "module_exam:m", Date.UTC(2027, 0, 5));

      older.exec(readFileSync("migrations/0032_season_summaries.sql", "utf8"));

      expect(older.prepare("SELECT season_id, course_id, xp, lessons_completed, reached_at FROM user_season_course_xp WHERE user_id = ? ORDER BY season_id").all(learner)).toEqual([
        { season_id: "2026-S3", course_id: IN_DEPTH, xp: 13, lessons_completed: 1, reached_at: Date.UTC(2026, 10, 2) },
        { season_id: "2027-S1", course_id: FOUNDATIONS, xp: 40, lessons_completed: 0, reached_at: Date.UTC(2027, 0, 5) },
      ]);
      expect(older.prepare("SELECT season_id, xp, lessons_completed, reached_at FROM user_season_xp WHERE user_id = ? ORDER BY season_id").all(learner)).toEqual([
        { season_id: "2026-S3", xp: 16, lessons_completed: 1, reached_at: Date.UTC(2026, 10, 3) },
        { season_id: "2027-S1", xp: 40, lessons_completed: 0, reached_at: Date.UTC(2027, 0, 5) },
      ]);
      // Legacy totals belong to no season.
      expect(older.prepare("SELECT COUNT(*) AS n FROM user_season_xp WHERE season_id IS NULL").get()).toEqual({ n: 0 });
      // The next award after the migration lands on top of the backfill.
      insert.run(learner, 2, "quiz", "c", IN_DEPTH, "attempt:c", Date.UTC(2026, 11, 1));
      expect(older.prepare("SELECT xp FROM user_season_course_xp WHERE user_id = ? AND season_id = '2026-S3'").get(learner)).toEqual({ xp: 15 });
    } finally {
      older.close();
    }
  });

  it("removes a learner's season rows through the users cascade", async () => {
    const id = addUser();
    await award(id, 7, Date.UTC(2027, 4, 14));
    await users.deleteUser(id);
    expect(overallRows(id)).toEqual([]);
    expect(courseRows(id)).toEqual([]);
    expect(db.pragma("foreign_key_check")).toEqual([]);
  });
});

describe("season leaderboards", () => {
  // Each test uses its own season so boards and frozen snapshots never mix.
  const S = (year: number, index: 1 | 2 | 3) => ({ id: `${year}-S${index}`, at: Date.UTC(year, (index - 1) * 4, 2) });

  it("ranks by season XP, then lessons that season, then the earliest to reach it, then user id", async () => {
    const season = S(2030, 1);
    const [top, moreLessons, early, late, tieA, tieB] = Array.from({ length: 6 }, () => addUser());
    await award(top, 50, season.at);
    await award(moreLessons, 10, season.at, IN_DEPTH, "lesson");
    await award(moreLessons, 20, season.at + 10);
    await award(early, 30, season.at + 20);
    await award(late, 30, season.at + 30);
    await award(tieA, 30, season.at + 40);
    await award(tieB, 30, season.at + 40);

    const rows = await analytics.seasonLeaderboard({ seasonId: season.id, courseId: IN_DEPTH });
    expect(rows.map((row) => row.userId)).toEqual([top, moreLessons, early, late, tieA, tieB]);
    expect(rows.map((row) => row.position)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rows[1]).toMatchObject({ xp: 30, lessonsCompleted: 1, reachedAt: season.at + 10, name: "Learner" });
    for (const row of rows) expect(await analytics.seasonRankForUser(row.userId, { seasonId: season.id, courseId: IN_DEPTH })).toBe(row.position);
    expect(await analytics.seasonLeaderboard({ seasonId: season.id, courseId: IN_DEPTH }, 2)).toHaveLength(2);
  });

  it("keeps courses and seasons apart, with an overall board across courses", async () => {
    const season = S(2030, 2);
    const a = addUser();
    const b = addUser();
    await award(a, 40, season.at, IN_DEPTH);
    await award(b, 25, season.at, FOUNDATIONS);
    await award(b, 25, season.at + 1, IN_DEPTH);
    await award(a, 500, Date.UTC(2030, 8, 2), IN_DEPTH);

    expect((await analytics.seasonLeaderboard({ seasonId: season.id, courseId: IN_DEPTH })).map((row) => [row.userId, row.xp])).toEqual([[a, 40], [b, 25]]);
    expect((await analytics.seasonLeaderboard({ seasonId: season.id, courseId: FOUNDATIONS })).map((row) => [row.userId, row.xp])).toEqual([[b, 25]]);
    expect((await analytics.seasonLeaderboard({ seasonId: season.id, courseId: null })).map((row) => [row.userId, row.xp])).toEqual([[b, 50], [a, 40]]);
    expect(await analytics.seasonRankForUser(a, { seasonId: season.id, courseId: null })).toBe(2);
    expect(await analytics.seasonRankForUser(a, { seasonId: season.id, courseId: FOUNDATIONS })).toBeNull();
  });

  it("returns nothing for an unknown season or course", async () => {
    const id = addUser();
    await award(id, 5, S(2030, 3).at);
    for (const board of [
      { seasonId: "2030-S4", courseId: IN_DEPTH },
      { seasonId: "2030-S3; DROP TABLE users", courseId: null },
      { seasonId: "2030-S3", courseId: "no-such-course" },
    ]) {
      expect(await analytics.seasonLeaderboard(board)).toEqual([]);
      expect(await analytics.seasonRankForUser(id, board)).toBeNull();
      expect((await analytics.seasonLeaderboardSnapshot(board)).rows).toEqual([]);
    }
    expect(await analytics.seasonRankForUser(0, { seasonId: "2030-S3", courseId: null })).toBeNull();
  });

  it("drops excluded learners at once and counts everyone eligible for rank", async () => {
    const season = S(2031, 1);
    const ids = Array.from({ length: 25 }, () => addUser());
    for (const [index, id] of ids.entries()) await award(id, 100 - index, season.at);
    const board = { seasonId: season.id, courseId: IN_DEPTH };
    expect(await analytics.seasonRankForUser(ids[24], board)).toBe(25);

    db.prepare("UPDATE user_learning_stats SET included = 0 WHERE user_id = ?").run(ids[0]);
    expect((await analytics.seasonLeaderboard(board)).some((row) => row.userId === ids[0])).toBe(false);
    expect(await analytics.seasonRankForUser(ids[0], board)).toBeNull();
    expect(await analytics.seasonRankForUser(ids[24], board)).toBe(24);
  });

  it("gives no rank number below the stored 100, even after a removal shortens the list", async () => {
    const season = S(2032, 1);
    const board = { seasonId: season.id, courseId: IN_DEPTH };
    const ids = Array.from({ length: 102 }, () => addUser());
    for (const [index, id] of ids.entries()) await award(id, 300 - index, season.at);
    const now = Date.UTC(2032, 2, 1, 9);
    expect(await analytics.seasonRankForUser(ids[99], board, now)).toBe(100);
    expect(await analytics.boardStanding(ids[101], board, now)).toEqual({ rank: null, xp: 199, toTop: 3 });
    db.prepare("UPDATE user_learning_stats SET included = 0 WHERE user_id = ?").run(ids[0]);
    // The stored list is 99 long now, but learners below it still exist.
    expect(await analytics.seasonRankForUser(ids[99], board, now)).toBe(99);
    expect(await analytics.seasonRankForUser(ids[101], board, now)).toBeNull();
    // A learner who climbs past a stored learner is placed at once.
    await award(ids[101], 52, season.at + 1);
    expect(await analytics.seasonRankForUser(ids[101], board, now)).toBe(50);
  });

  it("stores each board per hour, with renames, exclusion and erasure applied to it at once", async () => {
    const season = S(2031, 2);
    const board = { seasonId: season.id, courseId: IN_DEPTH };
    const ids = Array.from({ length: 22 }, () => addUser());
    for (const [index, id] of ids.entries()) await award(id, 200 - index, season.at);
    const now = Date.UTC(2031, 5, 1, 9, 30);

    const first = await analytics.seasonLeaderboardSnapshot(board, now);
    expect(first.rows).toHaveLength(analytics.LEADERBOARD_TOP);
    expect(first.updatedAt).toBe(Date.UTC(2031, 5, 1, 9));
    expect(first.nextRefreshAt).toBe(Date.UTC(2031, 5, 1, 10));
    expect(first.msUntilRefresh).toBe(Date.UTC(2031, 5, 1, 10) - now);

    // A new award inside the hour does not reorder the stored board; the triggers edit it in place.
    await award(ids[21], 1000, season.at + 1);
    db.prepare("UPDATE user_learning_stats SET name = 'Renamed' WHERE user_id = ?").run(ids[1]);
    db.prepare("UPDATE user_learning_stats SET included = 0 WHERE user_id = ?").run(ids[2]);
    await users.deleteUser(ids[3]);
    const same = await analytics.seasonLeaderboardSnapshot(board, now + 60_000);
    // The board stores 100 deep, so learners below move up into the shown 20.
    expect(same.rows.map((row) => row.userId)).toEqual(ids.filter((id) => id !== ids[2] && id !== ids[3]).slice(0, analytics.LEADERBOARD_TOP));
    expect(same.rows.find((row) => row.userId === ids[21])?.xp).toBe(179);
    expect(same.rows.find((row) => row.userId === ids[1])?.name).toBe("Renamed");

    // The next window reads the board again.
    const next = await analytics.seasonLeaderboardSnapshot(board, now + analytics.LEADERBOARD_REFRESH_MS);
    expect(next.rows[0]).toMatchObject({ userId: ids[21], xp: 1179, position: 1 });

    // Another course has its own snapshot.
    expect((await analytics.seasonLeaderboardSnapshot({ seasonId: season.id, courseId: FOUNDATIONS }, now)).rows).toEqual([]);
  });

  it("reads boards and ranks on primary, never a read replica", async () => {
    const season = S(2031, 3);
    const id = addUser();
    await award(id, 5, season.at);
    const client = await import("@/db/client");
    const primaryAll = vi.spyOn(client, "rawAll");
    const primaryGet = vi.spyOn(client, "rawGet");
    const replicaAll = vi.spyOn(client, "rawReadAll");
    const replicaGet = vi.spyOn(client, "rawReadGet");
    try {
      const board = { seasonId: season.id, courseId: null };
      expect((await analytics.seasonLeaderboard(board)).map((row) => row.userId)).toEqual([id]);
      expect(await analytics.seasonRankForUser(id, board)).toBe(1);
      expect((await analytics.seasonLeaderboardSnapshot(board)).rows.map((row) => row.userId)).toEqual([id]);
      expect(primaryAll).toHaveBeenCalled();
      expect(primaryGet).toHaveBeenCalled();
      expect(replicaAll).not.toHaveBeenCalled();
      expect(replicaGet).not.toHaveBeenCalled();
    } finally {
      primaryAll.mockRestore(); primaryGet.mockRestore();
      replicaAll.mockRestore(); replicaGet.mockRestore();
    }
  });

  it("reads boards in rank-index order without a sort, and guards through the season index", () => {
    const plan = (sql: string, ...params: unknown[]) =>
      (db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...params) as { detail: string }[]).map((row) => row.detail).join(" | ");
    const course = plan(`SELECT s.user_id FROM user_season_course_xp s JOIN user_learning_stats u ON u.user_id = s.user_id
      WHERE s.season_id = ? AND s.course_id = ? AND s.xp > 0 AND u.eligible = 1
      ORDER BY s.xp DESC, s.lessons_completed DESC, s.reached_at, s.user_id LIMIT ?`, "2031-S1", IN_DEPTH, 20);
    expect(course).toContain("season_course_rank");
    expect(course).not.toContain("TEMP B-TREE");
    const overall = plan(`SELECT s.user_id FROM user_season_xp s JOIN user_learning_stats u ON u.user_id = s.user_id
      WHERE s.season_id = ? AND s.xp > 0 AND u.eligible = 1
      ORDER BY s.xp DESC, s.lessons_completed DESC, s.reached_at, s.user_id LIMIT ?`, "2031-S1", 20);
    expect(overall).toContain("season_rank");
    expect(overall).not.toContain("TEMP B-TREE");
    expect(plan("SELECT SUM(amount), SUM(source = 'lesson'), MAX(created_at) FROM xp_ledger WHERE user_id = ? AND season_id = ? AND course_id = ?", 1, "2031-S1", IN_DEPTH))
      .toContain("xp_ledger_user_season");
  });
});
