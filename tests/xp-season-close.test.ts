/**
 * XP_SEASONS_PLAN.md phase X4: the season close job (src/jobs/season-close.ts),
 * the calendar, archive tables and guards of migration 0033, and the archive
 * reads in src/db/queries/analytics.ts. Real migrated SQLite, no mocks of the
 * database.
 *
 * Migration 0033 checks the database clock: a season can be closed, and its
 * archive written, only after it has really ended. So every season closed
 * here is in the past (2023 to 2026-S2); `now` passed to the job only moves
 * its own calendar decisions (grace, catch-up, overdue).
 */
import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./db/queries/fixture";
import { parseSeasonId } from "@/lib/xp/seasons";

vi.mock("server-only", () => ({}));
const fixture = queryFixture("season-close");
const db = fixture.sqlite;
const job = await import("@/jobs/season-close");
const analytics = await import("@/db/queries/analytics");
const writer = await import("@/lib/xp/ledger");
const users = await import("@/db/queries/users");
afterAll(() => fixture.close());

const IN_DEPTH = "python-in-depth-v1";
const FOUNDATIONS = "python-foundations-v1";
const HOUR = 3_600_000;
let nextUser = 100;
let nextKey = 0;

function addUser(name = "Learner"): number {
  const id = nextUser++;
  db.prepare("INSERT INTO users (id,email,username,name,password_hash,role,active,created_at) VALUES (?,?,?,?,'h','learner',1,?)")
    .run(id, `c${id}@example.invalid`, `c${id}`, name, Date.UTC(2023, 0, 1));
  return id;
}
async function award(userId: number, amount: number, at: number, courseId: string | null = IN_DEPTH, source: "quiz" | "lesson" = "quiz") {
  const targetId = `t${nextKey++}`;
  return writer.awardXp({ userId, amount, at, courseId, source, targetId, key: `close:${userId}:${targetId}` });
}
const season = (id: string) => parseSeasonId(id)!;
/** A time inside the season, `offset` ms after its start. */
const inSeason = (id: string, offset = HOUR) => season(id).startsAt + offset;
/** The job's earliest close time for the season. */
const due = (id: string) => season(id).endsAt + job.SEASON_CLOSE_GRACE_MS;
const seasonRow = (id: string) => db.prepare("SELECT * FROM seasons WHERE season_id = ?").get(id) as
  { season_id: string; starts_at: number; ends_at: number; closed_at: number | null; archived_rows: number } | undefined;
const archive = (id: string) => db.prepare("SELECT user_id, rank, xp FROM season_archive WHERE season_id = ? ORDER BY rank").all(id) as Array<{ user_id: number; rank: number; xp: number }>;
const courseArchive = (id: string, courseId: string) =>
  db.prepare("SELECT user_id, rank, xp FROM season_course_archive WHERE season_id = ? AND course_id = ? ORDER BY rank").all(id, courseId) as Array<{ user_id: number; rank: number; xp: number }>;
const exclude = (id: number, included = 0) => db.prepare("UPDATE user_learning_stats SET included = ? WHERE user_id = ?").run(included, id);

