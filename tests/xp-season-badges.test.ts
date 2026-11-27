/**
 * XP_SEASONS_PLAN.md phase X5: season badges and a learner's season XP, read
 * from the X3 summaries and the X4 archives (src/db/queries/analytics.ts),
 * plus migration 0034's learner-first archive indexes. Real migrated SQLite;
 * seasons are closed by the real close job, in the past (see
 * tests/xp-season-close.test.ts for why).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./db/queries/fixture";
import { parseSeasonId } from "@/lib/xp/seasons";

vi.mock("server-only", () => ({}));
const fixture = queryFixture("season-badges");
const db = fixture.sqlite;
const job = await import("@/jobs/season-close");
const analytics = await import("@/db/queries/analytics");
const writer = await import("@/lib/xp/ledger");
const users = await import("@/db/queries/users");
afterAll(() => fixture.close());

const IN_DEPTH = "python-in-depth-v1";
const FOUNDATIONS = "python-foundations-v1";
const HOUR = 3_600_000;
const BIG = "2025-S1";
const SMALL = "2025-S2";
let nextUser = 500;
let nextKey = 0;

function addUser(): number {
  const id = nextUser++;
  db.prepare("INSERT INTO users (id,email,username,name,password_hash,role,active,created_at) VALUES (?,?,?,?,'h','learner',1,?)")
    .run(id, `b${id}@example.invalid`, `b${id}`, `Learner ${id}`, Date.UTC(2024, 0, 1));
  return id;
}
async function award(userId: number, amount: number, seasonId: string, courseId: string = IN_DEPTH) {
  const targetId = `t${nextKey++}`;
  const at = parseSeasonId(seasonId)!.startsAt + HOUR + nextKey;
  return writer.awardXp({ userId, amount, at, courseId, source: "quiz", targetId, key: `badge:${userId}:${targetId}` });
}
const close = (seasonId: string) => job.closeSeason(seasonId, parseSeasonId(seasonId)!.endsAt + job.SEASON_CLOSE_GRACE_MS);
const plan = (sql: string, ...args: unknown[]) =>
  (db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...args) as Array<{ detail: string }>).map((row) => row.detail).join("\n");

// 120 learners on the In Depth board of BIG: ranks 1..120 by XP, so the top 10%
// line is rank 12. Learner `ranked[i]` finishes at rank i + 1.
const ranked: number[] = [];
let small: { first: number; fourth: number; sixth: number };

beforeAll(async () => {
  for (let i = 0; i < 120; i += 1) {
    const id = addUser();
    ranked.push(id);
    await award(id, 1000 - i, BIG);
  }
  // A second course board in BIG for the champion, so one season yields two badges.
  await award(ranked[0], 5, BIG, FOUNDATIONS);

  const ids = Array.from({ length: 6 }, () => addUser());
  for (const [index, id] of ids.entries()) await award(id, 60 - index * 5, SMALL);
  small = { first: ids[0], fourth: ids[3], sixth: ids[5] };

  expect((await close(BIG)).status).toBe("closed");
  expect((await close(SMALL)).status).toBe("closed");
});

describe("season badges", () => {
  it("gives the top 3, the top 10 and the top 10% of each course board, one per board", async () => {
    const tiers = async (id: number) => (await analytics.seasonBadgesForUser(id)).map((badge) => [badge.seasonId, badge.courseId, badge.tier, badge.rank]);
    // Same season and rank: ordered by course id.
    expect(await tiers(ranked[0])).toEqual([
      [BIG, FOUNDATIONS, "top3", 1],
      [BIG, IN_DEPTH, "top3", 1],
    ]);
    expect(await tiers(ranked[2])).toEqual([[BIG, IN_DEPTH, "top3", 3]]);
    expect(await tiers(ranked[3])).toEqual([[BIG, IN_DEPTH, "top10", 4]]);
    expect(await tiers(ranked[9])).toEqual([[BIG, IN_DEPTH, "top10", 10]]);
    expect(await tiers(ranked[11])).toEqual([[BIG, IN_DEPTH, "top10pct", 12]]);
    expect(await tiers(ranked[12])).toEqual([]);
    expect(await tiers(ranked[119])).toEqual([]);
  });

  it("reports the board size as its highest final rank", async () => {
    const [badge] = await analytics.seasonBadgesForUser(ranked[11]);
    expect(badge).toMatchObject({ entrants: 120, tier: "top10pct" });
    const [smallBadge] = await analytics.seasonBadgesForUser(small.first);
    expect(smallBadge).toMatchObject({ seasonId: SMALL, entrants: 6, tier: "top3" });
    // Rank 4 and 6 of 6 are inside the top 10.
    expect((await analytics.seasonBadgesForUser(small.sixth)).map((b) => b.tier)).toEqual(["top10"]);
  });

  it("gives no badge for an open season", async () => {
    const id = addUser();
    await award(id, 999, "2026-S3"); // never closed here
    expect(await analytics.seasonBadgesForUser(id)).toEqual([]);
  });

  it("hides badges while a learner is excluded from the board, and erasure removes them", async () => {
    db.prepare("UPDATE user_learning_stats SET included = 0 WHERE user_id = ?").run(small.fourth);
    expect(await analytics.seasonBadgesForUser(small.fourth)).toEqual([]);
    db.prepare("UPDATE user_learning_stats SET included = 1 WHERE user_id = ?").run(small.fourth);
    expect((await analytics.seasonBadgesForUser(small.fourth)).map((b) => b.tier)).toEqual(["top10"]);

    await users.deleteUser(small.fourth);
    expect(await analytics.seasonBadgesForUser(small.fourth)).toEqual([]);
    expect(db.prepare("SELECT COUNT(*) AS n FROM season_course_archive WHERE user_id = ?").get(small.fourth)).toEqual({ n: 0 });
  });

  it("rejects malformed learner ids", async () => {
    for (const id of [0, -1, 1.5, Number.NaN]) expect(await analytics.seasonBadgesForUser(id)).toEqual([]);
  });

  it("reads a learner's archive rows through 0034's index and the board size through the rank index", () => {
    const learner = plan("SELECT season_id, course_id, rank FROM season_course_archive WHERE user_id = ?", ranked[0]);
    expect(learner).toMatch(/season_course_archive_user/);
    expect(plan("SELECT MAX(rank) FROM season_course_archive WHERE season_id = ? AND course_id = ?", BIG, IN_DEPTH)).toMatch(/season_course_archive_rank/);
    expect(plan("SELECT season_id, rank FROM season_archive WHERE user_id = ?", ranked[0])).toMatch(/season_archive_user/);
  });
});

describe("season XP for a learner", () => {
  it("reads the overall and per-course season XP, open or closed", async () => {
    expect(await analytics.seasonXpForUser(ranked[0], { seasonId: BIG, courseId: null })).toBe(1005);
    expect(await analytics.seasonXpForUser(ranked[0], { seasonId: BIG, courseId: IN_DEPTH })).toBe(1000);
    expect(await analytics.seasonXpForUser(ranked[0], { seasonId: BIG, courseId: FOUNDATIONS })).toBe(5);
    expect(await analytics.seasonXpForUser(ranked[0], { seasonId: SMALL, courseId: null })).toBe(0);
  });

  it("is 0 for an unknown board or learner", async () => {
    expect(await analytics.seasonXpForUser(ranked[0], { seasonId: "2025-S9", courseId: null })).toBe(0);
    expect(await analytics.seasonXpForUser(ranked[0], { seasonId: BIG, courseId: "no-such-course" })).toBe(0);
    expect(await analytics.seasonXpForUser(0, { seasonId: BIG, courseId: null })).toBe(0);
  });
});
