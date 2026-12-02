/**
 * Drizzle schema for MahadiLabs.
 *
 * SQLite keeps the whole course in a single file, which makes local runs and
 * backups trivial. Every table below is append-only history except `users` and
 * `lesson_progress`. Migration 0011 maintains bounded, indexed XP summaries;
 * changing scoring weights requires a migration and a matching XP contract.
 */
import {
  sqliteTable,
  integer,
  text,
  real,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /**
     * Accounts are created with a unique username; email is optional. Accounts
     * that have not linked Google carry a reserved placeholder address
     * (`<username>@MahadiLabs.local`) because the column predates optional email
     * and SQLite cannot drop NOT NULL/UNIQUE additively. See `lib/recovery.ts`.
     */
    email: text("email").notNull(),
    username: text("username"),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["learner", "admin"] })
      .notNull()
      .default("learner"),
    active: integer("active").notNull().default(1),
    image: text("image"),
    /** Optional profile detail. It is never used as a login identifier. */
    school: text("school"),
    /** Optional recovery channel: E.164-ish digits, used only for OTP codes. */
    phone: text("phone"),
    /** A phone is not a recovery method until ownership was proved by OTP. */
    phoneVerifiedAt: integer("phone_verified_at"),
    dailyGoal: integer("daily_goal").notNull().default(2),
    createdAt: integer("created_at").notNull(),
    lastSeenAt: integer("last_seen_at"),
    forceNameChange: integer("force_name_change").notNull().default(0),
  },
  (table) => [uniqueIndex("users_email_unique").on(table.email)],
);

export const sessions = sqliteTable(
  "sessions",
  {
    token: text("token").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
  },
  (table) => [index("sessions_user_idx").on(table.userId)],
);

export const lessonProgress = sqliteTable(
  "lesson_progress",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    moduleId: text("module_id").notNull(),
    viewedAt: integer("viewed_at").notNull(),
    completed: integer("completed").notNull().default(0),
    completedAt: integer("completed_at"),
  },
  (table) => [
    uniqueIndex("lesson_progress_unique").on(table.userId, table.lessonId),
  ],
);

export const exerciseAttempts = sqliteTable(
  "exercise_attempts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    passed: integer("passed").notNull(),
    practiceOnly: integer("practice_only").notNull().default(1),
    practiceCompleted: integer("practice_completed").notNull().default(0),
    reportedOutput: text("reported_output"),
    hintsUsed: integer("hints_used").notNull().default(0),
    code: text("code"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("exercise_user_idx").on(table.userId)],
);

export const quizAttempts = sqliteTable(
  "quiz_attempts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scope: text("scope", { enum: ["lesson", "module", "final"] }).notNull(),
    targetId: text("target_id").notNull(),
    verified: integer("verified").notNull().default(0),
    issuedAttemptId: text("issued_attempt_id"),
    /** Immutable actual incremental award written before migration 0031; historical NULL remains unknown. */
    xpEarned: integer("xp_earned"),
    /** 1 since migration 0031: the award is the ledger rows keyed by this attempt, and xp_earned is NULL. */
    xpInLedger: integer("xp_in_ledger").notNull().default(0),
    score: integer("score").notNull(),
    total: integer("total").notNull(),
    seconds: integer("seconds").notNull().default(0),
    answers: text("answers"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("quiz_user_idx").on(table.userId, table.scope, table.targetId),
  ],
);

export const activity = sqliteTable(
  "activity",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id").references(() => users.id, {
      onDelete: "cascade",
    }),
    kind: text("kind").notNull(),
    detail: text("detail"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("activity_created_idx").on(table.createdAt)],
);

/**
 * OAuth identities. Kept in its own table rather than as columns on `users` so a
 * single account can later link several providers without a schema change, and
 * so a Google sign-in never has to invent a password hash.
 */
export const oauthAccounts = sqliteTable(
  "oauth_accounts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    email: text("email"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("oauth_provider_account_unique").on(
      table.provider,
      table.providerAccountId,
    ),
    index("oauth_user_idx").on(table.userId),
  ],
);

/** One free-text note per lesson per learner. */
export const notes = sqliteTable(
  "notes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    body: text("body").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [uniqueIndex("notes_unique").on(table.userId, table.lessonId)],
);

/** Saved lessons, reference entries and cheat sheets. */
export const bookmarks = sqliteTable(
  "bookmarks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", {
      enum: ["lesson", "reference", "cheatsheet"],
    }).notNull(),
    targetId: text("target_id").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("bookmarks_unique").on(
      table.userId,
      table.kind,
      table.targetId,
    ),
  ],
);

