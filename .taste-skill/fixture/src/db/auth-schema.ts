import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
/** Migration 0009 owns these tables; never create them at application boot. */
export const rateLimitBuckets = sqliteTable("rate_limit_buckets", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull(),
  resetAt: integer("reset_at").notNull(),
}, (table) => [index("rate_limit_expiry_idx").on(table.resetAt)]);
