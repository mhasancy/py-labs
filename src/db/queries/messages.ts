/**
 * Server-only one-time messages (migration 0037). The operator sends a learner a
 * short plain-text message, usually a reply to their feedback. It is shown once:
 * the learner's next page load claims it atomically and the dialog shows it.
 * `users.pending_messages` lets every page know there is something to show from
 * the users row the session lookup already reads, so no page pays a query for it.
 * Primary only: a claim is a mutation and must never read a stale replica.
 */
import "server-only";
import { rawAll, rawBatch, rawGet, rawRun } from "@/db/client";
import { now } from "./shared";

/** At most this many messages are claimed and shown at once; the rest wait for the next page. */
export const MESSAGE_CLAIM_LIMIT = 5;

import type { LearnerMessage } from "@/lib/message-validation";

export type { LearnerMessage };

/**
 * Queues a message for an active learner and counts it as pending, in one
 * atomic batch. Returns false when the learner is missing or inactive.
 */
export async function sendMessage(input: { userId: number; body: string; feedbackId?: number | null }): Promise<boolean> {
  const stamp = now();
  const [inserted] = await rawBatch([
    {
      sql: `INSERT INTO user_messages (user_id, body, feedback_id, created_at)
        SELECT id, ?, ?, ? FROM users WHERE id = ? AND active = 1`,
      params: [input.body, input.feedbackId ?? null, stamp, input.userId],
    },
    { sql: "UPDATE users SET pending_messages = pending_messages + 1 WHERE id = ? AND active = 1", params: [input.userId] },
  ]);
  return inserted.changes === 1;
}

/**
 * Queues the same message for every active learner (operators excluded) and
 * counts it as pending, in one atomic batch: the two statements see the same
 * set of users. Writes one row per learner. Returns how many were queued.
 */
export async function sendMessageToAll(body: string): Promise<number> {
  const stamp = now();
  const [inserted] = await rawBatch([
    {
      sql: `INSERT INTO user_messages (user_id, body, feedback_id, created_at)
        SELECT id, ?, NULL, ? FROM users WHERE active = 1 AND role <> 'admin'`,
      params: [body, stamp],
    },
    { sql: "UPDATE users SET pending_messages = pending_messages + 1 WHERE active = 1 AND role <> 'admin'", params: [] },
  ]);
  return inserted.changes;
}

/**
 * Marks up to MESSAGE_CLAIM_LIMIT unshown messages as shown and returns them,
 * oldest first. The claimed rows come from RETURNING, never from change
 * counts, so two tabs claiming at once never show the same message twice. The
 * counter is then set to the true number still waiting; if that write fails,
 * the next claim corrects it.
 */
export async function claimMessages(userId: number): Promise<LearnerMessage[]> {
  const stamp = now();
  const rows = await rawAll<{ id: number; body: string; created_at: number }>(
    `UPDATE user_messages SET shown_at = ?
      WHERE user_id = ? AND shown_at IS NULL AND id IN (
        SELECT id FROM user_messages WHERE user_id = ? AND shown_at IS NULL ORDER BY id LIMIT ?)
      RETURNING id, body, created_at`,
    stamp, userId, userId, MESSAGE_CLAIM_LIMIT,
  );
  await rawRun(
    "UPDATE users SET pending_messages = (SELECT COUNT(*) FROM user_messages WHERE user_id = ? AND shown_at IS NULL) WHERE id = ?",
    userId, userId,
  );
  return rows
    .map((row) => ({ id: row.id, body: row.body, createdAt: row.created_at }))
    .sort((a, b) => a.id - b.id);
}

/** The learner a feedback item came from, or undefined when it is gone or anonymous. */
export async function feedbackAuthor(feedbackId: number): Promise<number | undefined> {
  const row = await rawGet<{ user_id: number | null }>("SELECT user_id FROM feedback WHERE id = ?", feedbackId);
  return row?.user_id ?? undefined;
}
