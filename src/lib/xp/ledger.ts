import "server-only";
import { rawGet, type RawStatement } from "@/db/client";
import { XP_AWARD_SOURCES, type XpAwardSource } from "@/lib/xp/rules";

/**
 * XP ledger writer (XP_SEASONS_PLAN.md phases X1 and X2, migrations 0030 and
 * 0031).
 *
 * Every XP award is one append-only `xp_ledger` row, written by the request
 * that earns it. The row's insert trigger is the only path that changes
 * `user_learning_stats.xp`; a guard refuses any other change, and since 0031
 * no SQL bridge writes awards. Each statement builder here returns a single
 * conditional INSERT, so a caller can put it in the same `rawBatch` as the
 * write that earns the award (quiz finalization) and both commit or neither
 * does.
 *
 * Idempotency: every award carries a globally unique key and inserts with
 * ON CONFLICT DO NOTHING, so a replay, a retry or a double submit adds nothing.
 * Amounts are positive integers; there are no penalties.
 *
 * Results are read back through RETURNING or by key, never through change
 * counts: D1 counts the insert trigger's writes as changes too.
 */

/** Sources an award path may write. 'legacy' (0030 backfill) and 'event' (the 0030 bridge) are closed by 0031. */
export { XP_AWARD_SOURCES };
export type { XpAwardSource };

/** Largest single award the schema accepts (CHECK in 0030). */
export const XP_AWARD_MAX = 1000;

/**
 * Idempotency keys. `once` pays an award at most once per learner and target,
 * ever; lesson completion uses it, and 0030's zero-amount legacy markers and
 * bridge rows already hold the keys of lessons completed before the switch.
 * `attempt` keys the main award of one finalized assessment attempt (the 0030
 * quiz bridge used the same shape) and `attemptBonus` its perfect bonus, so
 * the attempt's receipt is exactly the sum of its two keys.
 */
export const xpKeys = {
  once: (source: XpAwardSource, userId: number, targetId: string) => `${source}:${userId}:${targetId}`,
  attempt: (userId: number, attemptId: string) => `attempt:${userId}:${attemptId}`,
  attemptBonus: (userId: number, attemptId: string) => `attempt:${userId}:${attemptId}:perfect`,
};

/** An extra SQL condition the award must satisfy at insert time, for example "the attempt is still open". */
export type XpGuard = { sql: string; params: readonly unknown[] };

export type XpAward = {
  userId: number;
  source: XpAwardSource;
  targetId: string;
  /** Course of the lesson, module or final; leaderboards group by it. */
  courseId: string | null;
  /** Idempotency key, from `xpKeys`. */
  key: string;
  /** Award time in epoch milliseconds; its UTC date picks the season. */
  at?: number;
  /** Optional condition checked in the same statement as the insert. */
  guard?: XpGuard;
};

const INSERT_COLUMNS = "INSERT INTO xp_ledger(user_id, amount, source, target_id, course_id, idempotency_key, created_at)";

function checkAward(award: XpAward): number {
  if (!Number.isSafeInteger(award.userId) || award.userId <= 0) throw new RangeError("Invalid XP learner");
  if (!(XP_AWARD_SOURCES as readonly string[]).includes(award.source)) throw new RangeError("Invalid XP source");
  if (!award.targetId || award.targetId.length > 200) throw new RangeError("Invalid XP target");
  if (award.courseId !== null && (!award.courseId || award.courseId.length > 100)) throw new RangeError("Invalid XP course");
  if (!award.key || award.key.length > 300) throw new RangeError("Invalid XP idempotency key");
  const at = award.at ?? Date.now();
  if (!Number.isSafeInteger(at) || at <= 0) throw new RangeError("Invalid XP time");
  return at;
}

function checkAmount(amount: number, label: string): void {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > XP_AWARD_MAX) throw new RangeError(`Invalid XP ${label}`);
}

function guardSql(award: XpAward): { sql: string; params: readonly unknown[] } {
  return award.guard ? { sql: ` AND (${award.guard.sql})`, params: award.guard.params } : { sql: "", params: [] };
}

