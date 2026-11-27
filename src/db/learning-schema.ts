/** Tables materialized by migration 0011 & 0018; unified XP and learning state. */
import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { users, notifications } from "./schema";

export const userLearningStats = sqliteTable("user_learning_stats", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  playgroundRuns: integer("playground_runs").notNull().default(0),
  active: integer("active").notNull(),
  included: integer("included").notNull(),
  lessonsCompleted: integer("lessons_completed").notNull().default(0),
  exercisesPassed: integer("exercises_passed").notNull().default(0),
  quizPoints: integer("quiz_points").notNull().default(0),
  quizzesTaken: integer("quizzes_taken").notNull().default(0),
  answered: integer("answered").notNull().default(0),
  perfectQuizzes: integer("perfect_quizzes").notNull().default(0),
  xp: integer("xp").notNull().default(0),
  /** Display-only sum of events outside quiz, lesson and exercise (0027). */
  otherXp: integer("other_xp").notNull().default(0),
  eligible: integer("eligible").generatedAlwaysAs(sql`active = 1 AND included = 1`, { mode: "stored" }),
}, (table) => [index("learning_rank").on(table.eligible, sql`${table.xp} DESC`, sql`${table.lessonsCompleted} DESC`, sql`${table.name} COLLATE NOCASE`, table.userId)]);

export const learningQuizBest = sqliteTable("learning_quiz_best", {
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  scope: text("scope").notNull(),
  targetId: text("target_id").notNull(),
  bestScore: integer("best_score").notNull(),
  total: integer("total").notNull(),
  perfect: integer("perfect").notNull(),
  attempts: integer("attempts").notNull(),
}, (table) => [primaryKey({ columns: [table.userId, table.scope, table.targetId] })]);

export const userOneTimeRewards = sqliteTable("user_one_time_rewards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  rewardKey: text("reward_key").notNull(),
  xpAwarded: integer("xp_awarded").notNull().default(0),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  uniqueIndex("one_time_rewards_unique").on(table.userId, table.rewardKey),
  index("one_time_rewards_user_idx").on(table.userId, table.rewardKey),
]);

export const userExerciseRecords = sqliteTable("user_exercise_records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  exerciseId: text("exercise_id").notNull(),
  status: text("status").notNull(),
  xpAwarded: integer("xp_awarded").notNull().default(0),
  hintsUsed: integer("hints_used").notNull().default(0),
  code: text("code"),
  solvedAt: integer("solved_at"),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  uniqueIndex("exercise_records_unique").on(table.userId, table.exerciseId),
  index("exercise_records_user_idx").on(table.userId, table.exerciseId),
]);

export const userWorkedExampleRecords = sqliteTable("user_worked_example_records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  lessonId: text("lesson_id").notNull(),
  xpAwarded: integer("xp_awarded").notNull().default(2),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  uniqueIndex("worked_example_unique").on(table.userId, table.lessonId),
  index("worked_example_user_idx").on(table.userId, table.lessonId),
]);

export const userNotificationXp = sqliteTable("user_notification_xp", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  notificationId: integer("notification_id").notNull().references(() => notifications.id, { onDelete: "cascade" }),
  xpAwarded: integer("xp_awarded").notNull().default(2),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  uniqueIndex("notification_xp_unique").on(table.userId, table.notificationId),
  index("notification_xp_user_idx").on(table.userId, table.notificationId),
]);

export const userNamePenalties = sqliteTable("user_name_penalties", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  isMeaningful: integer("is_meaningful").notNull().default(0),
  meaningfulRewardGranted: integer("meaningful_reward_granted").notNull().default(0),
  penaltyApplied: integer("penalty_applied").notNull().default(0),
  nonMeaningfulSince: integer("non_meaningful_since"),
  lastPenalizedDay: text("last_penalized_day"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const userXpEvents = sqliteTable("user_xp_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  source: text("source").notNull(),
  targetId: text("target_id"),
  detail: text("detail"),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("xp_events_user_idx").on(table.userId, sql`${table.createdAt} DESC`),
]);

/** Append-only XP ledger (migration 0030); write through src/lib/xp/ledger.ts only. */
export const xpLedger = sqliteTable("xp_ledger", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  source: text("source").notNull(),
  targetId: text("target_id"),
  courseId: text("course_id"),
  idempotencyKey: text("idempotency_key").notNull(),
  createdAt: integer("created_at").notNull(),
  seasonId: text("season_id").generatedAlwaysAs(sql`CASE WHEN source = 'legacy' THEN NULL ELSE
      strftime('%Y', created_at / 1000, 'unixepoch') || '-S' ||
      ((CAST(strftime('%m', created_at / 1000, 'unixepoch') AS INTEGER) + 3) / 4)
    END`, { mode: "stored" }),
}, (table) => [
  uniqueIndex("xp_ledger_idempotency_key").on(table.idempotencyKey),
  index("xp_ledger_user_time").on(table.userId, sql`${table.createdAt} DESC`),
  index("xp_ledger_user_target").on(table.userId, table.source, table.targetId, table.amount),
  // Migration 0032: the season summary guards' per-learner aggregate.
  index("xp_ledger_user_season").on(table.userId, table.seasonId, table.courseId, table.source, table.amount, table.createdAt)
    .where(sql`${table.seasonId} IS NOT NULL`),
]);

