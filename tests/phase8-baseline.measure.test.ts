/**
 * Phase 8 baseline: native D1 rows read and written, before and after each
 * planned cut (docs/NAVIGATION_AND_CLEANUP_PLAN.md, Phase 8). Runs the real
 * query functions through Wrangler's locked workerd D1, and the proposed SQL
 * for the cuts that do not exist yet. Local, synthetic learners only; this is
 * not hosted capacity, latency or billing evidence.
 *
 * Run: pnpm test tests/phase8-baseline.measure.test.ts (writes PHASE8_OUT if set).
 */
import { createRequire } from "node:module";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

type SqlStatement = { sql: string; params?: (string | number | null)[] };
type D1Result<T = Record<string, unknown>> = { success: boolean; results: T[]; meta: { changes: number; rows_read: number; rows_written: number } };
type Runtime = { dispatchFetch(url: string, init?: RequestInit): Promise<Response>; dispose(): Promise<void> };
const require = createRequire(import.meta.url);
const fromWrangler = createRequire(require.resolve("wrangler/package.json"));
const { Miniflare, convertV4MiniflareOptions } = fromWrangler("miniflare") as {
  Miniflare: new (options: unknown) => Runtime; convertV4MiniflareOptions: (options: Record<string, unknown>) => unknown;
};
const { unstable_splitSqlQuery: splitSql } = fromWrangler("wrangler") as { unstable_splitSqlQuery: (sql: string) => string[] };

let runtime: Runtime;
type Tally = { queries: number; read: number; written: number };
let tally: Tally | null = null;

async function batch(statements: SqlStatement[]): Promise<D1Result[]> {
  const response = await runtime.dispatchFetch("http://localhost/measure", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(statements) });
  if (!response.ok) throw new Error(await response.text());
  const results = await response.json() as D1Result[];
  if (tally) for (const result of results) { tally.queries++; tally.read += result.meta.rows_read; tally.written += result.meta.rows_written; }
  return results;
}
async function sql<T = Record<string, unknown>>(statement: string, ...params: (string | number | null)[]): Promise<T[]> {
  return (await batch([{ sql: statement, params }]))[0].results as T[];
}
function binding(): import("@/db/client").D1Binding {
  type Statement = { sql: string; params: (string | number | null)[]; bind: (...p: (string | number | null)[]) => Statement; all: () => Promise<D1Result>; run: () => Promise<D1Result>; first: () => Promise<unknown>; raw: () => Promise<unknown[][]> };
  const make = (text: string): Statement => ({
    sql: text, params: [],
    bind(...p) { this.params = p; return this; },
    async all() { return (await batch([{ sql: this.sql, params: this.params }]))[0]; },
    async run() { return await this.all(); },
    async first() { return (await this.all()).results[0] ?? null; },
    async raw() { return (await this.all()).results.map((row) => Object.values(row)); },
  });
  return { prepare: make, async batch(statements: Statement[]) { return await batch(statements.map(({ sql: s, params }) => ({ sql: s, params }))); } } as unknown as import("@/db/client").D1Binding;
}

/** Rows a piece of work reads and writes on native D1, summed over every statement it runs. */
async function cost(work: () => Promise<unknown>): Promise<Tally> {
  const { runWithDatabaseBinding } = await import("@/db/client");
  tally = { queries: 0, read: 0, written: 0 };
  try { await runWithDatabaseBinding(binding(), async () => { await work(); }); return tally; } finally { tally = null; }
}

const DAY = 86_400_000;
/** Rank cost per visit before S13 (2026-12-08 baseline run, every visit, 3 boards). */
const BASELINE_RANK_ROWS: Record<number, Tally> = { 1000: { queries: 3, read: 4519, written: 0 }, 10_000: { queries: 3, read: 44_939, written: 0 } };
const NOW = Date.now();
const utcDay = (stamp: number) => new Date(stamp).toISOString().slice(0, 10);
const TARGET = 1;
const results: Record<string, Record<string, unknown>> = {};
const record = (scenario: string, item: string, before: Tally | string, after: Tally | string, note = "") => {
  (results[scenario] ??= {})[item] = { before, after, note };
};

