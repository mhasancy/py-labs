/**
 * Leaderboard privacy (improvement guide WI-22) through the real actions,
 * migration 0043's triggers and the stored boards: a learner who turns off
 * "Show me on the leaderboard" leaves the all-time and season boards and the
 * podium at once, an administrator's hide wins over the learner's choice,
 * and boards show a public name (first name, last initial), never a username
 * or a full name.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../../script/migrations";

const boundary = vi.hoisted(() => ({
  values: new Map<string, string>(),
  headers: new Headers({ "cf-connecting-ip": "192.0.2.92" }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => { throw new Error(`REDIRECT:${path}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
  usePathname: () => "/leaderboard",
  useRouter: () => ({ refresh() {}, push() {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/headers", () => ({
  headers: async () => boundary.headers,
  cookies: async () => ({
    get: (name: string) => boundary.values.has(name) ? { value: boundary.values.get(name)! } : undefined,
    has: (name: string) => boundary.values.has(name),
    set: (name: string, value: string, options?: { maxAge?: number }) => {
      if (options?.maxAge === 0) boundary.values.delete(name); else boundary.values.set(name, value);
    },
    delete: (name: string) => boundary.values.delete(name),
  }),
}));
const directory = mkdtempSync(join(tmpdir(), "pylabs-board-privacy-"));
process.env.PYLABS_DB = join(directory, "board.db");
process.env.STORAGE_DIR = join(directory, "objects");
let sqlite: Database.Database;
let auth: typeof import("@/app/actions/auth");
let session: typeof import("@/lib/session");
let analytics: typeof import("@/db/queries/analytics");
let admin: typeof import("@/db/queries/admin");

const password = "Board-privacy-Password-7!";
const HOUR = 3_600_000;
let clock = Date.UTC(2026, 11, 12, 6, 0, 0);
/** Each board read in its own hour window, so the stored board is rebuilt. */
const nextHour = () => (clock += HOUR);

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
async function learner(username: string, name: string, xp: number) {
  boundary.values.clear();
  const result = await auth.signUp(null, form({ username, name, password, confirm: password }));
  expect(result).toEqual({ ok: true, data: { redirectTo: "/dashboard" } });
  const user = await session.requireUser();
  sqlite.prepare("INSERT INTO xp_ledger(user_id, amount, source, target_id, course_id, idempotency_key, created_at) VALUES (?, ?, 'lesson', 'what-is-python', 'python-foundations-v1', ?, ?)")
    .run(user.id, xp, `lesson:${user.id}:what-is-python`, Date.now());
  return user;
}
const ids = (rows: { userId: number }[]) => rows.map((row) => row.userId);

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  sqlite.pragma("foreign_keys=ON");
  applyLocalMigrations(sqlite);
  [auth, session, analytics, admin] = await Promise.all([
    import("@/app/actions/auth"), import("@/lib/session"), import("@/db/queries/analytics"), import("@/db/queries/admin"),
  ]);
});
beforeEach(() => {
  sqlite.prepare("DELETE FROM rate_limit_buckets").run();
});
afterAll(async () => {
  (await import("@/db/client")).closeLocalDb(); sqlite.close();
  rmSync(directory, { recursive: true, force: true });
});

