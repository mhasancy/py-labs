import { rawRun } from "@/db/client";
import { FEEDBACK_RETENTION_DAYS } from "@/lib/feedback-validation";

export interface PrivacyRetentionDatabase {
  prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<{ meta?: { changes?: number } }> } };
}

/** Bounded hourly job. Direct binding supports scheduled events without Next context. */
export async function purgeExpiredFeedback(db?: PrivacyRetentionDatabase, now = Date.now()): Promise<{ deleted: number }> {
  const cutoff = now - FEEDBACK_RETENTION_DAYS * 86_400_000;
  const deletion = "DELETE FROM feedback WHERE id IN (SELECT id FROM feedback WHERE created_at < ? ORDER BY created_at LIMIT 500)";
  const cleanup = "DELETE FROM feedback_daily_budget WHERE day < ?";
  const budgetCutoff = Math.floor(cutoff / 86_400_000);
  try {
    if (db) {
      const result = await db.prepare(deletion).bind(cutoff).run();
      await db.prepare(cleanup).bind(budgetCutoff).run();
      return { deleted: result.meta?.changes ?? 0 };
    }
    const deleted = await rawRun(deletion, cutoff);
    await rawRun(cleanup, budgetCutoff);
    return { deleted };
  } catch {
    console.error(JSON.stringify({ event: "privacy_retention_failed" }));
    throw new Error("Privacy retention failed");
  }
}
