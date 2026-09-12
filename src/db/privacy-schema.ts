import { integer, sqliteTable } from "drizzle-orm/sqlite-core";

/** Counters survive feedback deletion; enforcement lives in migration triggers. */
export const feedbackDailyBudget = sqliteTable("feedback_daily_budget", {
  day: integer("day").primaryKey(),
  submissions: integer("submissions").notNull().default(0),
  bytes: integer("bytes").notNull().default(0),
});