/**
 * Frozen pre-switch credit (migration 0031, XP plan X2): XP the current rules
 * treat as already paid for one learner, source and target, net of the ledger
 * rows the 0030 bridges wrote for it. Never written after the migration.
 */
export const xpAwardBaseline = sqliteTable("xp_award_baseline", {
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  source: text("source").notNull(),
  targetId: text("target_id").notNull(),
  credit: integer("credit").notNull(),
}, (table) => [
  primaryKey({ columns: [table.userId, table.source, table.targetId] }),
]);

/**
 * Season summaries (migration 0032, XP plan X3), derived from `xp_ledger` by
 * its insert trigger and guarded to equal it. Read-only for application code.
 * `reachedAt` is the learner's latest award time in that season.
 */
export const userSeasonCourseXp = sqliteTable("user_season_course_xp", {
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  seasonId: text("season_id").notNull(),
  courseId: text("course_id").notNull(),
  xp: integer("xp").notNull(),
  lessonsCompleted: integer("lessons_completed").notNull(),
  reachedAt: integer("reached_at").notNull(),
}, (table) => [
  primaryKey({ columns: [table.userId, table.seasonId, table.courseId] }),
  index("season_course_rank").on(table.seasonId, table.courseId, sql`${table.xp} DESC`, sql`${table.lessonsCompleted} DESC`, table.reachedAt, table.userId),
]);

export const userSeasonXp = sqliteTable("user_season_xp", {
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  seasonId: text("season_id").notNull(),
  xp: integer("xp").notNull(),
  lessonsCompleted: integer("lessons_completed").notNull(),
  reachedAt: integer("reached_at").notNull(),
}, (table) => [
  primaryKey({ columns: [table.userId, table.seasonId] }),
  index("season_rank").on(table.seasonId, sql`${table.xp} DESC`, sql`${table.lessonsCompleted} DESC`, table.reachedAt, table.userId),
]);

/**
 * Season close (migration 0033, XP plan X4). `closedAt` is set once by the
 * close job, together with both archives; guards refuse any later change.
 * Archives hold ids, rank and XP only. Read-only for application code.
 */
export const seasons = sqliteTable("seasons", {
  seasonId: text("season_id").primaryKey(),
  startsAt: integer("starts_at").notNull(),
  endsAt: integer("ends_at").notNull(),
  closedAt: integer("closed_at"),
  archivedRows: integer("archived_rows").notNull().default(0),
});

export const seasonArchive = sqliteTable("season_archive", {
  seasonId: text("season_id").notNull().references(() => seasons.seasonId),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  rank: integer("rank").notNull(),
  xp: integer("xp").notNull(),
}, (table) => [
  primaryKey({ columns: [table.seasonId, table.userId] }),
  uniqueIndex("season_archive_rank").on(table.seasonId, table.rank),
  index("season_archive_user").on(table.userId, table.seasonId, table.rank),
]);

export const seasonCourseArchive = sqliteTable("season_course_archive", {
  seasonId: text("season_id").notNull().references(() => seasons.seasonId),
  courseId: text("course_id").notNull(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  rank: integer("rank").notNull(),
  xp: integer("xp").notNull(),
}, (table) => [
  primaryKey({ columns: [table.seasonId, table.courseId, table.userId] }),
  uniqueIndex("season_course_archive_rank").on(table.seasonId, table.courseId, table.rank),
  index("season_course_archive_user").on(table.userId, table.seasonId, table.courseId, table.rank),
]);