describe("catch-up of missed closes", () => {
  // Runs first, with `now` in 2024-S3, so no other block's seasons are pending yet.
  it("closes the oldest due seasons first, at most two per run, and reports the backlog", async () => {
    const now = Date.UTC(2024, 9, 1);
    const ids = ["2023-S1", "2023-S2", "2023-S3", "2024-S1", "2024-S2"];
    const learner = addUser();
    for (const id of ids) await award(learner, 10, inSeason(id));
    await award(learner, 10, inSeason("2024-S3")); // the current season at `now`

    expect((await job.pendingSeasonCloses(now)).map((s) => s.id)).toEqual(ids);
    const first = await job.closeEndedSeasons(now);
    expect(first.seasons).toEqual([
      { seasonId: "2023-S1", status: "closed", rows: 2 },
      { seasonId: "2023-S2", status: "closed", rows: 2 },
    ]);
    expect(first).toMatchObject({ remaining: 3, attention: false });

    const second = await job.closeEndedSeasons(now);
    expect(second.seasons.map((s) => s.seasonId)).toEqual(["2023-S3", "2024-S1"]);
    const third = await job.closeEndedSeasons(now);
    expect(third.seasons.map((s) => s.seasonId)).toEqual(["2024-S2"]);
    expect(third.remaining).toBe(0);

    // Nothing left: the current season is never closed, and a rerun changes nothing.
    expect(await job.closeEndedSeasons(now)).toEqual({ seasons: [], remaining: 0, attention: false });
    expect(seasonRow("2024-S3")).toBeUndefined();
    for (const id of ids) expect(seasonRow(id)?.closed_at).not.toBeNull();
  });

  it("waits out the grace period after a season ends", async () => {
    const id = "2026-S2";
    const learner = addUser();
    await award(learner, 7, inSeason(id));
    const end = season(id).endsAt;

    expect(await job.closeSeason(id, end + job.SEASON_CLOSE_GRACE_MS - 1)).toEqual({ seasonId: id, status: "not-ended", rows: 0 });
    expect(seasonRow(id)).toBeUndefined();
    expect((await job.closeEndedSeasons(end + HOUR / 2)).seasons.some((s) => s.seasonId === id)).toBe(false);
    expect(await job.closeSeason(id, end + job.SEASON_CLOSE_GRACE_MS)).toMatchObject({ seasonId: id, status: "closed" });
  });

  it("counts a season as overdue only a day after its end", async () => {
    const id = "2026-S1";
    const learner = addUser();
    await award(learner, 3, inSeason(id));
    const end = season(id).endsAt;
    const before = await job.overdueSeasonCloses(end + job.SEASON_CLOSE_OVERDUE_MS - 1);
    expect(await job.overdueSeasonCloses(end + job.SEASON_CLOSE_OVERDUE_MS)).toBe(before + 1);
    await job.closeSeason(id, end + job.SEASON_CLOSE_OVERDUE_MS);
    expect(await job.overdueSeasonCloses(end + job.SEASON_CLOSE_OVERDUE_MS)).toBe(before);
  });
});

