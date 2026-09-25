/** Server-only users data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { getDb, rawRun, rawGet } from "@/db/client";
import { users } from "@/db/schema";
import { normalizeUsername, USERNAME_MAX } from "@/lib/scoring";
import { isPlaceholderEmail, placeholderEmail } from "@/lib/recovery";
import { isAdminEmail } from "@/lib/roles";
import type { User, AuthUser } from "@/lib/scoring";
import { eq } from "drizzle-orm";
import { now } from "./shared";
import { deleteSessionsForUser } from "./sessions";
import { getUserById } from "./user-record";

export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    username: user.username ?? null,
    email: user.email,
    name: user.name,
    role: user.role === "admin" ? "admin" : "learner",
    image: user.image ?? null,
    phone: user.phone ?? null,
    phoneVerifiedAt: user.phoneVerifiedAt ?? null,
    school: user.school ?? null,
    dailyGoal: user.dailyGoal ?? 2,
    forceNameChange: Boolean(user.forceNameChange),
    createdAt: user.createdAt,
  };
}

/* ------------------------------------------------------------------ users */

export { getUserById } from "./user-record";

export async function getUserByEmail(email: string): Promise<User | undefined> {
  return await (await getDb()).select().from(users).where(eq(users.email, email)).get();
}

export async function getUserByUsername(username: string): Promise<User | undefined> {
  return await (await getDb()).select()
    .from(users)
    .where(eq(users.username, normalizeUsername(username)))
    .get();
}

/**
 * Sign-in identifier: a username, or a real (linked) email address. Placeholder
 * addresses are excluded so they can never be used to sign in.
 */
export async function getUserByIdentity(identity: string): Promise<User | undefined> {
  const value = normalizeUsername(identity);
  if (value.includes("@")) {
    if (isPlaceholderEmail(value)) return undefined;
    const direct = await getUserByEmail(value);
    if (direct) return direct;
    const [handlePrefix, domain] = value.split("@");
    if (domain === "mahadi.net" || domain === "mahati.net" || domain === "pylabs.local") {
      return await getUserByUsername(handlePrefix);
    }
    return undefined;
  }
  return await getUserByUsername(value);
}

/** First free variant of a desired username: `ada`, `ada2`, `ada3`, … */
export async function uniqueUsername(desired: string): Promise<string> {
  const base = normalizeUsername(desired).slice(0, USERNAME_MAX) || "user";
  // Bounded probes: sequential first, then random suffixes so concurrent
  // signups cannot serialize on per-collision checks. The UNIQUE constraint
  // on usernames remains the final backstop against any residual race.
  for (let n = 1; n <= 10; n++) {
    const suffix = n === 1 ? "" : String(n);
    const candidate = `${base.slice(0, USERNAME_MAX - suffix.length)}${suffix}`;
    if (!(await getUserByUsername(candidate))) return candidate;
  }
  for (let n = 0; n < 20; n++) {
    const suffix = String(Math.floor(Math.random() * 9000) + 1000);
    const candidate = `${base.slice(0, USERNAME_MAX - suffix.length)}${suffix}`;
    if (!(await getUserByUsername(candidate))) return candidate;
  }
  const fallback = `${base.slice(0, USERNAME_MAX - 8)}${Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, "0")}`;
  if (!(await getUserByUsername(fallback))) return fallback;
  return `${base.slice(0, USERNAME_MAX - 8)}${Date.now().toString(36).slice(-8)}`;
}

export async function createUser(input: {
  username: string;
  name: string;
  passwordHash: string;
  role?: "learner" | "admin";
  image?: string | null;
  /** Defaults to the reserved placeholder for accounts with no linked email. */
  email?: string;
}): Promise<User> {
  const stamp = now();
  const username = normalizeUsername(input.username);
  return await (await getDb()).insert(users)
    .values({
      username,
      email: input.email ?? placeholderEmail(username),
      name: input.name,
      passwordHash: input.passwordHash,
      image: input.image ?? null,
      role: input.email && isAdminEmail(input.email) ? (input.role ?? "learner") : "learner",
      createdAt: stamp,
      lastSeenAt: stamp,
      active: 1,
    })
    .returning()
    .get();
}

export async function touchUser(id: number): Promise<void> {
  await rawRun("UPDATE users SET last_seen_at = ? WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < ?)", now(), id, now() - 300_000);
}

export async function setUserRole(id: number, role: "learner" | "admin"): Promise<void> {
  const user = await getUserById(id);
  if (role === "admin" && (!user || !isAdminEmail(user.email))) throw new Error("Only ADMIN_EMAIL may hold the admin role");
  await (await getDb()).update(users).set({ role }).where(eq(users.id, id)).run();
}