async function seed(learners: number) {
  const { COURSES, MODULES } = await import("@/content");
  const course = COURSES[0];
  const modules = MODULES.filter((m) => m.course === course.id);
  const lessons = modules.flatMap((m) => m.lessons.map((l) => ({ id: l.id, module: m.id }))).slice(0, 60);
  // Learners: one measured, active learner plus a population ranked around them.
  for (let start = 1; start <= learners; start += 1000) {
    const end = Math.min(learners, start + 999);
    await sql(`WITH RECURSIVE seq(n) AS (SELECT ? UNION ALL SELECT n+1 FROM seq WHERE n<?)
      INSERT INTO users(id,email,username,name,password_hash,created_at)
      SELECT n,'m'||n||'@example.invalid','m'||n,'Learner '||n,'',? FROM seq`, start, end, NOW - 200 * DAY);
    await sql(`WITH RECURSIVE seq(n) AS (SELECT ? UNION ALL SELECT n+1 FROM seq WHERE n<?)
      INSERT INTO xp_ledger(user_id,amount,source,target_id,course_id,idempotency_key,created_at)
      SELECT n,1+(n*7919)%900,'lesson','seed','${course.id}','seed:'||n,? FROM seq WHERE n>1`, start, end, NOW - DAY);
  }
  // The measured learner: 60 lessons over 30 consecutive days, practice, quizzes, playground runs, notes.
  for (const [index, lesson] of lessons.entries()) {
    const viewed = NOW - (index % 30) * DAY;
    await sql(`INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(?,?,?,1,?,?)`, TARGET, lesson.id, lesson.module, viewed, viewed);
    await sql(`INSERT INTO xp_ledger(user_id,amount,source,target_id,course_id,idempotency_key,created_at) VALUES(?,5,'lesson',?,?,?,?)`,
      TARGET, lesson.id, course.id, `lesson:${TARGET}:${lesson.id}`, viewed);
    for (let k = 0; k < 2; k++) {
      await sql(`INSERT INTO exercise_attempts(user_id,lesson_id,passed,practice_completed,created_at) VALUES(?,?,0,1,?)`, TARGET, `${lesson.id}-ex${k}`, viewed);
    }
    if (index < 40) {
      const issued = `issued-${lesson.id}`;
      await sql(`INSERT INTO issued_assessment_attempts(id,user_id,scope,target_id,curriculum_revision,questions_json,created_at,expires_at)
        VALUES(?,?,'lesson',?,'measure','[{},{},{},{},{}]',?,?)`, issued, TARGET, lesson.id, viewed - 1000, viewed + 600_000);
      await sql(`INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,verified,issued_attempt_id,answers,created_at)
        VALUES(?,'lesson',?,4,5,1,?,'[]',?)`, TARGET, lesson.id, issued, viewed);
    }
  }
  await sql(`WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM seq WHERE n<200)
    INSERT INTO activity(user_id,kind,detail,created_at) SELECT ?,'playground',NULL,?-(n%30)*86400000 FROM seq`, TARGET, NOW);
  for (let n = 0; n < 5; n++) await sql(`INSERT INTO notes(user_id,lesson_id,body,updated_at) VALUES(?,?,'note',?)`, TARGET, lessons[n].id, NOW);
  return { course, modules, lessons };
}