/**
 * Spaced-repetition queue. A missed quiz question becomes a review item; each
 * correct recall pushes `dueAt` further out along a Leitner-style interval
 * ladder, and a lapse drops it back to the first box. Storing the box index
 * rather than a computed date means the interval schedule can be retuned later
 * without rewriting rows.
 */
export const reviewItems = sqliteTable(
  "review_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    questionIndex: integer("question_index").notNull(),
    questionId: text("question_id"),
    curriculumRevision: text("curriculum_revision"),
    revision: integer("revision").notNull().default(0),
    box: integer("box").notNull().default(0),
    dueAt: integer("due_at").notNull(),
    lapses: integer("lapses").notNull().default(0),
    reviews: integer("reviews").notNull().default(0),
    lastResult: integer("last_result").notNull().default(0),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("review_unique").on(
      table.userId,
      table.lessonId,
      table.questionIndex,
    ),
    index("review_due_idx").on(table.userId, table.dueAt),
  ],
);

/** Earned badges. Codes live in src/lib/achievements.ts. */
export const achievements = sqliteTable(
  "achievements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    earnedAt: integer("earned_at").notNull(),
  },
  (table) => [uniqueIndex("achievements_unique").on(table.userId, table.code)],
);

/**
 * Uploaded files ("My drive").
 *
 * The row holds metadata only; bytes live on disk under a storage directory,
 * addressed by a random `storageKey`. Two reasons for that split: SQLite is a
 * poor fit for multi-megabyte blobs (every read pulls the whole row into memory
 * and the WAL grows fast), and keeping bytes on disk means a download can be
 * streamed instead of buffered.
 *
 * `storageKey` is random rather than derived from the filename, so an uploaded
 * name can never traverse out of the storage directory, and two users can both
 * upload "notes.txt" without colliding.
 */
export const files = sqliteTable(
  "files",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    storageKey: text("storage_key").notNull(),
    version: integer("version").notNull().default(1),
    quarantined: integer("quarantined").notNull().default(0),
    kind: text("kind").notNull().default("other"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("files_user_idx").on(table.userId, table.createdAt),
    uniqueIndex("files_storage_key_unique").on(table.storageKey),
  ],
);

/**
 * Explicit access grants for drive files.
 *
 * `shareKey` is either `admin` (the administrator group) or `user:<id>`.
 * Keeping a non-null key makes SQLite uniqueness reliable for the admin grant;
 * a nullable recipient id alone would allow duplicate NULL rows. File deletion
 * removes every grant, while deleting a recipient removes only grants to them.
 */
export const fileShares = sqliteTable(
  "file_shares",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    fileId: integer("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    recipientUserId: integer("recipient_user_id").references(() => users.id, {
      onDelete: "cascade",
    }),
    shareKey: text("share_key").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("file_shares_unique").on(table.fileId, table.shareKey),
    index("file_shares_recipient_idx").on(
      table.recipientUserId,
      table.createdAt,
    ),
    index("file_shares_key_idx").on(table.shareKey, table.createdAt),
  ],
);

/**
 * One-time codes for password recovery over SMS. Only a hash of the code is
 * stored, each code is single-use and short-lived, and repeated wrong entries
 * burn the code, the same shape banks use.
 */
export const recoveryCodes = sqliteTable(
  "recovery_codes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    createdAt: integer("created_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
    usedAt: integer("used_at"),
  },
  (table) => [index("recovery_user_idx").on(table.userId, table.createdAt)],
);

/** Pending OTPs used to prove ownership before a profile phone is saved. */
export const phoneVerificationCodes = sqliteTable(
  "phone_verification_codes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    createdAt: integer("created_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
    usedAt: integer("used_at"),
  },
  (table) => [
    index("phone_verification_user_idx").on(table.userId, table.createdAt),
  ],
);

/** Hashed answers to two learner-selected recovery questions. */
export const securityQuestions = sqliteTable(
  "security_questions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionKey: text("question_key").notNull(),
    answerHash: text("answer_hash").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("security_questions_unique").on(
      table.userId,
      table.questionKey,
    ),
    index("security_questions_user_idx").on(table.userId),
  ],
);