describe("closing a season", () => {
  it("archives the live board order on every board, once, and records the close", async () => {
    const id = "2025-S1";
    const [a, b, c, d, e] = Array.from({ length: 5 }, (_, i) => addUser(`Close ${i}`));
    await award(a, 50, inSeason(id, 10 * HOUR));
    await award(b, 50, inSeason(id, 5 * HOUR)); // same XP, reached it earlier
    await award(c, 30, inSeason(id), FOUNDATIONS);
    await award(d, 12, inSeason(id), null); // no course: overall board only
    await award(e, 40, inSeason(id), IN_DEPTH, "lesson");
    await award(a, 9, inSeason("2025-S2")); // another season stays out

    const live = await analytics.seasonLeaderboard({ seasonId: id, courseId: null });
    const liveInDepth = await analytics.seasonLeaderboard({ seasonId: id, courseId: IN_DEPTH });
    const result = await job.closeSeason(id, due(id));
    expect(result).toEqual({ seasonId: id, status: "closed", rows: 5 + 4 });

    expect(archive(id)).toEqual(live.map((row) => ({ user_id: row.userId, rank: row.position, xp: row.xp })));
    expect(archive(id).map((row) => row.user_id)).toEqual([b, a, e, c, d]);
    expect(courseArchive(id, IN_DEPTH)).toEqual(liveInDepth.map((row) => ({ user_id: row.userId, rank: row.position, xp: row.xp })));
    expect(courseArchive(id, IN_DEPTH).map((row) => row.user_id)).toEqual([b, a, e]);
    expect(courseArchive(id, FOUNDATIONS)).toEqual([{ user_id: c, rank: 1, xp: 30 }]);

    const row = seasonRow(id)!;
    expect(row).toMatchObject({ starts_at: season(id).startsAt, ends_at: season(id).endsAt, archived_rows: 9 });
    expect(row.closed_at).toBeGreaterThanOrEqual(season(id).endsAt);

    // Idempotent: a rerun reports the close and rewrites nothing.
    const before = { overall: archive(id), closedAt: row.closed_at };
    expect(await job.closeSeason(id, due(id) + 10 * HOUR)).toEqual({ seasonId: id, status: "already-closed", rows: 9 });
    expect({ overall: archive(id), closedAt: seasonRow(id)!.closed_at }).toEqual(before);
  });

  it("ranks only learners eligible at close, without gaps", async () => {
    const id = "2025-S2";
    const ids = Array.from({ length: 4 }, () => addUser());
    for (const [index, learner] of ids.entries()) await award(learner, 100 - index, inSeason(id));
    exclude(ids[1]);
    await job.closeSeason(id, due(id));
    // An earlier test's 9 XP in this season ranks below all four.
    expect(archive(id).filter((row) => ids.includes(row.user_id))).toEqual([
      { user_id: ids[0], rank: 1, xp: 100 },
      { user_id: ids[2], rank: 2, xp: 98 },
      { user_id: ids[3], rank: 3, xp: 97 },
    ]);
    const ranks = archive(id).map((row) => row.rank);
    expect(ranks).toEqual(ranks.map((_, index) => index + 1));
  });

  it("closes an ended season with no awards left as an empty archive", async () => {
    const id = "2023-S3";
    expect(await job.closeSeason(id, due(id))).toMatchObject({ status: "already-closed" });
    const empty = "2022-S1";
    expect(await job.closeSeason(empty, due(empty))).toEqual({ seasonId: empty, status: "closed", rows: 0 });
    expect(archive(empty)).toEqual([]);
  });

  it("is busy while another run holds the season's lease", async () => {
    const id = "2022-S2";
    const learner = addUser();
    await award(learner, 5, inSeason(id));
    db.prepare("INSERT INTO summary_job_leases(name,holder,expires_at) VALUES(?,?,?)").run(`season-close:${id}`, "other-run", Date.now() + 60_000);
    expect(await job.closeSeason(id, due(id))).toEqual({ seasonId: id, status: "busy", rows: 0 });
    expect(seasonRow(id)?.closed_at).toBeNull();
    db.prepare("UPDATE summary_job_leases SET expires_at = 0 WHERE name = ?").run(`season-close:${id}`);
    expect(await job.closeSeason(id, due(id))).toMatchObject({ status: "closed", rows: 2 });
  });

  it("defers a season over the row limit without archiving any of it", async () => {
    const id = "2022-S3";
    for (let i = 0; i < 2; i += 1) await award(addUser(), 5, inSeason(id));
    const spy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await job.closeSeason(id, due(id), 3)).toEqual({ seasonId: id, status: "over-limit", rows: 0 });
    expect(JSON.stringify(spy.mock.calls)).toContain("season.close_deferred");
    spy.mockRestore();
    expect(seasonRow(id)?.closed_at).toBeNull();
    expect(archive(id)).toEqual([]);
    expect(await job.closeSeason(id, due(id), 4)).toMatchObject({ status: "closed", rows: 4 });
  });

  it("never publishes a partial archive when the batch fails", async () => {
    const id = "2021-S1";
    await award(addUser(), 5, inSeason(id));
    await award(addUser(), 6, inSeason(id), FOUNDATIONS);
    db.exec("CREATE TRIGGER test_close_failure BEFORE INSERT ON season_course_archive BEGIN SELECT RAISE(ABORT, 'test_close_failure'); END");
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      await expect(job.closeSeason(id, due(id))).rejects.toThrow(/test_close_failure/);
      expect(JSON.stringify(spy.mock.calls)).toContain("season.close_failed");
    } finally {
      db.exec("DROP TRIGGER test_close_failure");
      spy.mockRestore();
    }
    expect(archive(id)).toEqual([]);
    expect(seasonRow(id)?.closed_at).toBeNull();
    // The lease was released, so the next run closes it.
    expect(await job.closeSeason(id, due(id))).toMatchObject({ status: "closed", rows: 4 });
  });

  it("rejects malformed input", async () => {
    await expect(job.closeSeason("2025-S4")).rejects.toThrow(TypeError);
    await expect(job.closeSeason("2025-S1", Number.NaN)).rejects.toThrow(TypeError);
    await expect(job.closeSeason("2025-S1", due("2025-S1"), -1)).rejects.toThrow(RangeError);
    await expect(job.closeEndedSeasons(0)).rejects.toThrow(TypeError);
  });
});

