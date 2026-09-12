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
    const insertUser = db.prepare("INSERT INTO users (email, username, name, password_hash, role, active, created_at, last_seen_at, daily_goal) VALUES (?, ?, ?, ?, 'learner', 1, ?, ?, 2)");
    const insertView = db.prepare("INSERT INTO lesson_progress (user_id, lesson_id, module_id, viewed_at, completed, completed_at) VALUES (?, ?, ?, ?, 0, NULL)");
    const insertNote = db.prepare("INSERT INTO notes (user_id, lesson_id, body, updated_at) VALUES (?, ?, ?, ?)");
    const insertBookmark = db.prepare("INSERT INTO bookmarks (user_id, kind, target_id, created_at) VALUES (?, 'lesson', ?, ?)");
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
    })();
    return { learners: personas.length, viewedLessons };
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
