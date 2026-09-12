import { spawnSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const DB_NAME = 'mahadi-labs';
const TIMESTAMP = new Date().toISOString().replace(/[:.]/g, '-');
const BACKUP_DIR = path.resolve('backups');

if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function runD1Query(query) {
  const singleLine = query.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/"/g, '\\"');
  const raw = execSync(`pnpm wrangler d1 execute ${DB_NAME} --remote --command "${singleLine}" --json`, {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
    shell: true
  });
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  if (start === -1 || end === -1) {
    throw new Error(`Could not find JSON in output:\nSTDOUT: ${raw}`);
  }
  const parsed = JSON.parse(raw.slice(start, end + 1));
  if (!parsed[0]?.success) {
    throw new Error(`D1 query failed: ${JSON.stringify(parsed[0]?.error || parsed)}`);
  }
  return parsed[0].results || [];
}

console.log('=== Step 1: Exporting Production Leaderboard Data ===');

// 1. Leaderboard joined with users
const leaderboardStandings = runD1Query(`
  SELECT 
    s.user_id AS userId,
    u.name AS userName,
    u.email AS userEmail,
    u.role AS userRole,
    s.xp,
    s.lessons_completed AS lessonsCompleted,
    s.exercises_passed AS exercisesPassed,
    s.quiz_points AS quizPoints,
    s.quizzes_taken AS quizzesTaken,
    s.answered,
    s.perfect_quizzes AS perfectQuizzes,
    s.playground_runs AS playgroundRuns,
    s.active,
    s.included,
    s.eligible
  FROM user_learning_stats s
  JOIN users u ON u.id = s.user_id
  WHERE s.xp > 0 OR s.lessons_completed > 0 OR s.quiz_points > 0
  ORDER BY s.xp DESC, s.lessons_completed DESC, s.name COLLATE NOCASE;
`);
console.log(`Found ${leaderboardStandings.length} learners with non-zero XP or learning progress.`);

// 2. Dump all relevant tables
const tablesToDump = [
  'user_learning_stats',
  'leaderboard_cache',
  'leaderboard_overrides',
  'user_xp_events',
  'user_daily_activity',
  'user_one_time_rewards',
  'user_worked_example_records',
  'user_timer_records',
  'user_name_penalties',
  'learning_quiz_best',
  'lesson_progress'
];

const dumpedTables = {};
for (const table of tablesToDump) {
  console.log(`Dumping table: ${table}...`);
  const rows = runD1Query(`SELECT * FROM ${table};`);
  dumpedTables[table] = rows;
  console.log(`  -> ${rows.length} rows`);
}

// 3. Save JSON Backup
const jsonBackupPath = path.join(BACKUP_DIR, `production_leaderboard_backup_${TIMESTAMP}.json`);
const fullBackupData = {
  timestamp: new Date().toISOString(),
  database: DB_NAME,
  summary: {
    totalRankedLearners: leaderboardStandings.length,
    tableCounts: Object.fromEntries(
      Object.entries(dumpedTables).map(([k, v]) => [k, v.length])
    )
  },
  leaderboardStandings,
  rawTables: dumpedTables
};

fs.writeFileSync(jsonBackupPath, JSON.stringify(fullBackupData, null, 2), 'utf8');
console.log(`Saved JSON backup to: ${jsonBackupPath}`);

// 4. Save Human-readable Markdown Summary
const mdSummaryPath = path.join(BACKUP_DIR, `LEADERBOARD_STANDINGS_${TIMESTAMP}.md`);
let mdContent = `# Production Leaderboard Backup (${new Date().toISOString()})\n\n`;
mdContent += `**Source Database:** \`${DB_NAME}\`\n\n`;
mdContent += `**Total Learners with XP/Progress:** ${leaderboardStandings.length}\n\n`;
mdContent += `| Rank | User ID | Name | Email | Total XP | Lessons Completed | Quiz Points | Quizzes Taken | Perfect Quizzes |\n`;
mdContent += `| :---: | :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: |\n`;

leaderboardStandings.forEach((row, idx) => {
  mdContent += `| ${idx + 1} | ${row.userId} | ${row.userName} | ${row.userEmail} | **${row.xp}** | ${row.lessonsCompleted} | ${row.quizPoints} | ${row.quizzesTaken} | ${row.perfectQuizzes} |\n`;
});

fs.writeFileSync(mdSummaryPath, mdContent, 'utf8');
console.log(`Saved Markdown summary to: ${mdSummaryPath}`);

// 5. Generate SQL Restore Script
const sqlRestorePath = path.join(BACKUP_DIR, `production_leaderboard_restore_${TIMESTAMP}.sql`);
let sqlStatements = `-- Production Leaderboard Restore Script
-- Generated at: ${new Date().toISOString()}
-- Database: ${DB_NAME}

-- 1. Restore user_learning_stats
`;

for (const row of dumpedTables.user_learning_stats) {
  sqlStatements += `UPDATE user_learning_stats SET xp = ${row.xp}, lessons_completed = ${row.lessons_completed}, exercises_passed = ${row.exercises_passed}, quiz_points = ${row.quiz_points}, quizzes_taken = ${row.quizzes_taken}, answered = ${row.answered}, perfect_quizzes = ${row.perfect_quizzes}, playground_runs = ${row.playground_runs}, active = ${row.active}, included = ${row.included} WHERE user_id = ${row.user_id};\n`;
}

sqlStatements += `\n-- 2. Restore leaderboard_cache\n`;
for (const row of dumpedTables.leaderboard_cache) {
  sqlStatements += `INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (${row.rank}, ${row.user_id}, ${row.total_xp}, ${row.updated_at});\n`;
}

sqlStatements += `\n-- 3. Restore user_daily_activity\n`;
for (const row of dumpedTables.user_daily_activity) {
  sqlStatements += `INSERT OR REPLACE INTO user_daily_activity (user_id, day, xp) VALUES (${row.user_id}, '${row.day}', ${row.xp});\n`;
}

sqlStatements += `\n-- 4. Restore user_xp_events\n`;
for (const row of dumpedTables.user_xp_events) {
  sqlStatements += `INSERT OR REPLACE INTO user_xp_events (id, user_id, amount, source, ref_id, idempotency_key, created_at) VALUES (${row.id}, ${row.user_id}, ${row.amount}, '${row.source}', ${row.ref_id ? `'${row.ref_id}'` : 'NULL'}, ${row.idempotency_key ? `'${row.idempotency_key}'` : 'NULL'}, ${row.created_at});\n`;
}

sqlStatements += `\n-- 5. Restore user_one_time_rewards\n`;
for (const row of dumpedTables.user_one_time_rewards) {
  sqlStatements += `INSERT OR REPLACE INTO user_one_time_rewards (user_id, reward_key, xp, awarded_at) VALUES (${row.user_id}, '${row.reward_key}', ${row.xp}, ${row.awarded_at});\n`;
}

sqlStatements += `\n-- 6. Restore user_worked_example_records\n`;
for (const row of dumpedTables.user_worked_example_records) {
  sqlStatements += `INSERT OR REPLACE INTO user_worked_example_records (user_id, example_id, xp, completed_at) VALUES (${row.user_id}, '${row.example_id}', ${row.xp}, ${row.completed_at});\n`;
}

sqlStatements += `\n-- 7. Restore user_timer_records\n`;
for (const row of dumpedTables.user_timer_records) {
  sqlStatements += `INSERT OR REPLACE INTO user_timer_records (user_id, lesson_id, seconds_read, completed, updated_at) VALUES (${row.user_id}, '${row.lesson_id}', ${row.seconds_read}, ${row.completed}, ${row.updated_at});\n`;
}

sqlStatements += `\n-- 8. Restore user_name_penalties\n`;
for (const row of dumpedTables.user_name_penalties) {
  sqlStatements += `INSERT OR REPLACE INTO user_name_penalties (user_id, penalty_count, last_penalty_at, total_penalty_xp) VALUES (${row.user_id}, ${row.penalty_count}, ${row.last_penalty_at}, ${row.total_penalty_xp});\n`;
}

sqlStatements += `\n-- 9. Restore learning_quiz_best\n`;
for (const row of dumpedTables.learning_quiz_best) {
  sqlStatements += `INSERT OR REPLACE INTO learning_quiz_best (user_id, scope, target_id, best_score, total, perfect, attempts) VALUES (${row.user_id}, '${row.scope}', '${row.target_id}', ${row.best_score}, ${row.total}, ${row.perfect}, ${row.attempts});\n`;
}

sqlStatements += `\n-- 10. Restore lesson_progress\n`;
for (const row of dumpedTables.lesson_progress) {
  sqlStatements += `INSERT OR REPLACE INTO lesson_progress (user_id, lesson_id, module_id, completed, viewed_at, completed_at) VALUES (${row.user_id}, '${row.lesson_id}', '${row.module_id}', ${row.completed}, ${row.viewed_at}, ${row.completed_at ? row.completed_at : 'NULL'});\n`;
}

fs.writeFileSync(sqlRestorePath, sqlStatements, 'utf8');
console.log(`Saved SQL restore script to: ${sqlRestorePath}`);

console.log('\n=== Step 2: Executing Production Reset (Restart From Zero) ===');

// Prepare reset SQL script file to execute atomically via wrangler
const resetSqlPath = path.join(BACKUP_DIR, `reset_production_leaderboard.sql`);
const resetSql = `
UPDATE user_learning_stats SET
  xp = 0,
  lessons_completed = 0,
  exercises_passed = 0,
  quiz_points = 0,
  quizzes_taken = 0,
  answered = 0,
  perfect_quizzes = 0,
  playground_runs = 0;

DELETE FROM leaderboard_cache;
DELETE FROM user_xp_events;
DELETE FROM user_daily_activity;
DELETE FROM user_one_time_rewards;
DELETE FROM user_worked_example_records;
DELETE FROM user_timer_records;
DELETE FROM user_name_penalties;
`;

fs.writeFileSync(resetSqlPath, resetSql, 'utf8');
console.log(`Executing reset on D1 database ${DB_NAME}...`);
execSync(`pnpm wrangler d1 execute ${DB_NAME} --remote --file="${resetSqlPath}"`, {
  stdio: 'inherit'
});
console.log('Reset executed successfully on Cloudflare D1!');

console.log('\n=== Step 3: Verifying Reset on Production D1 ===');
const verifyResult = runD1Query(`
  SELECT 
    (SELECT COUNT(*) FROM user_learning_stats WHERE xp > 0) AS users_with_xp,
    (SELECT COUNT(*) FROM leaderboard_cache) AS leaderboard_cache_count,
    (SELECT COUNT(*) FROM user_xp_events) AS xp_events_count,
    (SELECT COUNT(*) FROM user_daily_activity) AS daily_activity_count,
    (SELECT COUNT(*) FROM user_one_time_rewards) AS one_time_rewards_count,
    (SELECT COUNT(*) FROM user_worked_example_records) AS worked_example_records_count,
    (SELECT COUNT(*) FROM user_timer_records) AS timer_records_count,
    (SELECT COUNT(*) FROM user_name_penalties) AS name_penalties_count;
`);

console.log('Verification Counts:');
console.table(verifyResult);

console.log('\nProduction Leaderboard Reset Complete! All stats are restarted from zero.');
