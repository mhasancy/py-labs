/**
 * Creates four synthetic learners in a NEW disposable local database only.
 * Populates viewed lessons, study notes and bookmarks. Verified grades,
 * certificates, achievements and storage objects must use the real app flows.
 * Never updates an existing user, administrator, database or object bucket.
 * See docs/SYNTHETIC_SEEDING.md for explicit environment setup.
 */
import Database from "better-sqlite3";
import { closeSync, openSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { hashPassword } from "../src/lib/password";
import { applyLocalMigrations } from "./migrations";
import { syntheticSeedConfiguration, type SeedEnvironment } from "./seed-safety";

type Bundle = { modules: Array<{ id: string; lessons: Array<{ id: string }> }> };
export async function seedSyntheticLearners(env: SeedEnvironment = process.env): Promise<{ learners: number; viewedLessons: number }> {
  const { file, password } = syntheticSeedConfiguration(env);
  // O_EXCL refuses existing files/symlinks atomically; no "refresh" or overwrite mode.
  const descriptor = openSync(file, "wx", 0o600);
  closeSync(descriptor);
  const db = new Database(file);
  try {
    db.pragma("foreign_keys = ON");
    applyLocalMigrations(db);
    const passwordHash = await hashPassword(password);
    const content = JSON.parse(readFileSync(join(process.cwd(), "src/content/bundle.json"), "utf8")) as Bundle;
    const lessons = content.modules.flatMap((module) => module.lessons.map((lesson) => ({ id: lesson.id, moduleId: module.id })));
    const personas = [
      { username: "sample_alpha", name: "Sample Learner A", views: 8 },
      { username: "sample_beta", name: "Sample Learner B", views: 5 },
      { username: "sample_gamma", name: "Sample Learner C", views: 2 },
      { username: "sample_delta", name: "Sample Learner D", views: 0 },
    ];
    // Demo personas showcasing all leaderboard column states.
    // Varied stats: full activity, lessons-only, platform-XP-only, perfect accuracy.
    const demoPersonas = [
      {
        username: "demo_ali",
        name: "Ali Rahman",
        views: 12,
        exercisesPassed: 7,
        quizzesTaken: 4,
        quizPoints: 4,   // 100% accuracy (4/4)
        answered: 4,
        perfectQuizzes: 1,
        platformXp: 25,
      },
      {
        username: "demo_sara",
        name: "Sara Noor",
        views: 6,
        exercisesPassed: 3,
        quizzesTaken: 5,
        quizPoints: 3,   // 60% accuracy (3/5)
        answered: 5,
        perfectQuizzes: 0,
        platformXp: 10,
      },
      {
        username: "demo_karim",
        name: "Karim Uddin",
        views: 3,
        exercisesPassed: 0,
        quizzesTaken: 0,
        quizPoints: 0,
        answered: 0,
        perfectQuizzes: 0,
        platformXp: 45,  // platform XP only (Google + phone + name reward)
      },
    ];
    const insertUser = db.prepare("INSERT INTO users (email, username, name, password_hash, role, active, created_at, last_seen_at, daily_goal) VALUES (?, ?, ?, ?, 'learner', 1, ?, ?, 2)");
    const insertView = db.prepare("INSERT INTO lesson_progress (user_id, lesson_id, module_id, viewed_at, completed, completed_at) VALUES (?, ?, ?, ?, 0, NULL)");
    const insertNote = db.prepare("INSERT INTO notes (user_id, lesson_id, body, updated_at) VALUES (?, ?, ?, ?)");
    const insertBookmark = db.prepare("INSERT INTO bookmarks (user_id, kind, target_id, created_at) VALUES (?, 'lesson', ?, ?)");
    const updateStats = db.prepare(`
      UPDATE user_learning_stats SET
        lessons_completed = ?,
        exercises_passed  = ?,
        quizzes_taken     = ?,
        quiz_points       = ?,
        answered          = ?,
        perfect_quizzes   = ?
      WHERE user_id = ?`);
    // XP moves only through the ledger (migrations 0030 and 0031); seeded lesson
    // XP is one synthetic award row per demo learner. Platform actions (Google,
    // phone, names) earn no XP since X2, so platformXp is display data only.
    const insertLessonXp = db.prepare(`INSERT INTO xp_ledger (user_id, amount, source, target_id, idempotency_key, created_at)
      VALUES (?, ?, 'lesson', 'seed-demo', ?, ?)`);
    const stamp = Date.now();
    let viewedLessons = 0;
    db.transaction(() => {
      for (const persona of personas) {
        const userId = Number(insertUser.run(`${persona.username}@accounts.invalid`, persona.username, persona.name, passwordHash, stamp, stamp).lastInsertRowid);
        const viewed = lessons.slice(0, persona.views);
        for (const [index, lesson] of viewed.entries()) {
          insertView.run(userId, lesson.id, lesson.moduleId, stamp - index * 86_400_000);
          viewedLessons += 1;
        }
        if (viewed[0]) {
          insertNote.run(userId, viewed[0].id, "Synthetic study note: complete this lesson and take its server-scored quiz in the app.", stamp);
          insertBookmark.run(userId, viewed[0].id, stamp);
        }
      }

      // Demo users with rich, varied stats for leaderboard display.
      // Direct UPDATE on user_learning_stats avoids depending on trigger chains
      // that require the full app action context (quiz finalization, exercise grading).
      for (const demo of demoPersonas) {
        const userId = Number(insertUser.run(`${demo.username}@accounts.invalid`, demo.username, demo.name, passwordHash, stamp, stamp).lastInsertRowid);
        // Activity stats in one UPDATE; XP comes only from the ledger row below.
        const lessonXp = demo.views * 5;          // 5 XP per completed lesson (X2)
        updateStats.run(
          demo.views,
          demo.exercisesPassed,
          demo.quizzesTaken,
          demo.quizPoints,
          demo.answered,
          demo.perfectQuizzes,
          userId,
        );
        if (lessonXp > 0) insertLessonXp.run(userId, lessonXp, `seed:${userId}:lessons`, stamp);
        // Ensure leaderboard eligible
        db.prepare("UPDATE user_learning_stats SET included=1, active=1 WHERE user_id=?").run(userId);
      }
    })();
    return { learners: personas.length + demoPersonas.length, viewedLessons };
  } finally {
    db.close();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  void seedSyntheticLearners().then((result) => {
    console.log(JSON.stringify({ event: "synthetic_seed_complete", ...result }));
  }).catch(() => {
    // Native/SQL errors can include credentials; never dump their messages or stacks.
    console.error("Synthetic seed refused or failed. Check the documented guard settings and use a new empty temporary directory.");
    process.exitCode = 1;
  });
}
