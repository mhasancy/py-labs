/**
 * Levels from lifetime XP (XP_SEASONS_PLAN.md section 3). Client-safe: no
 * server imports, so the nav pill and the level-up moment use the same curve
 * as the XP page.
 *
 * Level `n` needs `25 * n * (n + 1)` XP in total: level 1 at 50, level 5 at
 * 750, level 10 at 2,750. Below 50 XP a learner is level 0. A level is only a
 * view of lifetime XP; nothing stores it, so it can never disagree with the
 * ledger.
 */

/** Total lifetime XP that reaches `level`. */
export function xpForLevel(level: number): number {
  const n = Math.max(0, Math.trunc(level));
  return 25 * n * (n + 1);
}

/** The level a lifetime XP total has reached. */
export function levelForXp(xp: number): number {
  if (!Number.isFinite(xp) || xp < 50) return 0;
  // Solve 25n(n+1) <= xp for the largest integer n, then correct float error.
  let level = Math.floor((Math.sqrt(1 + (4 * xp) / 25) - 1) / 2);
  while (xpForLevel(level + 1) <= xp) level += 1;
  while (level > 0 && xpForLevel(level) > xp) level -= 1;
  return level;
}

export type LevelProgress = {
  level: number;
  /** Lifetime XP. */
  xp: number;
  /** XP total where this level began. */
  floor: number;
  /** XP total that reaches the next level. */
  next: number;
  /** XP still needed for the next level. */
  toNext: number;
  /** 0 to 100, whole numbers, for a meter. */
  percent: number;
};

export function levelProgress(xp: number): LevelProgress {
  const total = Number.isFinite(xp) ? Math.max(0, Math.trunc(xp)) : 0;
  const level = levelForXp(total);
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return {
    level,
    xp: total,
    floor,
    next,
    toNext: next - total,
    percent: Math.min(100, Math.max(0, Math.floor(((total - floor) / (next - floor)) * 100))),
  };
}

/** The level reached when `amount` XP lands on `before`, or null when the level stays the same. */
export function levelUpBetween(before: number, amount: number): number | null {
  if (!Number.isFinite(before) || !Number.isFinite(amount) || amount <= 0) return null;
  const from = levelForXp(before);
  const to = levelForXp(before + amount);
  return to > from ? to : null;
}
