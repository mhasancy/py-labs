import "server-only";
import { createHash } from "node:crypto";
import { rawRun } from "@/db/client";
import { OTP_MAX_ATTEMPTS } from "./recovery";

export function sessionTokenHash(token: string): string {
  return createHash("sha256").update(`pylabs-session-v2:${token}`).digest("hex");
}
/** A password change must still own the credential that was actually verified. */
export async function changePasswordConditionally(userId: number, previousHash: string, nextHash: string): Promise<boolean> {
  return await rawRun("UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ? AND active = 1", nextHash, userId, previousHash) >= 1;
}
/** Migration trigger consumes all reset proofs and sessions in this same statement. */
export async function resetPasswordWithOtp(userId: number, codeHash: string, nextHash: string): Promise<boolean> {
  return await rawRun(`UPDATE users SET password_hash = ? WHERE id = ? AND active = 1
    AND EXISTS (SELECT 1 FROM recovery_codes r WHERE r.user_id = users.id
      AND r.code_hash = ? AND r.used_at IS NULL AND r.expires_at > ? AND r.attempts < ?)`,
    nextHash, userId, codeHash, Date.now(), OTP_MAX_ATTEMPTS) >= 1;
}
export async function resetPasswordWithAdminGrant(userId: number, requestId: number, tokenHash: string, nextHash: string): Promise<boolean> {
  const stamp = Date.now();
  // Atomically claim the approved admin recovery request as 'used'.
  // This single-use transition prevents concurrent replays, records the usage time,
  // and prevents the auth_password_revocation trigger from incorrectly marking it 'expired'.
  const claimed = await rawRun(`UPDATE admin_recovery_requests
    SET status = 'used', used_at = ?, closed_at = ?, request_token_hash = NULL
    WHERE id = ? AND user_id = ? AND status = 'approved'
      AND request_token_hash = ? AND expires_at > ? AND used_at IS NULL`,
    stamp, stamp, requestId, userId, tokenHash, stamp) >= 1;

  if (!claimed) return false;

  return await rawRun(`UPDATE users SET password_hash = ? WHERE id = ? AND active = 1`, nextHash, userId) >= 1;
}
export async function verifyPhoneWithOtp(userId: number, codeHash: string): Promise<boolean> {
  try {
    return await rawRun(`UPDATE users SET phone = (SELECT phone FROM phone_verification_codes WHERE user_id = ?), phone_verified_at = ?
      WHERE id = ? AND active = 1 AND EXISTS (SELECT 1 FROM phone_verification_codes r
        WHERE r.user_id = users.id AND r.code_hash = ? AND r.used_at IS NULL AND r.expires_at > ? AND r.attempts < ?)`,
      userId, Date.now(), userId, codeHash, Date.now(), OTP_MAX_ATTEMPTS) >= 1;
  } catch {
    // Includes a concurrent claim of the same verified phone's UNIQUE index.
    return false;
  }
}
/** Checks the exact answer hashes verified by the caller, lock state, and old password. */
export async function resetPasswordWithQuestions(userId: number, previousHash: string, nextHash: string, answers: Array<{ key: string; hash: string }>): Promise<boolean> {
  if (answers.length !== 2 || answers[0].key === answers[1].key) return false;
  return await rawRun(`UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ? AND active = 1
    AND NOT EXISTS (SELECT 1 FROM security_recovery_limits WHERE user_id = users.id AND locked_until > ?)
    AND EXISTS (SELECT 1 FROM security_questions WHERE user_id = users.id AND question_key = ? AND answer_hash = ?)
    AND EXISTS (SELECT 1 FROM security_questions WHERE user_id = users.id AND question_key = ? AND answer_hash = ?)`,
    nextHash, userId, previousHash, Date.now(), answers[0].key, answers[0].hash, answers[1].key, answers[1].hash) >= 1;
}
/** An older failed gateway request may only remove the proof it generated. */
export async function invalidateSmsProof(userId: number, codeHash: string, channel: "recovery" | "verification"): Promise<void> {
  if (channel === "recovery") await rawRun("DELETE FROM recovery_codes WHERE user_id = ? AND code_hash = ?", userId, codeHash);
  else await rawRun("DELETE FROM phone_verification_codes WHERE user_id = ? AND code_hash = ?", userId, codeHash);
}