/** Per-account throttling for wrong security-question answers. */
export const securityRecoveryLimits = sqliteTable(
  "security_recovery_limits",
  {
    userId: integer("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    attempts: integer("attempts").notNull().default(0),
    windowStartedAt: integer("window_started_at").notNull(),
    lockedUntil: integer("locked_until"),
  },
);

/**
 * Learner requests for a human-assisted reset. Approval unlocks one browser-
 * bound reset grant; no recovery code is generated or handed between people.
 * `codeHash` and `attempts` remain only so databases made by the earlier code-
 * based flow can be upgraded without rebuilding the table.
 */
export const adminRecoveryRequests = sqliteTable(
  "admin_recovery_requests",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status", {
      enum: ["pending", "approved", "rejected", "used", "expired"],
    })
      .notNull()
      .default("pending"),
    codeHash: text("code_hash"),
    attempts: integer("attempts").notNull().default(0),
    requestTokenHash: text("request_token_hash"),
    createdAt: integer("created_at").notNull(),
    reviewedAt: integer("reviewed_at"),
    reviewedBy: integer("reviewed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    expiresAt: integer("expires_at"),
    usedAt: integer("used_at"),
    closedAt: integer("closed_at"),
  },
  (table) => [
    index("admin_recovery_user_idx").on(table.userId, table.createdAt),
    index("admin_recovery_status_idx").on(table.status, table.createdAt),
  ],
);

/** User feedback submissions. */
export const feedback = sqliteTable(
  "feedback",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    message: text("message").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("feedback_created_idx").on(table.createdAt)],
);

/** Platform-wide and targeted user notifications. */
export const notifications = sqliteTable(
  "notifications",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id").references(() => users.id, {
      onDelete: "cascade",
    }),
    title: text("title").notNull(),
    message: text("message").notNull(),
    link: text("link"),
    type: text("type").notNull().default("info"),
    version: text("version"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("notifications_user_created_idx").on(table.userId, table.createdAt),
    index("notifications_created_idx").on(table.createdAt),
    uniqueIndex("notifications_version_unique").on(table.version),
  ],
);

/** Read status of notifications per user. */
export const notificationReads = sqliteTable(
  "notification_reads",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    notificationId: integer("notification_id")
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    readAt: integer("read_at").notNull(),
  },
  (table) => [
    uniqueIndex("notification_reads_unique").on(
      table.notificationId,
      table.userId,
    ),
    index("notification_reads_user_idx").on(table.userId),
  ],
);

export const notificationDismissals = sqliteTable(
  "notification_dismissals",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    notificationId: integer("notification_id")
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    dismissedAt: integer("dismissed_at").notNull(),
  },
  (table) => [
    uniqueIndex("notification_dismissals_unique").on(
      table.notificationId,
      table.userId,
    ),
    index("notification_dismissals_user_idx").on(table.userId),
  ],
);



/** Server-issued immutable assessment snapshots. Answer keys never belong in client props. */
export const issuedAssessmentAttempts = sqliteTable("issued_assessment_attempts", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, {onDelete:"cascade"}),
  scope: text("scope", {enum:["lesson","module","final"]}).notNull(),
  targetId: text("target_id").notNull(),
  curriculumRevision: text("curriculum_revision").notNull(),
  questionsJson: text("questions_json").notNull(),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  finalizedAt: integer("finalized_at"),
});
export const certificateIssuance = sqliteTable("certificate_issuance", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, {onDelete:"cascade"}),
  courseId: text("course_id").notNull(),
  qualifyingAttemptId: integer("qualifying_attempt_id").notNull().references(() => quizAttempts.id, {onDelete:"cascade"}),
  issuedAt: integer("issued_at").notNull(),
  recipientName: text("recipient_name").notNull(),
  verificationHash: text("verification_hash").notNull(),
  revoked: integer("revoked").notNull().default(0),
}, table => [uniqueIndex("certificate_user_course_unique").on(table.userId,table.courseId)]);

export * from "./learning-schema";
export * from "./privacy-schema";

export const assessmentQuestionSnapshots = sqliteTable("assessment_question_snapshots", {
  curriculumRevision: text("curriculum_revision").notNull(),
  questionId: text("question_id").notNull(),
  questionJson: text("question_json").notNull(),
}, table => [uniqueIndex("assessment_question_revision_unique").on(table.curriculumRevision,table.questionId)]);

export * from "./storage-schema";

export const userFontPreferences = sqliteTable("user_font_preferences", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  globalScale: real("global_scale").notNull().default(1.0),
  localScales: text("local_scales").notNull().default("{}"),
  updatedAt: integer("updated_at").notNull(),
});
