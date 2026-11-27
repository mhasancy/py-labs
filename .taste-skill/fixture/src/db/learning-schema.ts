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

export const userTimerRecords = sqliteTable("user_timer_records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  timerKey: text("timer_key").notNull(),
  activeSeconds: integer("active_seconds").notNull().default(0),
  completed: integer("completed").notNull().default(0),
  xpAwarded: integer("xp_awarded").notNull().default(0),
  completedAt: integer("completed_at"),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  uniqueIndex("timer_records_unique").on(table.userId, table.timerKey),
  index("timer_records_user_idx").on(table.userId, table.timerKey),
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