export async function setUserActive(id: number, active: boolean): Promise<void> {
  await (await getDb()).update(users)
    .set({ active: active ? 1 : 0 })
    .where(eq(users.id, id))
    .run();
  if (!active) await deleteSessionsForUser(id);
}

export async function setUserPassword(id: number, passwordHash: string): Promise<void> {
  await (await getDb()).update(users).set({ passwordHash }).where(eq(users.id, id)).run();
}

export async function setUserPhone(id: number, phone: string | null): Promise<void> {
  await (await getDb()).update(users)
    .set({ phone, phoneVerifiedAt: null })
    .where(eq(users.id, id))
    .run();
}

/** Saves a number only after the matching verification OTP was spent. */
export async function setUserVerifiedPhone(id: number, phone: string): Promise<boolean> {
  try {
    await (await getDb()).update(users)
      .set({ phone, phoneVerifiedAt: now() })
      .where(eq(users.id, id))
      .run();
    return true;
  } catch {
    // The partial unique index prevents one verified number recovering two IDs.
    return false;
  }
}

/** Display name is the one self-editable identity field. */
export async function setUserName(id: number, name: string): Promise<void> {
  await (await getDb()).update(users).set({ name }).where(eq(users.id, id)).run();
}

export async function setUserProfile(
  id: number,
  input: { name: string; school: string | null },
): Promise<void> {
  await (await getDb()).update(users).set(input).where(eq(users.id, id)).run();
}

/** Sets or clears the flag that makes a learner choose a new display name. */
export async function setForceNameChange(id: number, required: boolean): Promise<void> {
  await rawRun("UPDATE users SET force_name_change = ? WHERE id = ?", required ? 1 : 0, id);
}

/** Changes a learner's username and updates any associated placeholder email. */
export async function setUserUsername(id: number, username: string): Promise<void> {
  const normalized = normalizeUsername(username);
  const user = await getUserById(id);
  if (!user) throw new Error("User not found");

  const updates: { username: string; email?: string } = {
    username: normalized,
  };
  if (isPlaceholderEmail(user.email)) {
    updates.email = placeholderEmail(normalized);
  }
  await (await getDb()).update(users).set(updates).where(eq(users.id, id)).run();
}

/** Replaces a placeholder address once a real one is verified via Google. */
export async function promotePlaceholderEmail(
  id: number,
  email: string,
): Promise<boolean> {
  const user = await getUserById(id);
  if (!user || !isPlaceholderEmail(user.email)) return false;
  try {
    await (await getDb()).update(users).set({ email }).where(eq(users.id, id)).run();
    return true;
  } catch {
    // UNIQUE violation: another account already holds that address.
    return false;
  }
}

export async function deleteUser(id: number): Promise<void> {
  await (await getDb()).delete(users).where(eq(users.id, id)).run();
}

export async function countUsers(): Promise<number> {
  const row = await rawGet(`SELECT COUNT(*) AS n FROM users`) as {
    n: number;
  };
  return row.n;
}

/* ----------------------------------------------------------- daily goal */

export async function setDailyGoal(userId: number, goal: number): Promise<void> {
  const clamped = Math.max(1, Math.min(10, Math.round(goal)));
  await (await getDb()).update(users)
    .set({ dailyGoal: clamped })
    .where(eq(users.id, userId))
    .run();
}

/* ----------------------------------------------------------- font preferences */

export type StoredFontPreferences = {
  globalScale: number;
  localScales: Record<string, number>;
};

export async function getUserFontPreferences(
  userId: number,
): Promise<StoredFontPreferences | null> {
  try {
    const row = await rawGet<{
      global_scale: number;
      local_scales: string;
    }>(
      `SELECT global_scale, local_scales FROM user_font_preferences WHERE user_id = ?`,
      userId,
    );
    if (!row) return null;
    let localScales: Record<string, number> = {};
    try {
      localScales = JSON.parse(row.local_scales || "{}");
    } catch {
      localScales = {};
    }
    return {
      globalScale: Number(row.global_scale) || 1.0,
      localScales: typeof localScales === "object" && localScales !== null ? localScales : {},
    };
  } catch {
    return null;
  }
}

export async function setUserFontPreferences(
  userId: number,
  prefs: { globalScale: number; localScales: Record<string, number> },
): Promise<void> {
  const stamp = Date.now();
  const safeGlobal = Math.max(0.85, Math.min(1.40, Number(prefs.globalScale) || 1.0));
  const safeLocalJson = JSON.stringify(prefs.localScales ?? {});
  try {
    await rawRun(
      `INSERT INTO user_font_preferences (user_id, global_scale, local_scales, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         global_scale = excluded.global_scale,
         local_scales = excluded.local_scales,
         updated_at = excluded.updated_at`,
      userId,
      safeGlobal,
      safeLocalJson,
      stamp,
    );
  } catch {
    // Graceful fallback if table is waiting for remote D1 execution
  }
}

