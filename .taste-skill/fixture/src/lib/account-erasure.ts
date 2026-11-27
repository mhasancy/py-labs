import "server-only";
import { rawRun } from "@/db/client";
import { sessionTokenHash } from "@/lib/auth-security";

/**
 * Recheck the bearer in the same write that erases the account. A password reset,
 * disable or session revocation that commits first must make erasure fail.
 * Migration triggers queue every object before cascades remove file metadata.
 */
export async function eraseOwnAccount(userId: number, bearer: string, now = Date.now()): Promise<boolean> {
  if (!Number.isSafeInteger(userId) || userId < 1 || !bearer || bearer.length > 256) return false;
  const changes = await rawRun(
    `DELETE FROM users WHERE id=? AND active=1 AND role!='admin'
       AND EXISTS (SELECT 1 FROM sessions WHERE user_id=users.id AND token=?
         AND expires_at>? AND created_at>=?)`,
    userId, sessionTokenHash(bearer), now, now - 15 * 60_000,
  );
  return changes === 1;
}
