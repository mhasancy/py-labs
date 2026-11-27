/**
 * Native local D1 row-read benchmark. Run: node script/benchmark-d1-reads.mjs
 * Requires the locked Wrangler installation; no Cloudflare account or network.
 * Uses only disposable synthetic learners. Never reads an application database.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const fromWrangler = createRequire(require.resolve("wrangler/package.json"));
const { Miniflare, convertV4MiniflareOptions } = fromWrangler("miniflare");
const { unstable_splitSqlQuery: splitSql } = fromWrangler("wrangler");
const queryFile = resolve(root, "script/fixtures/d1-read-queries.json");
const queryText = await readFile(queryFile, "utf8");
const queries = JSON.parse(queryText);
const stamp = Date.parse("2026-09-08T12:00:00Z");
const users = 15;
const scenarios = [15_000, 150_000];
const repetitions = 3;
const migrations = (await readdir(resolve(root, "migrations")))
  .filter(name => /^\d+_.+\.sql$/.test(name)).sort();

const runtime = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  compatibilityDate: "2026-09-02",
  d1Databases: ["DB"],
  cf: false,
  unsafeRegisterWorker: false,
  script: `export default {async fetch(request,env) {
    try {
      const statements=await request.json();
      return Response.json(await env.DB.batch(statements.map(({sql,params=[]})=>env.DB.prepare(sql).bind(...params))));
    } catch(error) { return new Response(String(error),{status:500}); }
  }}`,
}));

async function batch(statements) {
  const response = await runtime.dispatchFetch("http://benchmark.invalid/sql", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(statements),
  });
  assert.equal(response.status, 200, await response.clone().text());
  const results = await response.json();
  for (const result of results) {
    assert.equal(result.success, true);
    assert.equal(result.meta.served_by, "miniflare.db");
    for (const metric of ["rows_read", "rows_written"]) {
      assert.ok(Number.isSafeInteger(result.meta[metric]) && result.meta[metric] >= 0,
        `Native D1 did not return a valid ${metric}`);
    }
  }
  return results;
}

async function sql(statement, ...params) {
  return (await batch([{ sql: statement, params }]))[0];
}

async function insertRange(first, last, insertSql) {
  for (let start = first; start <= last; start += 1000) {
    const end = Math.min(last, start + 999);
    await sql(`WITH RECURSIVE seq(n) AS (SELECT ? UNION ALL SELECT n+1 FROM seq WHERE n<?)
      ${insertSql}`, start, end, stamp);
  }
}

async function measure(query) {
  const samples = [];
  let resultSha256;
  for (let index = 0; index < repetitions; index++) {
    const result = await sql(query.sql, ...query.params);
    const digest = createHash("sha256").update(JSON.stringify(result.results)).digest("hex");
    if (index === 0) resultSha256 = digest;
    else assert.equal(digest, resultSha256, `Result changed between repetitions: ${query.name}`);
    samples.push({ rowsRead: result.meta.rows_read, rowsWritten: result.meta.rows_written,
      returnedRows: result.results.length });
  }
  const plan = await sql(`EXPLAIN QUERY PLAN ${query.sql}`, ...query.params);
  return { ...query, rowsRead: samples[0].rowsRead, rowsWritten: samples[0].rowsWritten,
    returnedRows: samples[0].returnedRows, resultSha256, samples, plan: plan.results };
}

const evidence = {
  measuredAt: new Date().toISOString(),
  runtime: "Wrangler-pinned Miniflare/workerd native D1 binding (local)",
  node: process.version,
  wrangler: require("wrangler/package.json").version,
  hosted: false,
  syntheticUsers: users,
  repetitions,
  queryFixtureSha256: createHash("sha256").update(queryText).digest("hex"),
  migrations,
  interpretation: [
    "Counts are actual local D1Result.meta.rows_read/rows_written, not elapsed-time estimates or returned-row counts.",
    "Original v1.5 SQL is run against the current indexed schema. This isolates SQL shape and gives the old query the benefit of newer indexes; it is not a full historical v1.5 deployment replay.",
    "v1.5 leaderboard measurements represent a cache miss. A warm old isolate cache could avoid that query, but misses were not shared across isolates.",
    "Each scenario has 15 synthetic learners, half exercise and half verified quiz attempts, and a separate playground-activity history equal to half the learning attempts.",
    "All database migrations, fixture inserts, and EXPLAIN calls are excluded from read-query measurements. They have their own costs.",
    "These are selected SQL calls, not a complete page/request/day workload. Authentication, writes, notification counts, maintenance, triggers and background work still consume database rows.",
    "Read replicas distribute reads but do not exempt their scanned rows from D1 usage accounting.",
    "No hosted latency, replica routing, Cloudflare billing reconciliation or concurrent-user capacity is demonstrated.",
  ],
  scenarios: [],
};

try {
  for (const name of migrations) {
    const migration = await readFile(resolve(root, "migrations", name), "utf8");
    await batch(splitSql(migration).map(statement => ({ sql: statement })));
  }
  for (let user = 1; user <= users; user++) {
    await sql("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(?,?,?,?,?,?)",
      user, `row-benchmark-${user}@example.invalid`, `row-bench-${user}`,
      `Synthetic learner ${String(user).padStart(2, "0")}`, "", stamp - 100 * 86_400_000);
    await sql("INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(?,'what-is-python','basics',1,?,?)",
      user, stamp, stamp);
  }

  let previousAttempts = 0;
  let previousNotifications = 0;
  for (const learningAttempts of scenarios) {
    const each = learningAttempts / 2;
    await insertRange(previousAttempts + 1, each,
      `INSERT INTO exercise_attempts(user_id,lesson_id,passed,practice_completed,created_at)
       SELECT 1+(n-1)%15,'practice-'||(((n-1)/15)%10),0,(n%3=0),? - (((n-1)/15)%30)*86400000 FROM seq`);
    await insertRange(previousAttempts + 1, each,
      `INSERT INTO issued_assessment_attempts(id,user_id,scope,target_id,curriculum_revision,questions_json,created_at,expires_at)
       SELECT 'synthetic-issued-'||n,1+(n-1)%15,'lesson','quiz-'||(((n-1)/15)%10),'synthetic-benchmark',
       '[{},{},{},{},{},{},{},{},{},{}]',stamp-1000,stamp+600000 FROM (SELECT n,? - (((n-1)/15)%30)*86400000 AS stamp FROM seq)`);
    await insertRange(previousAttempts + 1, each,
      `INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,verified,issued_attempt_id,answers,created_at)
       SELECT 1+(n-1)%15,'lesson','quiz-'||(((n-1)/15)%10),7+n%4,10,1,'synthetic-issued-'||n,'[]',? - (((n-1)/15)%30)*86400000 FROM seq`);
    await insertRange(previousAttempts + 1, each,
      `INSERT INTO activity(user_id,kind,detail,created_at)
       SELECT 1+(n-1)%15,'playground',NULL,? - (((n-1)/15)%30)*86400000 FROM seq`);
    const notifications = learningAttempts / 10;
    await insertRange(previousNotifications + 1, notifications,
      `INSERT INTO notifications(id,user_id,title,message,created_at)
       SELECT n,CASE WHEN n%3=0 THEN NULL ELSE 1+(n-1)%15 END,'Synthetic notice','Synthetic benchmark only',?+n FROM seq`);
    await sql(`INSERT OR IGNORE INTO notification_reads(notification_id,user_id,read_at)
      SELECT id,8,? FROM notifications WHERE (user_id IS NULL OR user_id=8) AND id%2=0`, stamp);
    await sql(`INSERT OR IGNORE INTO notification_dismissals(notification_id,user_id,dismissed_at)
      SELECT id,8,? FROM notifications WHERE (user_id IS NULL OR user_id=8) AND id%4=0`, stamp);
    previousAttempts = each;
    previousNotifications = notifications;

    const scenario = { learningAttempts, exerciseAttempts: each, quizAttempts: each,
      playgroundActivities: each, calendarDaysOfAttemptHistory: 30, notifications, queries: [] };
    for (const query of queries) scenario.queries.push(await measure(query));
    for (const name of ["playgroundCount", "notificationFeed"]) {
      const before = scenario.queries.find(query => query.name === name && query.group === "v1.7-before-followup");
      const after = scenario.queries.find(query => query.name === name && query.group === "v1.7.1");
      assert.equal(after?.resultSha256, before?.resultSha256, `Follow-up query changed results: ${name}`);
    }
    evidence.scenarios.push(scenario);
    console.log(`[D1 row benchmark] Measured ${learningAttempts} learning attempts and ${notifications} notifications.`);
  }

  // Deliberately newer legacy/unverified history tests the partial verified index.
  // These extra rows are added AFTER the primary comparison scenarios above.
  const extraUnverifiedAttempts = 15_000;
  await insertRange(1, extraUnverifiedAttempts,
    `INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,verified,created_at)
     SELECT 1+(n-1)%15,'lesson','legacy-synthetic',0,10,0,?+n FROM seq`);
  const indexProbes = [
    {
      name: "recentVerifiedQuizzes", source: "src/db/queries/analytics.ts recentQuizAttempts",
      sql: `SELECT id, scope, target_id AS targetId, score, total, created_at AS createdAt
        FROM quiz_attempts WHERE user_id = ? AND verified=1 ORDER BY created_at DESC LIMIT ?`,
      params: [8, 10], index: "quiz_verified_user_recent",
      create: "CREATE INDEX quiz_verified_user_recent ON quiz_attempts(user_id,created_at DESC) WHERE verified=1",
    },
    {
      name: "expiredUnfinishedAssessmentCleanup", source: "src/app/api/internal/maintenance/route.ts",
      sql: "DELETE FROM issued_assessment_attempts WHERE id IN (SELECT id FROM issued_assessment_attempts WHERE finalized_at IS NULL AND expires_at < ? LIMIT 5000)",
      params: [stamp - 86_400_000], index: "issued_unfinished_expiry",
      create: "CREATE INDEX issued_unfinished_expiry ON issued_assessment_attempts(expires_at) WHERE finalized_at IS NULL",
    },
  ];
  evidence.indexComparisons = [];
  for (const probe of indexProbes) {
    await sql(`DROP INDEX ${probe.index}`);
    const before = await measure({ name: probe.name, group: "v1.7-indexes", source: probe.source,
      sql: probe.sql, params: probe.params });
    await sql(probe.create);
    const after = await measure({ name: probe.name, group: "v1.7.1-indexes", source: probe.source,
      sql: probe.sql, params: probe.params });
    assert.equal(after.resultSha256, before.resultSha256, `Partial index changed results: ${probe.name}`);
    evidence.indexComparisons.push({ index: probe.index, additionalUnverifiedQuizAttempts: extraUnverifiedAttempts,
      baselineLearningAttempts: scenarios.at(-1), finalizedIssuedAttempts: previousAttempts,
      note: "Only the named 0016 partial index is removed/recreated; all other current indexes and triggers remain. No unfinished issued attempts exist, so maintenance must inspect finalized history only when the index cannot exclude it.",
      before, after });
  }

  await sql(`INSERT INTO issued_assessment_attempts(id,user_id,scope,target_id,curriculum_revision,questions_json,created_at,expires_at)
    VALUES('synthetic-write-probe',8,'lesson','quiz-0','synthetic-benchmark','[{},{},{},{},{},{},{},{},{},{}]',?,?)`,stamp-1000,stamp+600000);
  const writeProbes = [
    { name: "playgroundActivityInsert", sql: "INSERT INTO activity(user_id,kind,detail,created_at) VALUES(8,'playground',NULL,?)", params: [stamp] },
    { name: "exercisePracticeInsert", sql: "INSERT INTO exercise_attempts(user_id,lesson_id,passed,practice_completed,created_at) VALUES(8,'practice-0',0,1,?)", params: [stamp] },
    { name: "verifiedQuizInsert", sql: "INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,verified,issued_attempt_id,answers,created_at) VALUES(8,'lesson','quiz-0',10,10,1,'synthetic-write-probe','[]',?)", params: [stamp] },
  ];
  evidence.writeProbes = [];
  for (const probe of writeProbes) {
    const result = await sql(probe.sql, ...probe.params);
    evidence.writeProbes.push({ ...probe, rowsRead: result.meta.rows_read, rowsWritten: result.meta.rows_written,
      changes: result.meta.changes, note: "One direct SQL mutation, including its native index/trigger effects; not the complete authenticated Server Action." });
  }
  const output = resolve(root, "docs/evidence/d1-row-reads.json");
  await mkdir(resolve(root, "docs/evidence"), { recursive: true });
  await writeFile(output, JSON.stringify(evidence, null, 2) + "\n");
  for (const scenario of evidence.scenarios) {
    console.table(scenario.queries.map(({ group, name, rowsRead, returnedRows }) => ({
      learningAttempts: scenario.learningAttempts, group, name, rowsRead, returnedRows,
    })));
  }
  console.log(`Saved ${output}`);
} finally {
  await runtime.dispose();
}
