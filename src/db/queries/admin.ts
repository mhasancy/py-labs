/** Server-only admin data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { rawRun, rawGet, rawAll, getDb } from "@/db/client";
import { quizAttempts, lessonProgress, files, users, fileShares, exerciseAttempts, activity, sessions, feedback } from "@/db/schema";
import { eq, desc, and, count, sql } from "drizzle-orm";
import { invalidateLeaderboardCache, xpForUser, streakForUser, progressSnapshot, dailyGoalProgress, activityHeatmap } from "./analytics";
import { now, DAY } from "./shared";
import { getUserById, toAuthUser } from "./users";
import { fileStorageSummary } from "./files";
import { listAchievements, reviewStats, countNotes } from "./learning";
import { linkedProviders } from "./auth";
import { LEGACY_PLACEHOLDER_EMAIL_SUFFIX, PLACEHOLDER_EMAIL_SUFFIX } from "@/lib/account-rules";

/**
 * Sets leaderboard visibility override for a user (1 = shown, 0 = hidden).
 */
export async function setLeaderboardOverride(
  userId: number,
  included: number,
): Promise<void> {
  invalidateLeaderboardCache();
  const now = Date.now();
  await rawRun(
    `INSERT INTO leaderboard_overrides (user_id, included, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET included = excluded.included, updated_at = excluded.updated_at`,
    userId,
    included,
    now,
  );
}

/**
 * Gets leaderboard visibility override for a user (1, 0, or null if default).
 */
export async function getLeaderboardOverride(
  userId: number,
): Promise<number | null> {
  const row = await rawGet<{ included: number }>(
    `SELECT included FROM leaderboard_overrides WHERE user_id = ?`,
    userId,
  );
  return row?.included ?? null;
}

/* ------------------------------------------------------------------ admin */

/** Only indexed users, curriculum-size aggregates and published day snapshots. */
export async function adminOverview() {
  const totals = await rawGet<Record<string, number>>(`SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM users WHERE role='admin') AS admins,
    (SELECT COUNT(*) FROM users WHERE last_seen_at>?) AS activeWeek,
    COALESCE(SUM(CASE WHEN kind='lesson' THEN completions ELSE 0 END),0) AS lessonsCompleted,
    COALESCE(SUM(CASE WHEN kind='exercise' THEN attempts ELSE 0 END),0) AS exerciseAttempts,
    COALESCE(SUM(CASE WHEN kind='exercise' THEN completions ELSE 0 END),0) AS practiceCompletions,
    COALESCE(SUM(CASE WHEN kind='quiz' THEN attempts ELSE 0 END),0) AS verifiedQuizAttempts,
    COALESCE(ROUND(SUM(CASE WHEN kind='quiz' THEN percentage_sum ELSE 0 END)/
      NULLIF(SUM(CASE WHEN kind='quiz' THEN attempts ELSE 0 END),0),1),0) AS verifiedQuizAverage
    FROM learning_target_analytics`, now() - 7 * DAY) ?? {};
  const signups = await rawAll<{ day: string; n: number }>(`SELECT date AS day,new_users AS n
    FROM daily_activity_stats WHERE date>=date(?/1000,'unixepoch') ORDER BY date`, now() - 30 * DAY);
  const activityByDay = await rawAll<{ day: string; lessons: number; quizzes: number; exercises: number }>(
    `SELECT date AS day,lessons,quizzes,exercises FROM daily_activity_stats
      WHERE date>=date(?/1000,'unixepoch') ORDER BY date`, now() - 14 * DAY);
  const hardestQuizzes = await rawAll<{ targetId: string; scope: string; attempts: number; average: number }>(
    `SELECT target_id AS targetId,scope,attempts,ROUND(percentage_sum/attempts,1) AS average
      FROM learning_target_analytics WHERE kind='quiz' AND attempts>0 ORDER BY average ASC,target_id LIMIT 8`);
  const hardestExercises = await rawAll<{ lessonId: string; attempts: number; passes: number; passRate: number }>(
    `SELECT target_id AS lessonId,attempts,completions AS passes,ROUND(completions*100.0/attempts,1) AS passRate
      FROM learning_target_analytics WHERE kind='exercise' AND attempts>0 ORDER BY passRate ASC,target_id LIMIT 8`);
  const popularLessons = await rawAll<{ lessonId: string; learners: number; completions: number }>(
    `SELECT target_id AS lessonId,attempts AS learners,completions FROM learning_target_analytics
      WHERE kind='lesson' AND attempts>0 ORDER BY learners DESC,target_id LIMIT 8`);
  return { totals, signups, activityByDay, hardestQuizzes, hardestExercises, popularLessons };
}