describe("leaderboard privacy", () => {
  it("lets a learner leave and rejoin every board, keeps an administrator's hide, and shows public names", async () => {
    const amina = await learner("amina_k", "Amina Khatun", 300);
    const rafi = await learner("rafi_h", "Rafi Hossain", 200);
    const sumi = await learner("sumi_a", "Sumi Akter", 100);
    const season = { seasonId: "2026-S3", courseId: null };

    expect(ids((await analytics.leaderboardSnapshot(nextHour())).rows)).toEqual([amina.id, rafi.id, sumi.id]);
    expect(ids((await analytics.seasonLeaderboardSnapshot(season, clock)).rows)).toEqual([amina.id, rafi.id, sumi.id]);

    // Rafi leaves: gone from the stored boards in the same write, before any rebuild.
    await session.startSession(rafi.id);
    expect(await analytics.leaderboardHiddenFor(rafi.id)).toBe(false);
    expect(await auth.setMyLeaderboardVisibility(false)).toEqual({ ok: true, message: "You have left the leaderboard. Others no longer see you there.", shown: false });
    expect(await analytics.leaderboardHiddenFor(rafi.id)).toBe(true);
    expect(ids((await analytics.leaderboardSnapshot(clock)).rows)).toEqual([amina.id, sumi.id]);
    expect(ids((await analytics.seasonLeaderboardSnapshot(season, clock)).rows)).toEqual([amina.id, sumi.id]);
    expect(ids((await analytics.leaderboardSnapshot(nextHour())).rows)).toEqual([amina.id, sumi.id]);
    expect((await analytics.boardStanding(rafi.id, "all-time", clock)).rank).toBeNull();

    // An administrator including Rafi does not override Rafi's own choice.
    await admin.setLeaderboardOverride(rafi.id, 1);
    expect(ids((await analytics.leaderboardSnapshot(nextHour())).rows)).toEqual([amina.id, sumi.id]);
    await admin.setLeaderboardOverride(rafi.id, 0);

    // Rafi rejoins, but the administrator's hide wins.
    expect(await auth.setMyLeaderboardVisibility(true)).toEqual({ ok: true, message: "Saved, but an administrator has hidden you from the leaderboard, so you stay off it.", shown: true });
    expect(ids((await analytics.leaderboardSnapshot(nextHour())).rows)).toEqual([amina.id, sumi.id]);

    // The administrator lifts the hide: Rafi is back at the next rebuild.
    sqlite.prepare("DELETE FROM leaderboard_overrides WHERE user_id = ?").run(rafi.id);
    expect(ids((await analytics.leaderboardSnapshot(nextHour())).rows)).toEqual([amina.id, rafi.id, sumi.id]);
    expect(await auth.setMyLeaderboardVisibility(true)).toEqual({ ok: true, message: "You are back on the leaderboard. You appear at the next hourly refresh.", shown: true });

    // Public names, never usernames or full names. A rename reaches the board at once.
    const names = await analytics.boardNames([amina.id, rafi.id, sumi.id, -1, 0]);
    expect([...names.entries()].sort()).toEqual([[amina.id, "Amina K."], [rafi.id, "Rafi H."], [sumi.id, "Sumi A."]].sort());
    sqlite.prepare("UPDATE users SET name = 'Sumaiya Akter Lima' WHERE id = ?").run(sumi.id);
    expect((await analytics.boardNames([sumi.id])).get(sumi.id)).toBe("Sumaiya L.");

    // The page shows public names on the podium and table: no username, no full name.
    vi.useFakeTimers({ now: nextHour(), toFake: ["Date"] });
    try {
      const page = await import("@/app/leaderboard/page");
      boundary.values.clear();
      const allTime = renderToStaticMarkup(await page.default({ searchParams: Promise.resolve({ season: "all-time" }) }));
      const seasonHtml = renderToStaticMarkup(await page.default({ searchParams: Promise.resolve({ season: "2026-S3", course: "python-foundations-v1" }) }));
      for (const html of [allTime, seasonHtml]) {
        expect(html).not.toContain("Amina Khatun");
        expect(html).not.toContain("Rafi Hossain");
        expect(html).not.toContain("Sumaiya Akter Lima");
        expect(html).not.toContain("amina_k");
        expect(html).not.toContain("rafi_h");
        expect(html).not.toContain("sumi_a");
      }
      expect(allTime).toContain("Amina K.");
      expect(allTime).toContain("Sumaiya L.");
      expect(seasonHtml).toContain("Amina K.");
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses a value that is not a boolean and needs a signed-in learner", async () => {
    boundary.values.clear();
    await expect(auth.setMyLeaderboardVisibility(false)).rejects.toThrow();
    const learnerUser = await learner("board_check", "Board Check", 10);
    await session.startSession(learnerUser.id);
    expect((await auth.setMyLeaderboardVisibility("no" as unknown as boolean)).ok).toBe(false);
    expect(await analytics.leaderboardHiddenFor(learnerUser.id)).toBe(false);
  });

  it("removes the choice with the account", async () => {
    const leaving = await learner("board_leaver", "Board Leaver", 10);
    await analytics.setLeaderboardHidden(leaving.id, true);
    sqlite.prepare("DELETE FROM users WHERE id = ?").run(leaving.id);
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM leaderboard_preferences WHERE user_id = ?").get(leaving.id)).toEqual({ n: 0 });
  });
});