describe("migration 0033 guards", () => {
  it("checks calendar bounds against the season id", () => {
    const insert = db.prepare("INSERT INTO seasons(season_id,starts_at,ends_at) VALUES(?,?,?)");
    expect(() => insert.run("2020-S2", Date.UTC(2020, 0, 1), Date.UTC(2020, 4, 1))).toThrow(/CHECK/);
    expect(() => insert.run("2020-S3", Date.UTC(2020, 8, 1), Date.UTC(2021, 0, 1) + 1)).toThrow(/CHECK/);
    expect(() => insert.run("1969-S3", Date.UTC(1969, 8, 1), Date.UTC(1970, 0, 1))).toThrow(/CHECK/);
    expect(() => insert.run("2020-S4", 1, 2)).toThrow(/CHECK/);
    insert.run("2020-S3", Date.UTC(2020, 8, 1), Date.UTC(2021, 0, 1));
    expect(() => db.prepare("UPDATE seasons SET archived_rows = 3 WHERE season_id = '2020-S3'").run()).toThrow(/CHECK/);
  });

  it("refuses to close a season that has not ended by the database clock", () => {
    const far = season("2999-S1");
    db.prepare("INSERT INTO seasons(season_id,starts_at,ends_at) VALUES(?,?,?)").run(far.id, far.startsAt, far.endsAt);
    expect(() => db.prepare("UPDATE seasons SET closed_at = ? WHERE season_id = ?").run(far.endsAt + 1, far.id)).toThrow(/season_not_ended/);
    expect(() => db.prepare("UPDATE seasons SET closed_at = ? WHERE season_id = '2020-S3'").run(Date.UTC(2020, 11, 1))).toThrow(/CHECK/);
  });

  it("keeps a closed season final", () => {
    const id = "2025-S1";
    expect(() => db.prepare("UPDATE seasons SET closed_at = NULL WHERE season_id = ?").run(id)).toThrow(/season_closed_is_final/);
    expect(() => db.prepare("UPDATE seasons SET closed_at = closed_at + 1 WHERE season_id = ?").run(id)).toThrow(/season_closed_is_final/);
    expect(() => db.prepare("DELETE FROM seasons WHERE season_id = ?").run(id)).toThrow(/season_closed_is_final/);
    expect(() => db.prepare("DELETE FROM seasons WHERE season_id = '2020-S3'").run()).toThrow(/season_closed_is_final/);
  });

  it("writes archive rows only from an ended, open season and only at summary XP", async () => {
    const learner = addUser();
    await award(learner, 20, inSeason("2020-S3"));
    const insert = db.prepare("INSERT INTO season_archive(season_id,user_id,rank,xp) VALUES(?,?,?,?)");
    expect(() => insert.run("2020-S3", learner, 1, 21)).toThrow(/season_archive_only_from_close/);
    expect(() => insert.run("2999-S1", learner, 1, 20)).toThrow(/season_archive_only_from_close/);
    expect(() => insert.run("2025-S1", learner, 99, 20)).toThrow(/season_archive_only_from_close/);
    expect(() => db.prepare("INSERT INTO season_course_archive VALUES(?,?,?,?,?)").run("2020-S3", FOUNDATIONS, learner, 1, 20)).toThrow(/season_archive_only_from_close/);
    // Before the close, the job may clear its own unfinished rows.
    insert.run("2020-S3", learner, 1, 20);
    db.prepare("DELETE FROM season_archive WHERE season_id = '2020-S3'").run();
  });

  it("never changes a closed archive, and keeps one learner per rank", () => {
    const [first] = archive("2025-S1");
    expect(() => db.prepare("UPDATE season_archive SET rank = rank + 100 WHERE season_id = '2025-S1' AND user_id = ?").run(first.user_id)).toThrow(/season_archive_only_from_close/);
    expect(() => db.prepare("UPDATE season_course_archive SET xp = xp + 1 WHERE season_id = '2025-S1'").run()).toThrow(/season_archive_only_from_close/);
    expect(() => db.prepare("DELETE FROM season_archive WHERE season_id = '2025-S1' AND user_id = ?").run(first.user_id)).toThrow(/season_archive_only_from_close/);
    expect(() => db.prepare("DELETE FROM season_course_archive WHERE season_id = '2025-S1'").run()).toThrow(/season_archive_only_from_close/);
    const index = db.prepare("SELECT \"unique\" AS isUnique FROM pragma_index_list('season_archive') WHERE name = 'season_archive_rank'").get() as { isUnique: number };
    expect(index.isUnique).toBe(1);
  });

  it("refuses a late award into a closed season and keeps every total unchanged", async () => {
    const id = "2025-S1";
    const [{ user_id: learner }] = archive(id);
    const totals = () => db.prepare(`SELECT (SELECT xp FROM user_learning_stats WHERE user_id = ?) AS lifetime,
      (SELECT xp FROM user_season_xp WHERE user_id = ? AND season_id = ?) AS season,
      (SELECT COUNT(*) FROM xp_ledger WHERE user_id = ?) AS rows`).get(learner, learner, id, learner);
    const before = totals();
    await expect(award(learner, 5, season(id).endsAt - 1)).rejects.toThrow(/season_closed_no_awards/);
    expect(totals()).toEqual(before);
    // The open season still takes awards.
    await expect(award(learner, 5, inSeason("2030-S1"))).resolves.toBe(5);
  });
});