async function measure(label: string, learners: number) {
  const analytics = await import("@/db/queries/analytics");
  const learning = await import("@/db/queries/learning");
  const sessions = await import("@/db/queries/sessions");
  const users = await import("@/db/queries/users");
  const jobs = await import("@/jobs/update-summaries");
  const { checkRateLimit } = await import("@/lib/rate-limit");
  const { currentSeason } = await import("@/lib/xp/seasons") as unknown as { currentSeason: (now?: number) => { id: string } };
  const { course, modules, lessons } = await seed(learners);
  const lesson = lessons[10];
  const moduleLessons = modules.find((m) => m.id === lesson.module)!.lessons.map((l) => l.id);

  // Session: a learner token, last touched just now (no touch) and 6 minutes ago (touch).
  const token = "a".repeat(43);
  await cost(() => sessions.createSession(TARGET, token));
  const { sessionTokenHash } = await import("@/lib/auth-security") as unknown as { sessionTokenHash: (t: string) => string };
  const hash = sessionTokenHash(token);
  const session = await cost(() => sessions.getSessionUser(token));
  await sql("UPDATE sessions SET last_seen_at=? WHERE token=?", NOW - 6 * 60_000, hash);
  await sql("UPDATE users SET last_seen_at=? WHERE id=?", NOW - 6 * 60_000, TARGET);
  const touched = await cost(() => sessions.getSessionUser(token));
  const touchWrites = { queries: touched.queries - session.queries, read: touched.read - session.read, written: touched.written - session.written };

  // S3: header XP as its own read, versus one join in the session lookup.
  const xp = await cost(() => analytics.xpForUser(TARGET));
  const joined = await cost(() => sql(`SELECT u.*, s.created_at, s.last_seen_at, st.xp FROM sessions s JOIN users u ON u.id=s.user_id
    LEFT JOIN user_learning_stats st ON st.user_id=u.id WHERE s.token=? AND s.expires_at>? AND s.last_seen_at>?`, hash, NOW, NOW - 30 * DAY));
  record(label, "S3 header XP", { queries: session.queries + xp.queries, read: session.read + xp.read, written: 0 }, joined, "session lookup plus XP read, versus one joined lookup");

  // S4: a repeat lesson view (Server Action: session lookup, exact D1 learning budget, progress write).
  const view = await cost(async () => {
    await sessions.getSessionUser(token);
    await checkRateLimit(`user:${TARGET}`, { keyPrefix: "learning:account:", windowMs: 3_600_000, maxAttempts: 600 });
    await learning.markLessonViewed(TARGET, lesson.id);
  });
  record(label, "S4 repeat lesson view", view, "no request", "the page knows it was viewed today and skips the action");

  // S5 and S6: full progress snapshot versus page-sized reads.
  const snapshot = await cost(() => analytics.progressSnapshot(TARGET));
  const streak = await cost(() => analytics.streakForUser(TARGET));
  // The real page-sized reader (S5), as the lesson and module pages call it.
  const lessonPage = await cost(() => analytics.progressFor(TARGET, { lessonIds: moduleLessons, quizKeys: [`lesson:${lesson.id}`] }));
  const modulePage = await cost(() => analytics.progressFor(TARGET, {
    lessonIds: moduleLessons,
    quizKeys: [...moduleLessons.map((id) => `lesson:${id}`), `module:${lesson.module}`],
    exerciseIds: [...moduleLessons.flatMap((id) => [`${id}-ex0`, `${id}-ex1`]), ...moduleLessons],
  }));
  record(label, "S5 lesson page progress", snapshot, lessonPage, `full snapshot (60 lessons) versus its ${moduleLessons.length}-lesson module and this lesson's quiz best`);
  record(label, "S5 module page progress", snapshot, modulePage, "full snapshot versus one module");
  record(label, "S6 streak on learning pages", streak, "not read", "streak read only on dashboard, XP, account and admin pages");

  // S7: migration 0038 dropped the daily leaderboard copy (baseline: 5 queries, 8,007 rows read, 3,003 written a day).
  const [{ copies }] = await sql<{ copies: number }>("SELECT COUNT(*) AS copies FROM sqlite_master WHERE name='leaderboard_cache'");
  record(label, "S7 leaderboard cache rebuild (per run, daily)", { queries: 5, read: 8007, written: 3003 }, copies === 0 ? "dropped" : "still present", "before: 2026-12-08 baseline run");

  // S8: hourly today recompute plus catch-up, versus a live admin query.
  // Steady state: every closed day of the last 31 is already published.
  for (let i = 0; i < 20; i++) await cost(() => jobs.catchUpDailyStats(NOW));
  const hourly = await cost(async () => { await jobs.computeDailyStats(utcDay(NOW)); await jobs.catchUpDailyStats(NOW); });
  const live = await cost(() => sql(`SELECT COALESCE(SUM(lesson_views+lessons+exercises+quizzes>0),0) AS active, COALESCE(SUM(lessons),0) AS lessons
    FROM user_daily_activity WHERE day=?`, utcDay(NOW)));
  record(label, "S8 hourly daily-stats work (per run)", hourly, live, "after: one live query per admin dashboard visit instead of 23 hourly runs");

  // S9: session and account activity stamps.
  record(label, "S9 activity stamp (per touch)", touchWrites, "same per touch", "learner touches drop from 12 to 4 an hour; account stamp from 12 an hour to 1 a day");

  // S10: one text-size save.
  const font = await cost(() => users.setUserFontPreferences(TARGET, { globalScale: 1.1, localScales: {} }));
  record(label, "S10 text size save (per click)", font, "one per burst");

  // S11: one Playground run log, versus a batch of 10.
  const run = await cost(async () => {
    await learning.logActivity(TARGET, "playground");
    await sql("SELECT playground_runs AS count FROM user_learning_stats WHERE user_id=?", TARGET);
  });
  const batched = await cost(() => batch([
    { sql: "UPDATE user_learning_stats SET playground_runs=playground_runs+? WHERE user_id=?", params: [10, TARGET] },
    { sql: `INSERT INTO activity(user_id,kind,detail,created_at) SELECT ?,'playground',NULL,? WHERE NOT EXISTS
      (SELECT 1 FROM activity WHERE user_id=? AND kind='playground' AND created_at>=?)`, params: [TARGET, NOW, TARGET, Date.parse(`${utcDay(NOW)}T00:00:00Z`)] },
  ]));
  record(label, "S11 Playground runs (10 runs)", { queries: run.queries * 10, read: run.read * 10, written: run.written * 10 }, batched, "before: 10 calls of one run each, rate limit on the edge; after: one batch");

  // S12: achievements after a learning write that earns nothing new (steady state).
  await cost(() => learning.syncAchievements(TARGET));
  const sync = await cost(() => learning.syncAchievements(TARGET));
  const afterLesson = await cost(() => learning.syncAchievementsFor(TARGET, ["lessonsCompleted", "modulesCompleted", "xp", "streak"]));
  const afterNote = await cost(() => learning.syncAchievementsFor(TARGET, ["notesWritten"]));
  record(label, "S12 achievement check after a lesson completion", sync, afterLesson, "after: earned codes, then only the stats of unearned lesson, module, XP and streak badges");
  record(label, "S12 achievement check after a note (badge held)", sync, afterNote, "after: earned codes only");

  // S13: rank for a viewer outside the top 20, all-time and season boards.
  const season = currentSeason(NOW).id;
  const boards = async (at: number) => {
    await analytics.rankForUser(TARGET, at);
    await analytics.seasonRankForUser(TARGET, { seasonId: season, courseId: null }, at);
    await analytics.seasonRankForUser(TARGET, { seasonId: season, courseId: course.id }, at);
  };
  // Stored boards (0040): the first visit of an hour rebuilds each board from
  // the top 100 of its rank index; later visits read one stored row and the
  // viewer's own row per board. Each scenario keeps its own hour.
  const window = NOW + (learners === 1000 ? 0 : 3) * 4 * 3_600_000;
  const firstVisit = await cost(() => boards(window));
  const repeatVisit = await cost(() => boards(window + 1000));
  const before = BASELINE_RANK_ROWS[learners] ?? "not measured";
  record(label, "S13 ranks, first visit of the hour (3 boards, rebuilds them)", before, firstVisit, "before: 2026-12-08 baseline, every visit; after: one conditional rebuild per board from its top 100");
  record(label, "S13 ranks, later visits in the hour (3 boards)", before, repeatVisit, "after: one stored row and the viewer's row per board");
  const courseBoard = { seasonId: season, courseId: course.id };
  const boardPage = await cost(async () => {
    await analytics.seasonLeaderboardSnapshot(courseBoard, window + 1500);
    await analytics.boardStanding(TARGET, courseBoard, window + 1500);
  });
  record(label, "S13 course board page, later visit (top 20 and your standing)", "not measured", boardPage, "stored row read twice outside a request; React cache shares it inside one");
  // What the triggers add: the same rename and hide of a learner on every
  // stored board, with 0040's triggers and then with them dropped.
  const [{ userId: leader }] = await sql<{ userId: number }>("SELECT user_id AS userId FROM user_learning_stats WHERE eligible=1 ORDER BY xp DESC, user_id LIMIT 1");
  const renameOn = await cost(() => sql("UPDATE users SET name='Renamed Leader' WHERE id=?", leader));
  const hideOn = await cost(() => sql("UPDATE user_learning_stats SET included=0 WHERE user_id=?", leader));
  for (const trigger of ["board_snapshot_leave", "board_snapshot_erasure", "board_snapshot_rename"]) await sql(`DROP TRIGGER ${trigger}`);
  await sql("UPDATE user_learning_stats SET included=1 WHERE user_id=?", leader);
  const renameOff = await cost(() => sql("UPDATE users SET name='Leader Again' WHERE id=?", leader));
  const hideOff = await cost(() => sql("UPDATE user_learning_stats SET included=0 WHERE user_id=?", leader));
  record(label, "S13 rename, learner on every stored board", renameOff, renameOn, "before: the same rename without 0040's triggers");
  record(label, "S13 hide, learner on every stored board", hideOff, hideOn, "before: the same hide without 0040's triggers");
  const standing = await (async () => { let value: unknown = null; await cost(async () => { value = await analytics.boardStanding(TARGET, "all-time", window + 2000); }); return value; })();
  const [{ days }] = await sql<{ days: number }>("SELECT COUNT(*) AS days FROM daily_activity_stats");
  results[label].context = { learners, measuredLearnerAllTimeStanding: standing, publishedDailyStatsRows: days };

  // Today's composite: a signed-in lesson page render plus its view action.
  record(label, "Lesson page render (session, header XP, snapshot)",
    { queries: session.queries + xp.queries + snapshot.queries, read: session.read + xp.read + snapshot.read, written: 0 },
    { queries: session.queries + xp.queries + lessonPage.queries, read: session.read + xp.read + lessonPage.read, written: 0 }, "with S5 (S3 not done); S6 leaves with the snapshot");
}

