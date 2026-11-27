/** Reproducible synthetic SQLite benchmark. Never connects to production. */
import Database from "better-sqlite3";
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { cpus } from "node:os";

const database = new Database(":memory:");
database.pragma("foreign_keys=ON");
const migrations = readdirSync("migrations").filter(name => /^\d+_.+\.sql$/.test(name)).sort();
for (const name of migrations.filter(name => name < "0014")) database.exec(readFileSync(resolve("migrations", name), "utf8"));
const users = 10_000;
const perUser = 50;
const stamp = Date.parse("2026-09-07T12:00:00Z");
const addUser = database.prepare("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(?,?,?,?,'',?)");
const addLesson = database.prepare("INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(?,'what-is-python','basics',1,?,?)");
const addExercise = database.prepare("INSERT INTO exercise_attempts(user_id,lesson_id,passed,practice_completed,created_at) VALUES(?,?,0,?,?)");
database.transaction(() => {
  for (let user = 1; user <= users; user++) {
    addUser.run(user, `benchmark-${user}@example.invalid`, `benchmark-${user}`, `Learner ${String(user).padStart(5, "0")}`, stamp);
    addLesson.run(user, stamp, stamp);
    for (let attempt = 0; attempt < perUser; attempt++) addExercise.run(user, `practice-${attempt % 10}`, attempt % 3 === 0 ? 1 : 0, stamp - (attempt % 10) * 86_400_000);
  }
})();

const before = {
  adminPractice: "SELECT lesson_id,COUNT(*) attempts,SUM(practice_completed) completions FROM exercise_attempts GROUP BY lesson_id ORDER BY attempts DESC LIMIT 8",
  learnerPractice: "SELECT lesson_id,COUNT(*) attempts,MAX(practice_completed) completed FROM exercise_attempts WHERE user_id=5000 GROUP BY lesson_id",
  heatmap: "SELECT date(created_at/1000,'unixepoch') day,COUNT(*) n FROM exercise_attempts WHERE user_id=5000 GROUP BY day ORDER BY day",
};
const after = {
  adminPractice: "SELECT target_id,attempts,completions FROM learning_target_analytics WHERE kind='exercise' ORDER BY attempts DESC LIMIT 8",
  learnerPractice: "SELECT lesson_id,attempts,completions>0 AS completed FROM learning_exercise_summary WHERE user_id=5000",
  heatmap: "SELECT day,exercises n FROM user_daily_activity WHERE user_id=5000 AND day>='2026-08-01' AND day<='2026-09-07' ORDER BY day",
};
function measure(query: string, runs = 40) {
  const prepared = database.prepare(query);
  for (let index = 0; index < 5; index++) prepared.all();
  const times: number[] = [];
  for (let index = 0; index < runs; index++) {
    const start = performance.now(); prepared.all(); times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return {
    p50Ms: Number(times[Math.floor(times.length * 0.5)].toFixed(4)),
    p95Ms: Number(times[Math.floor(times.length * 0.95)].toFixed(4)),
    explain: database.prepare(`EXPLAIN QUERY PLAN ${query}`).all(),
  };
}
const oldResults = Object.fromEntries(Object.entries(before).map(([key, query]) => [key, measure(query)]));
const migrateStarted = performance.now();
for (const name of migrations.filter(name => name >= "0014" && name < "0016")) database.exec(readFileSync(resolve("migrations", name), "utf8"));
const migrationMs = Math.round(performance.now() - migrateStarted);
const newResults = Object.fromEntries(Object.entries(after).map(([key, query]) => [key, measure(query)]));
const result = {
  measuredAt: new Date().toISOString(), runtime: process.version, sqlite: database.prepare("SELECT sqlite_version() version").get(),
  cpu: cpus()[0]?.model ?? "unknown", storage: "in-memory SQLite; warm-cache sequential queries", users,
  exerciseAttempts: users * perUser, lessonRows: users, runs: 40, migrationMs,
  limitations: ["Local microbenchmark, not hosted D1 latency or 10k concurrent users", "No network, query queue, replica lag or Worker CPU cost is represented", "Additional trigger/index write amplification requires hosted measurement"],
  before: oldResults, after: newResults,
};
mkdirSync("docs/evidence", { recursive: true });
writeFileSync("docs/evidence/database-benchmark.json", JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
database.close();