describe("archive reads", () => {
  it("lists closed seasons newest first", async () => {
    const listed = await analytics.closedSeasons(60);
    const ids = listed.map((row) => row.seasonId);
    expect(ids).toEqual([...ids].sort().reverse());
    expect(ids).toContain("2025-S1");
    expect(ids).not.toContain("2020-S3");
    expect(await analytics.closedSeasons(1)).toHaveLength(1);
  });

  it("shows final standings with live names, exclusion and erasure, without renumbering", async () => {
    const id = "2025-S1";
    const board = { seasonId: id, courseId: null };
    const before = await analytics.seasonArchiveBoard(board);
    expect(before.map((row) => row.position)).toEqual([1, 2, 3, 4, 5]);
    const [first, second, third] = before;

    db.prepare("UPDATE user_learning_stats SET name = 'Renamed' WHERE user_id = ?").run(third.userId);
    exclude(first.userId);
    const excluded = await analytics.seasonArchiveBoard(board);
    expect(excluded.map((row) => [row.userId, row.position])).toEqual(before.slice(1).map((row) => [row.userId, row.position]));
    expect(excluded.find((row) => row.userId === third.userId)?.name).toBe("Renamed");
    expect(await analytics.seasonArchiveRankForUser(first.userId, board)).toBeNull();
    expect(await analytics.seasonArchiveRankForUser(second.userId, board)).toBe(2);
    exclude(first.userId, 1);
    expect(await analytics.seasonArchiveRankForUser(first.userId, board)).toBe(1);

    // Erasure removes the rows through the cascade; the close record stays.
    const closed = seasonRow(id);
    await users.deleteUser(second.userId);
    expect(archive(id).some((row) => row.user_id === second.userId)).toBe(false);
    expect(courseArchive(id, IN_DEPTH).some((row) => row.user_id === second.userId)).toBe(false);
    expect((await analytics.seasonArchiveBoard(board)).map((row) => row.position)).toEqual([1, 3, 4, 5]);
    expect(seasonRow(id)).toEqual(closed);
  });

  it("reads course boards and refuses open, unknown or malformed boards", async () => {
    const course = await analytics.seasonArchiveBoard({ seasonId: "2025-S1", courseId: FOUNDATIONS });
    expect(course).toHaveLength(1);
    expect(course[0]).toMatchObject({ position: 1, xp: 30 });
    expect(await analytics.seasonArchiveRankForUser(course[0].userId, { seasonId: "2025-S1", courseId: FOUNDATIONS })).toBe(1);
    expect(await analytics.seasonArchiveBoard({ seasonId: "2030-S1", courseId: null })).toEqual([]);
    expect(await analytics.seasonArchiveBoard({ seasonId: "2025-S1", courseId: "no-such-course" })).toEqual([]);
    expect(await analytics.seasonArchiveBoard({ seasonId: "2025-S9", courseId: null })).toEqual([]);
    expect(await analytics.seasonArchiveRankForUser(0, { seasonId: "2025-S1", courseId: null })).toBeNull();
  });

  it("reads archives in rank order from their indexes", () => {
    const plan = (sql: string, ...params: unknown[]) =>
      (db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...params) as Array<{ detail: string }>).map((row) => row.detail).join("\n");
    expect(plan("SELECT user_id FROM season_archive WHERE season_id = ? ORDER BY rank LIMIT 50", "2025-S1")).toMatch(/season_archive_rank/);
    expect(plan("SELECT user_id FROM season_course_archive WHERE season_id = ? AND course_id = ? ORDER BY rank LIMIT 50", "2025-S1", IN_DEPTH)).toMatch(/season_course_archive_rank/);
    expect(plan("SELECT user_id FROM season_archive WHERE season_id = ? ORDER BY rank LIMIT 50", "2025-S1")).not.toMatch(/TEMP B-TREE/);
  });
});