beforeAll(async () => {
  process.env.RATE_LIMIT_SECRET = "measure-only-secret-measure-only-secret";
  runtime = new Miniflare(convertV4MiniflareOptions({
    modules: true, compatibilityDate: "2026-09-02", d1Databases: ["DB"], cf: false, unsafeRegisterWorker: false,
    script: `export default {async fetch(request,env){try {const statements=await request.json();return Response.json(await env.DB.batch(statements.map(({sql,params=[]})=>env.DB.prepare(sql).bind(...params))));}catch(error){return new Response(String(error),{status:500});}}}`,
  }));
}, 90_000);
afterAll(async () => { await runtime?.dispose(); }, 30_000);

async function migrate() {
  for (const name of readdirSync("migrations").filter((n) => /^\d+_.+\.sql$/.test(n)).sort()) {
    await batch(splitSql(readFileSync(join("migrations", name), "utf8")).map((s) => ({ sql: s })));
  }
}

describe("Phase 8 baseline on native D1", () => {
  it("measures 1,000 learners", async () => { await migrate(); await measure("1,000 learners", 1000); }, 600_000);
  it("measures 10,000 learners", async () => {
    // Fresh database for the larger population.
    await runtime.dispose();
    runtime = new Miniflare(convertV4MiniflareOptions({
      modules: true, compatibilityDate: "2026-09-02", d1Databases: ["DB"], cf: false, unsafeRegisterWorker: false,
      script: `export default {async fetch(request,env){try {const statements=await request.json();return Response.json(await env.DB.batch(statements.map(({sql,params=[]})=>env.DB.prepare(sql).bind(...params))));}catch(error){return new Response(String(error),{status:500});}}}`,
    }));
    await migrate();
    await measure("10,000 learners", 10_000);
    if (process.env.PHASE8_OUT) writeFileSync(process.env.PHASE8_OUT, JSON.stringify(results, null, 2));
    expect(Object.keys(results)).toHaveLength(2);
  }, 900_000);
});
