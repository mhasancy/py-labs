/**
 * Recalibrates platform-related XP and resets course/quiz/practice XP.
 * 
 * Rules:
 * 1. Google Account: +10 XP if linked previously.
 * 2. Security Questions: +10 XP if configured previously.
 * 3. Phone Verification: +10 XP if verified previously.
 * 4. Meaningful Name: +20 XP if valid, warning if not meaningful.
 * 5. One-time exploration milestones: restored if previously completed.
 * 6. Remove all quizzes, exams, exercises, worked examples, cheat sheets, timers, and practice XP.
 */
import { validateNameMeaningfulness } from "../src/lib/xp/contracts";
import { execSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

interface UserRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  phone_verified_at: number | null;
  role: string;
  force_name_change?: number;
}

interface OauthRow {
  user_id: number;
  provider: string;
}

interface SecQRow {
  user_id: number;
  count: number;
}

interface BackupRewardRow {
  user_id: number;
  reward_key: string;
  xp_awarded: number;
}

function run() {
  const isRemote = process.argv.includes("--remote");
  console.log(`\n======================================================`);
  console.log(`Starting XP Audit & Recalibration (${isRemote ? "REMOTE D1" : "LOCAL SQLITE"})`);
  console.log(`======================================================\n`);

  function queryD1<T>(sql: string): T[] {
    const cmd = `npx wrangler d1 execute DB ${isRemote ? "--remote" : "--local"} --json --command="${sql.replace(/"/g, '\\"')}"`;
    const out = execSync(cmd, { encoding: "utf8", stdio: ["pipe", "pipe", "ignore"] });
    const parsed = JSON.parse(out);
    return (parsed[0]?.results ?? []) as T[];
  }

  // 1. Fetch data
  console.log("Fetching users, oauth accounts, security questions, and backup rewards...");
  const users = queryD1<UserRow>("SELECT id, name, email, phone, phone_verified_at, role FROM users ORDER BY id ASC;");
  const oauths = queryD1<OauthRow>("SELECT user_id, provider FROM oauth_accounts WHERE provider = 'google';");
  const secQuestions = queryD1<SecQRow>("SELECT user_id, COUNT(*) as count FROM security_questions GROUP BY user_id;");
  
  let backupRewards: BackupRewardRow[] = [];
  try {
    backupRewards = queryD1<BackupRewardRow>("SELECT user_id, reward_key, xp_awarded FROM backup_user_one_time_rewards;");
  } catch {
    console.log("Note: backup_user_one_time_rewards table not found or empty, relying on primary tables.");
  }

  const googleUserIds = new Set<number>([
    ...oauths.map((o) => o.user_id),
    ...backupRewards.filter((r) => r.reward_key === "action_google_login").map((r) => r.user_id),
  ]);

  const secQUserIds = new Set<number>([
    ...secQuestions.filter((s) => s.count >= 2).map((s) => s.user_id),
    ...backupRewards.filter((r) => r.reward_key === "action_security_questions").map((r) => r.user_id),
  ]);

  const phoneVerifiedUserIds = new Set<number>([
    ...users.filter((u) => u.phone_verified_at !== null).map((u) => u.id),
    ...backupRewards.filter((r) => r.reward_key === "action_phone_verified").map((r) => r.user_id),
  ]);

  const explorationRewardsByUser = new Map<number, Set<string>>();
  const explorationKeys = new Set([
    "first_playground",
    "first_bookmark",
    "first_xp_tracker",
    "first_file_upload",
    "first_privacy",
    "first_terms",
    "first_reference",
    "first_bookmarks_visit",
    "first_note",
    "first_goal",
  ]);

  for (const r of backupRewards) {
    if (explorationKeys.has(r.reward_key)) {
      if (!explorationRewardsByUser.has(r.user_id)) {
        explorationRewardsByUser.set(r.user_id, new Set());
      }
      explorationRewardsByUser.get(r.user_id)!.add(r.reward_key);
    }
  }

  const sqlStatements: string[] = [
    "PRAGMA foreign_keys = OFF;",
    // Clear course/quiz/exam/practice tables
    "DELETE FROM lesson_progress;",
    "DELETE FROM quiz_attempts;",
    "DELETE FROM learning_quiz_best;",
    "DELETE FROM exercise_attempts;",
    "DELETE FROM user_exercise_records;",
    "DELETE FROM user_worked_example_records;",
    "DELETE FROM user_timer_records;",
    "DELETE FROM user_notification_xp;",
    "DELETE FROM user_daily_activity;",
    "DELETE FROM leaderboard_cache;",
    "DELETE FROM achievements;",
    "DELETE FROM review_items;",
    "DELETE FROM certificate_issuance;",
    "DELETE FROM user_one_time_rewards;",
    "DELETE FROM user_xp_events;",
    "DELETE FROM user_name_penalties;",
    "UPDATE user_learning_stats SET xp = 0, lessons_completed = 0, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0;",
  ];

  console.log("\n---------------- AUDIT & RECALIBRATION LOGS ----------------");
  let totalPlatformXpAwarded = 0;
  let meaningfulNamesCount = 0;
  let warningNamesCount = 0;
  const now = Date.now();

  for (const user of users) {
    console.log(`\n--- User ID ${user.id}: "${user.name}" (${user.email}) ---`);
    let userXp = 0;
    const rewardsToInsert: { key: string; amount: number; detail: string }[] = [];

    // 1. Google Account
    if (googleUserIds.has(user.id)) {
      userXp += 10;
      rewardsToInsert.push({
        key: "action_google_login",
        amount: 10,
        detail: "Google account linked",
      });
      console.log(`  [+] Google Account Linked: +10 XP`);
    } else {
      console.log(`  [-] Google Account: Not linked`);
    }

    // 2. Security Questions
    if (secQUserIds.has(user.id)) {
      userXp += 10;
      rewardsToInsert.push({
        key: "action_security_questions",
        amount: 10,
        detail: "Security questions configured",
      });
      console.log(`  [+] Security Questions: +10 XP`);
    } else {
      console.log(`  [-] Security Questions: Not configured`);
    }

    // 3. Phone Verification
    if (phoneVerifiedUserIds.has(user.id)) {
      userXp += 10;
      rewardsToInsert.push({
        key: "action_phone_verified",
        amount: 10,
        detail: "Phone verified",
      });
      console.log(`  [+] Phone Verification: +10 XP`);
    } else {
      console.log(`  [-] Phone Verification: Not verified`);
    }

    // 4. Meaningful Name
    const nameCheck = validateNameMeaningfulness(user.name);
    if (nameCheck.valid) {
      userXp += 20;
      meaningfulNamesCount++;
      console.log(`  [+] Meaningful Name Check: PASSED ("${user.name}"): +20 XP`);
      sqlStatements.push(
        `INSERT INTO user_name_penalties (user_id, is_meaningful, meaningful_reward_granted, penalty_applied, created_at, updated_at) VALUES (${user.id}, 1, 1, 0, ${now}, ${now}) ON CONFLICT(user_id) DO UPDATE SET is_meaningful=1, meaningful_reward_granted=1, penalty_applied=0;`
      );
      sqlStatements.push(`UPDATE users SET force_name_change = 0 WHERE id = ${user.id};`);
      sqlStatements.push(
        `INSERT INTO user_xp_events (user_id, amount, source, target_id, detail, created_at) VALUES (${user.id}, 20, 'name_reward', NULL, 'Set a meaningful first and second name', ${now});`
      );
    } else {
      warningNamesCount++;
      console.log(`  [!] WARNING: Name "${user.name}" is NOT meaningful: ${nameCheck.reason ?? "Must contain real first and last name"}. +0 XP`);
      sqlStatements.push(
        `INSERT INTO user_name_penalties (user_id, is_meaningful, meaningful_reward_granted, penalty_applied, non_meaningful_since, created_at, updated_at) VALUES (${user.id}, 0, 0, 0, ${now}, ${now}, ${now}) ON CONFLICT(user_id) DO UPDATE SET is_meaningful=0, meaningful_reward_granted=0, penalty_applied=0, non_meaningful_since=COALESCE(non_meaningful_since, ${now});`
      );
      sqlStatements.push(`UPDATE users SET force_name_change = 1 WHERE id = ${user.id};`);
    }

    // 5. Exploration Milestones
    const userExploration = explorationRewardsByUser.get(user.id);
    if (userExploration && userExploration.size > 0) {
      for (const rewardKey of userExploration) {
        userXp += 5;
        rewardsToInsert.push({
          key: rewardKey,
          amount: 5,
          detail: `One-time reward: ${rewardKey}`,
        });
        console.log(`  [+] Restored Exploration Reward: ${rewardKey}: +5 XP`);
      }
    }

    // Generate SQL for one-time rewards and events
    for (const r of rewardsToInsert) {
      sqlStatements.push(
        `INSERT INTO user_one_time_rewards (user_id, reward_key, xp_awarded, created_at) VALUES (${user.id}, '${r.key}', ${r.amount}, ${now}) ON CONFLICT(user_id, reward_key) DO NOTHING;`
      );
      sqlStatements.push(
        `INSERT INTO user_xp_events (user_id, amount, source, target_id, detail, created_at) VALUES (${user.id}, ${r.amount}, 'one_time', '${r.key}', '${r.detail}', ${now});`
      );
    }

    // 6. Update user_learning_stats
    sqlStatements.push(
      `UPDATE user_learning_stats SET xp = ${userXp}, lessons_completed = 0, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = ${user.id};`
    );

    console.log(`  => TOTAL RECALIBRATED XP for User ${user.id}: ${userXp} XP`);
    totalPlatformXpAwarded += userXp;
  }

  sqlStatements.push("PRAGMA foreign_keys = ON;");

  console.log("\n------------------------------------------------------");
  console.log(`Total Users Processed: ${users.length}`);
  console.log(`Meaningful Names: ${meaningfulNamesCount}`);
  console.log(`Non-meaningful Names Flagged with Warning: ${warningNamesCount}`);
  console.log(`Total Platform XP Recalibrated: ${totalPlatformXpAwarded} XP`);
  console.log("------------------------------------------------------\n");

  // Write SQL file
  const outPath = path.join(process.cwd(), "script", "recalibrate_platform_xp.sql");
  fs.writeFileSync(outPath, sqlStatements.join("\n"), "utf8");
  console.log(`Generated migration SQL at: ${outPath}`);

  if (process.argv.includes("--execute")) {
    console.log(`\nExecuting SQL directly on ${isRemote ? "REMOTE D1" : "LOCAL SQLITE"}...`);
    const execCmd = `npx wrangler d1 execute DB ${isRemote ? "--remote" : "--local"} --file="${outPath}"`;
    execSync(execCmd, { stdio: "inherit" });
    console.log("\nExecution completed successfully!");
  } else {
    console.log("\nTo execute this migration against remote D1, run with --execute --remote:");
    console.log("  npx tsx script/recalibrate-database-xp.ts --remote --execute");
  }
}

try {
  run();
} catch (err) {
  console.error("Error during recalibration:", err);
  process.exit(1);
}