export type AdminUserListRow = {
  id: number;
  username: string | null;
  name: string;
  email: string;
  role: "learner" | "admin";
  active: boolean;
  showOnLeaderboard: boolean;
  createdAt: number;
  lastSeenAt: number | null;
  xp: number;
  lessonsCompleted: number;
  exercisesPassed: number;
  quizzesTaken: number;
  accuracy: number;
};

export type AdminUsersPage = {
  items: AdminUserListRow[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type AdminUserSortField =
  | "name"
  | "status"
  | "xp"
  | "lessons"
  | "accuracy"
  | "leaderboard"
  | "lastSeen";

export type AdminUserSortOrder = "asc" | "desc";

/** Server-side admin pagination; search, aggregation, ordering, and slicing run in SQL. */
/** Directory filters, applied in SQL before the page is cut. */
export type AdminUserFilters = {
  role?: "learner" | "admin";
  status?: "active" | "banned";
  board?: "shown" | "off" | "hidden";
};

export async function adminUsers(
  search = "",
  requestedPage = 1,
  requestedPageSize = 25,
  sortField: AdminUserSortField = "lastSeen",
  sortOrder: AdminUserSortOrder = "desc",
  filters: AdminUserFilters = {},
): Promise<AdminUsersPage> {
  const pageSize = Math.min(100, Math.max(10, Math.trunc(requestedPageSize)));
  const term = search.trim().toLowerCase();
  const pattern = `%${term}%`;
  // Search and filters apply to every learner, then the page is cut (B-03).
  // "unlinked" finds accounts still on a reserved placeholder address.
  const conditions = [
    `(? = '' OR lower(u.name) LIKE ? OR lower(u.email) LIKE ? OR lower(COALESCE(u.username, '')) LIKE ?
      OR (? = 'unlinked' AND (lower(u.email) LIKE ? OR lower(u.email) LIKE ?)))`,
  ];
  const params: unknown[] = [term, pattern, pattern, pattern, term, `%${PLACEHOLDER_EMAIL_SUFFIX}`, `%${LEGACY_PLACEHOLDER_EMAIL_SUFFIX}`];
  if (filters.role === "learner" || filters.role === "admin") {
    conditions.push("u.role = ?");
    params.push(filters.role);
  }
  if (filters.status === "active") conditions.push("u.active = 1");
  if (filters.status === "banned") conditions.push("u.active = 0");
  if (filters.board === "shown") conditions.push("COALESCE(s.included, 0) = 1 AND COALESCE(s.xp, 0) > 0");
  if (filters.board === "off") conditions.push("COALESCE(s.included, 0) = 1 AND COALESCE(s.xp, 0) = 0");
  if (filters.board === "hidden") conditions.push("COALESCE(s.included, 0) = 0");
  const where = conditions.join(" AND ");
  const totalRow = await rawGet<{ n: number }>(
    `SELECT COUNT(*) AS n FROM users u JOIN user_learning_stats s ON s.user_id=u.id WHERE ${where}`,
    ...params,
  );
  const total = totalRow?.n ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(totalPages, Math.max(1, Math.trunc(requestedPage)));
  const offset = (page - 1) * pageSize;

  const dir = sortOrder === "asc" ? "ASC" : "DESC";
  let orderClause = `COALESCE(u.last_seen_at, u.created_at, 0) ${dir}, u.id ${dir}`;

  if (sortField === "name") {
    orderClause = `lower(COALESCE(u.name, u.username, '')) ${dir}, u.id ${dir}`;
  } else if (sortField === "status") {
    orderClause = `u.active ${dir}, u.id ${dir}`;
  } else if (sortField === "xp") {
    orderClause = `COALESCE(s.xp, 0) ${dir}, u.id ${dir}`;
  } else if (sortField === "lessons") {
    orderClause = `COALESCE(s.lessons_completed, 0) ${dir}, u.id ${dir}`;
  } else if (sortField === "accuracy") {
    orderClause = `(CASE WHEN COALESCE(s.answered, 0) > 0 THEN (s.quiz_points * 1.0 / s.answered) ELSE 0 END) ${dir}, u.id ${dir}`;
  } else if (sortField === "leaderboard") {
    orderClause = `(CASE WHEN COALESCE(s.included, 0) = 0 THEN 0 WHEN COALESCE(s.xp, 0) = 0 THEN 1 ELSE 2 END) ${dir}, u.id ${dir}`;
  } else if (sortField === "lastSeen") {
    orderClause = `COALESCE(u.last_seen_at, u.created_at, 0) ${dir}, u.id ${dir}`;
  }

  const rows = await rawAll<{
    id: number;
    username: string | null;
    name: string;
    email: string;
    role: "learner" | "admin";
    active: number;
    showOnLeaderboard: number;
    createdAt: number;
    lastSeenAt: number | null;
    lessonsCompleted: number;
    exercisesPassed: number;
    quizzesTaken: number;
    quizPoints: number;
    answered: number;
    correct: number;
    perfect: number;
    xp: number;
  }>(
    `SELECT u.id, u.username, u.name, u.email, u.role, u.active,
            s.included AS showOnLeaderboard,
            u.created_at AS createdAt, u.last_seen_at AS lastSeenAt,
            s.lessons_completed AS lessonsCompleted,s.exercises_passed AS exercisesPassed,
            s.quizzes_taken AS quizzesTaken,s.quiz_points AS quizPoints,
            s.answered AS answered,s.quiz_points AS correct,s.perfect_quizzes AS perfect,
            s.xp AS xp
     FROM users u JOIN user_learning_stats s ON s.user_id=u.id
     WHERE ${where}
     ORDER BY ${orderClause} LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    offset,
  );

  return {
    items: rows.map((row) => ({
      id: row.id,
      username: row.username ?? null,
      name: row.name,
      email: row.email,
      role: row.role,
      active: row.active === 1,
      showOnLeaderboard: Boolean(row.showOnLeaderboard),
      createdAt: row.createdAt,
      lastSeenAt: row.lastSeenAt,
      lessonsCompleted: row.lessonsCompleted,
      exercisesPassed: row.exercisesPassed,
      quizzesTaken: row.quizzesTaken,
      accuracy: row.answered ? Math.round((row.correct / row.answered) * 100) : 0,
      xp: row.xp,
    })),
    page,
    pageSize,
    total,
    totalPages,
  };
}

export async function adminUserDetail(id: number) {
  const user = await getUserById(id);
  if (!user) return undefined;
  const quizzes = await (await getDb()).select()
    .from(quizAttempts)
    .where(eq(quizAttempts.userId, id))
    .orderBy(desc(quizAttempts.createdAt))
    .limit(50)
    .all();
  const exercises = await rawAll(`SELECT lesson_id AS lessonId, passed, hints_used AS hintsUsed, created_at AS createdAt
       FROM exercise_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`, id) as {
    lessonId: string;
    passed: number;
    hintsUsed: number;
    createdAt: number;
  }[];
  const lessons = await (await getDb()).select()
    .from(lessonProgress)
    .where(eq(lessonProgress.userId, id))
    .all();
  return {
    user: {
      ...toAuthUser(user),
      active: user.active === 1,
      lastSeenAt: user.lastSeenAt,
    },
    xp: await xpForUser(id),
    streak: await streakForUser(id),
    quizzes,
    exercises,
    lessons,
  };
}

export async function adminActivity(limit = 60) {
  return await rawAll(`SELECT a.id, a.kind, a.detail, a.created_at AS createdAt, u.id AS userId, u.name, u.email
       FROM activity a LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC LIMIT ?`, limit) as {
    id: number;
    /** The learner's id when the account still exists, so the name can link to their page. */
    userId: number | null;
    kind: string;
    detail: string;
    createdAt: number;
    name: string | null;
    email: string | null;
  }[];
}

/* ------------------------------------------------- admin: users & files */

/**
 * Only files their owners explicitly shared with the administrator group.
 * Aggregate storage totals are intentionally handled by a separate query so
 * unshared filenames never reach the admin presentation layer.
 */
export async function adminFiles(limit = 200) {
  return await (await getDb()).select({
      id: files.id,
      name: files.name,
      size: files.size,
      mimeType: files.mimeType,
      kind: files.kind,
      createdAt: files.createdAt,
      storageKey: files.storageKey,
      userId: files.userId,
      userName: users.name,
      userUsername: users.username,
    })
    .from(files)
    .innerJoin(fileShares, eq(fileShares.fileId, files.id))
    .innerJoin(users, eq(files.userId, users.id))
    .where(eq(fileShares.shareKey, "admin"))
    .orderBy(desc(files.createdAt))
    .limit(limit)
    .all();
}

export async function adminFilesForOwner(userId: number) {
  return await (await getDb()).select({
      id: files.id,
      name: files.name,
      size: files.size,
      mimeType: files.mimeType,
      kind: files.kind,
      createdAt: files.createdAt,
      storageKey: files.storageKey,
      userId: files.userId,
    })
    .from(files)
    .innerJoin(fileShares, eq(fileShares.fileId, files.id))
    .where(
      and(eq(files.userId, userId), eq(fileShares.shareKey, "admin")),
    )
    .orderBy(desc(files.createdAt))
    .all();
}

/**
 * The full picture for one learner, for the admin's per-user page: identity,
 * derived progress, module breakdown, review state, achievements, recent
 * attempts, aggregate storage and administrator-shared files. Assembled in one
 * place so the page stays a presentation layer without receiving private file
 * metadata.
 */
export async function adminLearnerProfile(userId: number) {
  const user = await getUserById(userId);
  if (!user) return null;

  // Lazy: a static import drags the 3.7 MB course bundle into every page that reaches this module (e.g. via feedback).
  const [snapshot, storage, { MODULES }] = await Promise.all([
    progressSnapshot(userId),
    fileStorageSummary(userId),
    import("@/content"),
  ]);
  const modules = MODULES.map((courseModule) => {
    const done = courseModule.lessons.filter(
      (lesson) => snapshot.lessons[lesson.id]?.completed,
    ).length;
    return {
      id: courseModule.id,
      title: courseModule.title,
      done,
      total: courseModule.lessons.length,
      pct: Math.round((done / courseModule.lessons.length) * 100),
    };
  });

  const quizAttemptRows = await (await getDb()).select()
    .from(quizAttempts)
    .where(eq(quizAttempts.userId, userId))
    .orderBy(desc(quizAttempts.createdAt))
    .limit(20)
    .all();

  const exerciseRows = await (await getDb()).select()
    .from(exerciseAttempts)
    .where(eq(exerciseAttempts.userId, userId))
    .orderBy(desc(exerciseAttempts.createdAt))
    .limit(20)
    .all();

  const activityRows = await (await getDb()).select()
    .from(activity)
    .where(eq(activity.userId, userId))
    .orderBy(desc(activity.createdAt))
    .limit(30)
    .all();

  const sessionRows = await (await getDb()).select()
    .from(sessions)
    .where(eq(sessions.userId, userId))
    .orderBy(desc(sessions.createdAt))
    .all();

  const leaderboardOverride = await getLeaderboardOverride(userId);
  const showOnLeaderboard =
    leaderboardOverride !== null
      ? Boolean(leaderboardOverride)
      : user.role !== "admin";

  return {
    user,
    snapshot,
    modules,
    quizAttempts: quizAttemptRows,
    exerciseAttempts: exerciseRows,
    activity: activityRows,
    sessions: sessionRows,
    achievements: await listAchievements(userId),
    review: await reviewStats(userId),
    files: await adminFilesForOwner(userId),
    fileCount: storage.count,
    storageUsed: storage.bytes,
    notes: await countNotes(userId),
    providers: await linkedProviders(userId),
    hasPassword: Boolean(user.passwordHash),
    dailyGoal: await dailyGoalProgress(userId),
    heatmap: await activityHeatmap(userId, 119),
    showOnLeaderboard,
  };
}

export type AdminFeedbackItem = {
  id: number;
  userId: number | null;
  userName: string | null;
  userEmail: string | null;
  userUsername: string | null;
  message: string;
  createdAt: number;
  /** The latest one-time message replying to it (migration 0037), and when the learner saw it. */
  replySentAt: number | null;
  replySeenAt: number | null;
};

export async function adminFeedbackList(limit = 100): Promise<AdminFeedbackItem[]> {
  return await (await getDb()).select({
      id: feedback.id,
      userId: feedback.userId,
      userName: users.name,
      userEmail: users.email,
      userUsername: users.username,
      message: feedback.message,
      createdAt: feedback.createdAt,
      replySentAt: sql<number | null>`(SELECT MAX(created_at) FROM user_messages WHERE feedback_id = ${feedback.id})`,
      replySeenAt: sql<number | null>`(SELECT shown_at FROM user_messages WHERE feedback_id = ${feedback.id} ORDER BY id DESC LIMIT 1)`,
    })
    .from(feedback)
    .leftJoin(users, eq(feedback.userId, users.id))
    .orderBy(desc(feedback.createdAt))
    .limit(limit)
    .all();
}

export async function adminFeedbackCount(): Promise<number> {
  const result = await (await getDb()).select({ count: count() }).from(feedback).all();
  return result[0]?.count ?? 0;
}

export async function deleteFeedbackItem(id: number): Promise<void> {
  await (await getDb()).delete(feedback).where(eq(feedback.id, id)).run();
}