/**
 * A fixed award, paid once for its key. Returns null for a zero amount, so the
 * caller can skip it in a batch. Negative or fractional amounts throw.
 */
export function xpAwardStatement(award: XpAward & { amount: number }): RawStatement | null {
  const at = checkAward(award);
  checkAmount(award.amount, "amount");
  if (award.amount === 0) return null;
  const guard = guardSql(award);
  return {
    sql: `${INSERT_COLUMNS}
      SELECT ?, ?, ?, ?, ?, ?, ?
      WHERE 1${guard.sql}
      ON CONFLICT(idempotency_key) DO NOTHING`,
    params: [award.userId, award.amount, award.source, award.targetId, award.courseId, award.key, at, ...guard.params],
  };
}

/**
 * A best-score award: the learner's credit for this source and target rises
 * to `min(earned, cap)`, and this row pays only the improvement over what is
 * already credited. Credit is the frozen pre-switch baseline (migration 0031,
 * which may be negative where a bridge overpaid) plus every ledger row for the
 * same learner, source and target. A lower or equal score inserts nothing, so
 * the credit never passes `cap` and never goes down.
 *
 * A once-only award (perfect bonus, exam pass, course final) is the case
 * `earned = cap = amount`: it pays in full the first time and nothing after.
 *
 * The read and the insert are one statement, which D1 and SQLite run one at a
 * time, so two concurrent attempts cannot both pay the same improvement.
 */
export function xpImprovementStatement(award: XpAward & { earned: number; cap: number }): RawStatement {
  const at = checkAward(award);
  checkAmount(award.earned, "earned total");
  checkAmount(award.cap, "cap");
  const guard = guardSql(award);
  return {
    sql: `${INSERT_COLUMNS}
      SELECT ?, d.delta, ?, ?, ?, ?, ?
      FROM (SELECT MIN(?, ?)
        - COALESCE((SELECT credit FROM xp_award_baseline WHERE user_id = ? AND source = ? AND target_id = ?), 0)
        - COALESCE((SELECT SUM(amount) FROM xp_ledger WHERE user_id = ? AND source = ? AND target_id = ?), 0)
        AS delta) d
      WHERE d.delta > 0${guard.sql}
      ON CONFLICT(idempotency_key) DO NOTHING`,
    params: [
      award.userId, award.source, award.targetId, award.courseId, award.key, at,
      award.earned, award.cap,
      award.userId, award.source, award.targetId,
      award.userId, award.source, award.targetId,
      ...guard.params,
    ],
  };
}

/** Runs a statement with RETURNING; the amount it inserted, or 0 on a replay or when nothing was due. */
async function insertReturning(statement: RawStatement): Promise<number> {
  const row = await rawGet<{ amount: number }>(`${statement.sql} RETURNING amount`, ...(statement.params ?? []));
  return row?.amount ?? 0;
}

/** Runs a fixed award on its own; returns the XP this call added (0 on a replay). */
export async function awardXp(award: XpAward & { amount: number }): Promise<number> {
  const statement = xpAwardStatement(award);
  return statement ? await insertReturning(statement) : 0;
}

/** Runs a best-score award on its own; returns the XP this call added (0 when nothing improved or on a replay). */
export async function awardXpImprovement(award: XpAward & { earned: number; cap: number }): Promise<number> {
  return await insertReturning(xpImprovementStatement(award));
}

/** XP the ledger rows with these keys paid one learner, for example one attempt's receipt. */
export async function xpPaidForKeys(userId: number, keys: readonly string[]): Promise<number> {
  if (keys.length === 0 || keys.length > 50) throw new RangeError("Invalid XP key list");
  const row = await rawGet<{ total: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS total FROM xp_ledger WHERE user_id = ? AND idempotency_key IN (${keys.map(() => "?").join(", ")})`,
    userId,
    ...keys,
  );
  return row?.total ?? 0;
}
