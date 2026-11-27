import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
export const operationalMetrics = sqliteTable("operational_metrics", {
  bucketStart: integer("bucket_start").notNull(),
  event: text("event", { enum: ["server_error", "client_runtime", "client_rejection", "error_boundary", "runner_initialization"] }).notNull(),
  count: integer("count").notNull().default(1),
}, (table) => [primaryKey({ columns: [table.bucketStart, table.event] })]);
